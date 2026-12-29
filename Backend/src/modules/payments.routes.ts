import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, parseInput, parseUuid } from '../lib/http.js';
import { mapPayment } from '../lib/mappers.js';
import { db, run } from '../lib/supabase.js';
import { currentUser, requireRole } from '../middleware/auth.js';

export const paymentsRouter = Router();

const createSchema = z.object({
  studentId: z.string().uuid('Select a student'),
  amount: z.number().positive('Amount must be greater than zero').max(10000000),
  mode: z.enum(['UPI', 'Cash', 'Card', 'Bank Transfer']).default('UPI'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Payment date is invalid').optional(),
  note: z.string().trim().max(500).default(''),
});

paymentsRouter.get('/', requireRole('admin', 'counsellor', 'accounts'), asyncHandler(async (_req, res) => {
  const rows = await run<Record<string, any>[]>(
    db.from('payments').select('*').order('paid_on', { ascending: false }),
    'List payments',
  );
  res.json(rows.map(mapPayment));
}));

paymentsRouter.post('/', requireRole('admin', 'counsellor', 'accounts'), asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const input = parseInput(createSchema, req.body);

  const payment = await run<Record<string, any>>(
    db.rpc('api_record_payment', {
      p_student_id: input.studentId,
      p_amount: input.amount,
      p_mode: input.mode,
      p_paid_on: input.date ?? null,
      p_note: input.note,
      p_actor: user.id,
    }),
    'Record payment',
  );

  res.status(201).json(mapPayment(payment));
}));

paymentsRouter.delete('/:id', requireRole('admin', 'accounts'), asyncHandler(async (req, res) => {
  const id = parseUuid(req.params.id, 'payment id');
  const rows = await run<Record<string, any>[]>(db.from('payments').delete().eq('id', id).select('id'), 'Delete payment');
  if (!rows[0]) throw new ApiError(404, 'Payment not found');
  res.status(204).end();
}));
