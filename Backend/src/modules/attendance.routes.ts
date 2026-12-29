import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, parseInput, parseUuid } from '../lib/http.js';
import { db, run } from '../lib/supabase.js';
import { currentUser, requireRole } from '../middleware/auth.js';

export const attendanceRouter = Router();

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

const saveSchema = z.object({
  date: dateSchema,
  batchId: z.string().uuid(),
  records: z.record(z.string().uuid(), z.enum(['Present', 'Absent', 'Late'])),
});

attendanceRouter.get('/', requireRole('admin', 'counsellor'), asyncHandler(async (req, res) => {
  const batchId = typeof req.query.batchId === 'string' ? parseUuid(req.query.batchId, 'batch id') : null;
  const date = typeof req.query.date === 'string' ? parseInput(dateSchema, req.query.date) : null;

  let query = db.from('attendance_records').select('*');
  if (batchId) query = query.eq('batch_id', batchId);
  if (date) query = query.eq('session_date', date);

  const rows = await run<Record<string, any>[]>(query, 'Load attendance');
  res.json(rows.map((row) => ({
    batchId: row.batch_id,
    studentId: row.student_id,
    date: row.session_date,
    status: row.status,
  })));
}));

attendanceRouter.put('/', requireRole('admin', 'counsellor'), asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const input = parseInput(saveSchema, req.body);
  const studentIds = Object.keys(input.records);

  if (studentIds.length === 0) {
    res.json({ saved: 0 });
    return;
  }

  const [batchRows, learners] = await Promise.all([
    run<Record<string, any>[]>(db.from('batches').select('id').eq('id', input.batchId).limit(1), 'Load batch'),
    run<Record<string, any>[]>(db.from('students').select('id').eq('batch_id', input.batchId), 'Load batch students'),
  ]);
  if (!batchRows[0]) throw new ApiError(404, 'Batch not found');

  const validIds = new Set(learners.map((learner) => learner.id));
  const invalid = studentIds.filter((id) => !validIds.has(id));
  if (invalid.length > 0) throw new ApiError(422, 'Attendance contains students who are not in this batch');

  const payload = studentIds.map((studentId) => ({
    batch_id: input.batchId,
    student_id: studentId,
    session_date: input.date,
    status: input.records[studentId],
    marked_by: user.id,
  }));

  await run(
    db.from('attendance_records').upsert(payload, { onConflict: 'batch_id,student_id,session_date' }),
    'Save attendance',
  );

  res.json({ saved: payload.length });
}));
