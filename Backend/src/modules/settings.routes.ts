import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, parseInput } from '../lib/http.js';
import { mapSettings } from '../lib/mappers.js';
import { db, run } from '../lib/supabase.js';
import { currentUser } from '../middleware/auth.js';

export const settingsRouter = Router();

const orgSchema = z.object({
  instituteName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30),
  address: z.string().trim().max(240),
  adminName: z.string().trim().max(80),
  adminRole: z.string().trim().max(60),
  emailNotifications: z.boolean(),
  paymentAlerts: z.boolean(),
  lowStockAlerts: z.boolean(),
  weeklyDigest: z.boolean(),
  lowStockThreshold: z.number().int().min(0).max(100000),
});

const preferencesSchema = z.object({
  hiddenTabs: z.array(z.string().max(40)).max(40).optional(),
  sidebarCompact: z.boolean().optional(),
});

const updateSchema = orgSchema.partial().extend({
  hiddenTabs: z.array(z.string().max(40)).max(40).optional(),
  sidebarCompact: z.boolean().optional(),
});

async function readSettings(user: ReturnType<typeof currentUser>) {
  const rows = await run<Record<string, any>[]>(db.from('app_settings').select('*').eq('id', 1).limit(1), 'Read settings');
  if (!rows[0]) throw new ApiError(500, 'Institute settings row is missing. Run the database migrations.');
  return mapSettings(rows[0], user);
}

settingsRouter.get('/', asyncHandler(async (req, res) => {
  res.json(await readSettings(currentUser(req)));
}));

settingsRouter.put('/', asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const payload = parseInput(updateSchema, req.body);

  const orgFields: Record<string, unknown> = {};
  if (payload.instituteName !== undefined) orgFields.institute_name = payload.instituteName;
  if (payload.phone !== undefined) orgFields.institute_phone = payload.phone;
  if (payload.address !== undefined) orgFields.address = payload.address;
  if (payload.adminName !== undefined) orgFields.admin_name = payload.adminName;
  if (payload.adminRole !== undefined) orgFields.admin_role = payload.adminRole;
  if (payload.emailNotifications !== undefined) orgFields.email_notifications = payload.emailNotifications;
  if (payload.paymentAlerts !== undefined) orgFields.payment_alerts = payload.paymentAlerts;
  if (payload.lowStockAlerts !== undefined) orgFields.low_stock_alerts = payload.lowStockAlerts;
  if (payload.weeklyDigest !== undefined) orgFields.weekly_digest = payload.weeklyDigest;
  if (payload.lowStockThreshold !== undefined) orgFields.low_stock_threshold = payload.lowStockThreshold;

  if (Object.keys(orgFields).length > 0) {
    if (user.role !== 'admin') {
      throw new ApiError(403, 'Only an administrator can change institute settings');
    }
    await run(db.from('app_settings').update(orgFields).eq('id', 1), 'Update settings');
  }

  const preferences = preferencesSchema.parse({
    hiddenTabs: payload.hiddenTabs,
    sidebarCompact: payload.sidebarCompact,
  });
  const prefPatch: Record<string, unknown> = {};
  if (preferences.hiddenTabs !== undefined) prefPatch.hiddenTabs = preferences.hiddenTabs;
  if (preferences.sidebarCompact !== undefined) prefPatch.sidebarCompact = preferences.sidebarCompact;

  if (Object.keys(prefPatch).length > 0) {
    const merged = { ...user.preferences, ...prefPatch };
    await run(db.from('profiles').update({ preferences: merged }).eq('id', user.id), 'Update preferences');
    user.preferences = { hiddenTabs: merged.hiddenTabs ?? [], sidebarCompact: Boolean(merged.sidebarCompact) };
  }

  res.json(await readSettings(user));
}));
