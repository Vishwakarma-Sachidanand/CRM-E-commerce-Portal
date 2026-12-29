import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, parseInput, parseUuid } from '../lib/http.js';
import { mapBatch, mapCourse } from '../lib/mappers.js';
import { db, run } from '../lib/supabase.js';
import { currentUser, requireRole } from '../middleware/auth.js';

export const coursesRouter = Router();
export const batchesRouter = Router();

const accentSchema = z.enum(['cyan', 'blue', 'mint', 'violet', 'amber', 'rose']);
const courseStatusSchema = z.enum(['Active', 'Archived']);

const courseCreateSchema = z.object({
  name: z.string().trim().min(2, 'Course name is too short').max(120),
  code: z.string().trim().min(2, 'Course code is required').max(24),
  category: z.string().trim().min(2).max(60).default('Online Course'),
  duration: z.string().trim().max(60).default(''),
  fee: z.number().min(0).max(10000000),
  seats: z.number().int().min(1).max(10000),
  trainer: z.string().trim().max(80).default(''),
  schedule: z.string().trim().max(120).default(''),
  description: z.string().trim().max(1000).default(''),
  accent: accentSchema.default('blue'),
});

const courseUpdateSchema = courseCreateSchema.partial().extend({
  status: courseStatusSchema.optional(),
});

const batchSchema = z.object({
  courseId: z.string().uuid(),
  name: z.string().trim().min(2, 'Batch name is required').max(80),
  days: z.string().trim().max(60).default(''),
  time: z.string().trim().max(40).default(''),
  trainer: z.string().trim().max(80).default(''),
  capacity: z.number().int().min(1).max(1000),
});

async function findCourseOrThrow(id: string) {
  const rows = await run<Record<string, any>[]>(db.from('courses').select('*').eq('id', id).limit(1), 'Load course');
  if (!rows[0]) throw new ApiError(404, 'Course not found');
  return rows[0];
}

coursesRouter.get('/', asyncHandler(async (_req, res) => {
  const rows = await run<Record<string, any>[]>(db.from('courses').select('*').order('created_at', { ascending: true }), 'List courses');
  res.json(rows.map(mapCourse));
}));

coursesRouter.post('/', requireRole('admin', 'counsellor'), asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const input = parseInput(courseCreateSchema, req.body);

  const course = await run<Record<string, any>>(
    db.from('courses').insert({
      name: input.name,
      code: input.code.toUpperCase(),
      category: input.category,
      duration: input.duration,
      fee: input.fee,
      seats: input.seats,
      trainer: input.trainer,
      schedule: input.schedule,
      description: input.description,
      accent: input.accent,
      created_by: user.id,
    }).select('*').single(),
    'Create course',
  );

  const [days, ...rest] = input.schedule.split(',');
  const defaultBatch = await run<Record<string, any>>(
    db.from('batches').insert({
      course_id: course.id,
      name: 'Foundation Batch',
      days: days?.trim() || 'Mon · Wed · Fri',
      time: rest.join(', ').trim() || '6:00 PM',
      trainer: input.trainer,
      capacity: input.seats,
    }).select('*').single(),
    'Create default batch',
  );

  await run(db.rpc('record_activity', {
    p_type: 'course',
    p_title: `New course published: ${course.name}`,
    p_meta: `${course.code} · ${course.duration}`,
    p_actor: user.id,
  }), 'Log activity');

  res.status(201).json({ course: mapCourse(course), batch: mapBatch(defaultBatch) });
}));

coursesRouter.patch('/:id', requireRole('admin', 'counsellor'), asyncHandler(async (req, res) => {
  const id = parseUuid(req.params.id, 'course id');
  const input = parseInput(courseUpdateSchema, req.body);
  await findCourseOrThrow(id);

  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.code !== undefined) patch.code = input.code.toUpperCase();
  if (input.category !== undefined) patch.category = input.category;
  if (input.duration !== undefined) patch.duration = input.duration;
  if (input.fee !== undefined) patch.fee = input.fee;
  if (input.seats !== undefined) patch.seats = input.seats;
  if (input.trainer !== undefined) patch.trainer = input.trainer;
  if (input.schedule !== undefined) patch.schedule = input.schedule;
  if (input.description !== undefined) patch.description = input.description;
  if (input.accent !== undefined) patch.accent = input.accent;
  if (input.status !== undefined) patch.status = input.status;

  const course = await run<Record<string, any>>(
    db.from('courses').update(patch).eq('id', id).select('*').single(),
    'Update course',
  );
  res.json(mapCourse(course));
}));

coursesRouter.delete('/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const id = parseUuid(req.params.id, 'course id');
  await findCourseOrThrow(id);
  await run(db.from('courses').delete().eq('id', id), 'Delete course');
  res.status(204).end();
}));

coursesRouter.post('/:id/batches', requireRole('admin', 'counsellor'), asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const courseId = parseUuid(req.params.id, 'course id');
  const input = parseInput(batchSchema, { ...req.body, courseId });
  const course = await findCourseOrThrow(courseId);

  const batch = await run<Record<string, any>>(
    db.from('batches').insert({
      course_id: courseId,
      name: input.name,
      days: input.days,
      time: input.time,
      trainer: input.trainer,
      capacity: input.capacity,
    }).select('*').single(),
    'Create batch',
  );

  await run(db.rpc('record_activity', {
    p_type: 'course',
    p_title: `New batch opened: ${batch.name}`,
    p_meta: `${course.name} · ${batch.days}, ${batch.time}`,
    p_actor: user.id,
  }), 'Log activity');

  res.status(201).json(mapBatch(batch));
}));

// ---- Batches (top-level collection) ---------------------------------------

batchesRouter.get('/', asyncHandler(async (_req, res) => {
  const rows = await run<Record<string, any>[]>(db.from('batches').select('*').order('created_at', { ascending: true }), 'List batches');
  res.json(rows.map(mapBatch));
}));

batchesRouter.post('/', requireRole('admin', 'counsellor'), asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const input = parseInput(batchSchema, req.body);
  const course = await findCourseOrThrow(input.courseId);

  const batch = await run<Record<string, any>>(
    db.from('batches').insert({
      course_id: input.courseId,
      name: input.name,
      days: input.days,
      time: input.time,
      trainer: input.trainer,
      capacity: input.capacity,
    }).select('*').single(),
    'Create batch',
  );

  await run(db.rpc('record_activity', {
    p_type: 'course',
    p_title: `New batch opened: ${batch.name}`,
    p_meta: `${course.name} · ${batch.days}, ${batch.time}`,
    p_actor: user.id,
  }), 'Log activity');

  res.status(201).json(mapBatch(batch));
}));

batchesRouter.patch('/:id', requireRole('admin', 'counsellor'), asyncHandler(async (req, res) => {
  const id = parseUuid(req.params.id, 'batch id');
  const input = parseInput(batchSchema.partial().omit({ courseId: true }), req.body);
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.days !== undefined) patch.days = input.days;
  if (input.time !== undefined) patch.time = input.time;
  if (input.trainer !== undefined) patch.trainer = input.trainer;
  if (input.capacity !== undefined) patch.capacity = input.capacity;

  const batch = await run<Record<string, any>[]>(
    db.from('batches').update(patch).eq('id', id).select('*'),
    'Update batch',
  );
  if (!batch[0]) throw new ApiError(404, 'Batch not found');
  res.json(mapBatch(batch[0]));
}));

batchesRouter.delete('/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const id = parseUuid(req.params.id, 'batch id');
  await run(db.from('batches').delete().eq('id', id), 'Delete batch');
  res.status(204).end();
}));
