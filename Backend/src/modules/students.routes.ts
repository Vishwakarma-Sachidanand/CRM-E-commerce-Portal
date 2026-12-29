import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, parseInput, parseUuid } from '../lib/http.js';
import { mapStudent } from '../lib/mappers.js';
import { db, run } from '../lib/supabase.js';
import { currentUser, requireRole } from '../middleware/auth.js';

export const studentsRouter = Router();

const studentSchema = z.object({
  name: z.string().trim().min(2, 'Student name is required').max(80),
  phone: z.string().trim().min(6, 'Phone number is required').max(24),
  email: z.string().trim().email('Enter a valid email').max(120).or(z.literal('')).default(''),
  courseId: z.string().uuid('Select a course'),
  batchId: z.string().uuid('Select a batch'),
  admissionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Admission date is invalid'),
  status: z.enum(['Active', 'On Hold', 'Completed']).default('Active'),
  totalFee: z.number().min(0).max(10000000),
});

const updateSchema = studentSchema.partial();

async function resolveCourseAndBatch(courseId: string | undefined, batchId: string | undefined) {
  if (!courseId || !batchId) return null;
  const [courses, batches] = await Promise.all([
    run<Record<string, any>[]>(db.from('courses').select('id, name').eq('id', courseId).limit(1), 'Load course'),
    run<Record<string, any>[]>(db.from('batches').select('id, name, course_id').eq('id', batchId).limit(1), 'Load batch'),
  ]);
  if (!courses[0]) throw new ApiError(422, 'Selected course does not exist');
  if (!batches[0]) throw new ApiError(422, 'Selected batch does not exist');
  if (batches[0].course_id !== courseId) throw new ApiError(422, 'Selected batch belongs to a different course');
  return { course: courses[0], batch: batches[0] };
}

studentsRouter.get('/', requireRole('admin', 'counsellor', 'accounts'), asyncHandler(async (_req, res) => {
  const rows = await run<Record<string, any>[]>(
    db.from('students').select('*').order('admission_date', { ascending: false }),
    'List students',
  );
  res.json(rows.map(mapStudent));
}));

studentsRouter.post('/', requireRole('admin', 'counsellor'), asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const input = parseInput(studentSchema, req.body);
  const resolved = await resolveCourseAndBatch(input.courseId, input.batchId);

  const student = await run<Record<string, any>>(
    db.from('students').insert({
      name: input.name,
      phone: input.phone,
      email: input.email,
      course_id: input.courseId,
      batch_id: input.batchId,
      admission_date: input.admissionDate,
      status: input.status,
      total_fee: input.totalFee,
      created_by: user.id,
    }).select('*').single(),
    'Create student',
  );

  await run(db.rpc('record_activity', {
    p_type: 'student',
    p_title: `New admission confirmed for ${student.name}`,
    p_meta: `${resolved?.course?.name ?? 'Course'} · ${resolved?.batch?.name ?? 'Batch'}`,
    p_actor: user.id,
  }), 'Log activity');

  res.status(201).json(mapStudent(student));
}));

studentsRouter.patch('/:id', requireRole('admin', 'counsellor'), asyncHandler(async (req, res) => {
  const id = parseUuid(req.params.id, 'student id');
  const input = parseInput(updateSchema, req.body);

  const current = await run<Record<string, any>[]>(db.from('students').select('*').eq('id', id).limit(1), 'Load student');
  if (!current[0]) throw new ApiError(404, 'Student not found');

  const nextCourseId = input.courseId ?? current[0].course_id;
  const nextBatchId = input.batchId ?? current[0].batch_id;
  if (input.courseId !== undefined || input.batchId !== undefined) {
    await resolveCourseAndBatch(nextCourseId, nextBatchId);
  }

  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.phone !== undefined) patch.phone = input.phone;
  if (input.email !== undefined) patch.email = input.email;
  if (input.courseId !== undefined) patch.course_id = input.courseId;
  if (input.batchId !== undefined) patch.batch_id = input.batchId;
  if (input.admissionDate !== undefined) patch.admission_date = input.admissionDate;
  if (input.status !== undefined) patch.status = input.status;
  if (input.totalFee !== undefined) patch.total_fee = input.totalFee;

  const rows = await run<Record<string, any>[]>(
    db.from('students').update(patch).eq('id', id).select('*'),
    'Update student',
  );
  res.json(mapStudent(rows[0]));
}));

studentsRouter.delete('/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const id = parseUuid(req.params.id, 'student id');
  const rows = await run<Record<string, any>[]>(db.from('students').delete().eq('id', id).select('id'), 'Delete student');
  if (!rows[0]) throw new ApiError(404, 'Student not found');
  res.status(204).end();
}));
