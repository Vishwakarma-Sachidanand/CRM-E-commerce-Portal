import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, parseInput, parseUuid } from '../lib/http.js';
import { mapUser, type ProfileRow } from '../lib/mappers.js';
import { db, run } from '../lib/supabase.js';
import { currentUser, requireRole } from '../middleware/auth.js';

export const usersRouter = Router();

const roleSchema = z.enum(['admin', 'counsellor', 'accounts', 'client']);

const createSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(80),
  email: z.string().trim().email('Enter a valid email').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
  role: roleSchema.default('client'),
  phone: z.string().trim().max(24).default(''),
});

const updateSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(24).optional(),
  role: roleSchema.optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72).optional(),
});

async function countActiveAdmins(excludeId?: string) {
  const rows = await run<Pick<ProfileRow, 'id'>[]>(
    db.from('profiles').select('id').eq('role', 'admin').eq('is_active', true),
    'Count administrators',
  );
  return rows.filter((row) => row.id !== excludeId).length;
}

usersRouter.get('/', requireRole('admin'), asyncHandler(async (_req, res) => {
  const rows = await run<ProfileRow[]>(
    db.from('profiles').select('*').order('created_at', { ascending: false }),
    'List users',
  );
  res.json(rows.map(mapUser));
}));

usersRouter.post('/', requireRole('admin'), asyncHandler(async (req, res) => {
  const input = parseInput(createSchema, req.body);

  const created = await db.auth.admin.createUser({
    email: input.email.toLowerCase(),
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: input.fullName, phone: input.phone },
  });
  if (created.error || !created.data.user) {
    const message = created.error?.message ?? 'Could not create the account';
    const status = /already|exists|registered/i.test(message) ? 409 : 422;
    throw new ApiError(status, message);
  }

  const profileRows = await run<ProfileRow[]>(
    db.from('profiles').update({
      full_name: input.fullName,
      phone: input.phone,
      role: input.role,
      is_active: true,
    }).eq('id', created.data.user.id).select('*'),
    'Create profile',
  );

  if (!profileRows[0]) {
    // Trigger should have created the row; insert defensively if it did not.
    const inserted = await run<ProfileRow[]>(
      db.from('profiles').insert({
        id: created.data.user.id,
        full_name: input.fullName,
        email: input.email.toLowerCase(),
        phone: input.phone,
        role: input.role,
      }).select('*'),
      'Create profile',
    );
    res.status(201).json(mapUser(inserted[0]));
    return;
  }

  res.status(201).json(mapUser(profileRows[0]));
}));

usersRouter.patch('/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const actor = currentUser(req);
  const id = parseUuid(req.params.id, 'user id');
  const input = parseInput(updateSchema, req.body);

  const existing = await run<ProfileRow[]>(db.from('profiles').select('*').eq('id', id).limit(1), 'Load user');
  if (!existing[0]) throw new ApiError(404, 'User not found');

  const removesAdmin = existing[0].role === 'admin' && existing[0].is_active
    && ((input.role !== undefined && input.role !== 'admin') || input.isActive === false);
  if (removesAdmin && (await countActiveAdmins(id)) === 0) {
    throw new ApiError(422, 'At least one active administrator must remain');
  }
  if (id === actor.id && input.isActive === false) {
    throw new ApiError(422, 'You cannot deactivate your own account');
  }
  if (id === actor.id && input.role !== undefined && input.role !== 'admin') {
    throw new ApiError(422, 'You cannot change your own administrator role');
  }

  if (input.password) {
    const updated = await db.auth.admin.updateUserById(id, { password: input.password });
    if (updated.error) throw new ApiError(422, updated.error.message);
  }

  const patch: Record<string, unknown> = {};
  if (input.fullName !== undefined) patch.full_name = input.fullName;
  if (input.phone !== undefined) patch.phone = input.phone;
  if (input.role !== undefined) patch.role = input.role;
  if (input.isActive !== undefined) patch.is_active = input.isActive;

  const rows = await run<ProfileRow[]>(
    db.from('profiles').update(patch).eq('id', id).select('*'),
    'Update user',
  );
  res.json(mapUser(rows[0]));
}));

usersRouter.delete('/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const actor = currentUser(req);
  const id = parseUuid(req.params.id, 'user id');
  if (id === actor.id) throw new ApiError(422, 'You cannot delete your own account');

  const existing = await run<ProfileRow[]>(db.from('profiles').select('*').eq('id', id).limit(1), 'Load user');
  if (!existing[0]) throw new ApiError(404, 'User not found');
  if (existing[0].role === 'admin' && (await countActiveAdmins(id)) === 0) {
    throw new ApiError(422, 'At least one active administrator must remain');
  }

  const deleted = await db.auth.admin.deleteUser(id);
  if (deleted.error) throw new ApiError(422, deleted.error.message);
  res.status(204).end();
}));
