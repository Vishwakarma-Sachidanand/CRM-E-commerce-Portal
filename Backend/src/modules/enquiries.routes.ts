import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, parseInput, parseUuid } from '../lib/http.js';
import { mapEnquiry, mapStudent } from '../lib/mappers.js';
import { db, run } from '../lib/supabase.js';
import { currentUser, requireRole } from '../middleware/auth.js';

export const enquiriesRouter = Router();

const statusSchema = z.enum(['New', 'Contacted', 'Follow-up', 'Converted', 'Lost']);
const sourceSchema = z.enum(['Instagram', 'Referral', 'Website', 'Walk-in', 'WhatsApp', 'Google Ads']);

const createSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(80),
  phone: z.string().trim().min(6, 'Phone number is required').max(24),
  courseId: z.string().uuid().optional().or(z.literal('')).transform((value) => (value ? value : null)),
  source: sourceSchema.default('Website'),
  status: statusSchema.default('New'),
  followUpAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  notes: z.string().trim().max(2000).default(''),
  topic: z.string().trim().min(2).max(60).default('Course details'),
});

const updateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().min(6).max(24).optional(),
  courseId: z.string().uuid().nullable().optional(),
  source: sourceSchema.optional(),
  status: statusSchema.optional(),
  followUpAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  notes: z.string().trim().max(2000).optional(),
  topic: z.string().trim().min(2).max(60).optional(),
});

enquiriesRouter.get('/', requireRole('admin', 'counsellor', 'accounts'), asyncHandler(async (_req, res) => {
  const rows = await run<Record<string, any>[]>(
    db.from('enquiries').select('*').order('created_at', { ascending: false }),
    'List enquiries',
  );
  res.json(rows.map(mapEnquiry));
}));

// Staff add walk-in / phone enquiries; signed-in visitors can request a callback.
enquiriesRouter.post('/', asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const isStaff = user.role === 'admin' || user.role === 'counsellor';
  const input = parseInput(isStaff ? createSchema : createSchema.pick({ name: true, phone: true, courseId: true, notes: true }), req.body);

  let courseName = '';
  if (input.courseId) {
    const courseRows = await run<Record<string, any>[]>(db.from('courses').select('id, name').eq('id', input.courseId).limit(1), 'Load course');
    if (!courseRows[0]) throw new ApiError(422, 'Select a valid course');
    courseName = courseRows[0].name;
  }

  const enquiry = await run<Record<string, any>>(
    db.from('enquiries').insert({
      name: input.name,
      phone: input.phone,
      course_id: input.courseId ?? null,
      source: isStaff && 'source' in input ? input.source : 'Website',
      status: isStaff && 'status' in input ? input.status : 'New',
      follow_up_at: isStaff && 'followUpAt' in input ? input.followUpAt ?? null : null,
      notes: input.notes,
      topic: isStaff && 'topic' in input ? input.topic : 'Course details',
      created_by: user.id,
    }).select('*').single(),
    'Create enquiry',
  );

  await run(db.rpc('record_activity', {
    p_type: 'enquiry',
    p_title: `New enquiry received from ${enquiry.name}`,
    p_meta: `${courseName || 'General'} · ${enquiry.source}`,
    p_actor: user.id,
  }), 'Log activity');

  res.status(201).json(mapEnquiry(enquiry));
}));

enquiriesRouter.patch('/:id', requireRole('admin', 'counsellor'), asyncHandler(async (req, res) => {
  const id = parseUuid(req.params.id, 'enquiry id');
  const input = parseInput(updateSchema, req.body);

  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.phone !== undefined) patch.phone = input.phone;
  if (input.courseId !== undefined) patch.course_id = input.courseId;
  if (input.source !== undefined) patch.source = input.source;
  if (input.status !== undefined) patch.status = input.status;
  if (input.followUpAt !== undefined) patch.follow_up_at = input.followUpAt;
  if (input.notes !== undefined) patch.notes = input.notes;
  if (input.topic !== undefined) patch.topic = input.topic;

  const rows = await run<Record<string, any>[]>(
    db.from('enquiries').update(patch).eq('id', id).select('*'),
    'Update enquiry',
  );
  if (!rows[0]) throw new ApiError(404, 'Enquiry not found');
  res.json(mapEnquiry(rows[0]));
}));

enquiriesRouter.post('/:id/convert', requireRole('admin', 'counsellor'), asyncHandler(async (req, res) => {
  const id = parseUuid(req.params.id, 'enquiry id');
  const input = parseInput(z.object({ batchId: z.string().uuid().optional().nullable() }), req.body ?? {});

  const student = await run<Record<string, any>>(
    db.rpc('api_convert_enquiry', {
      p_enquiry_id: id,
      p_batch_id: input.batchId ?? null,
      p_actor: currentUser(req).id,
    }),
    'Convert enquiry',
  );

  const enquiryRows = await run<Record<string, any>[]>(db.from('enquiries').select('*').eq('id', id).limit(1), 'Load enquiry');
  res.json({ student: mapStudent(student), enquiry: enquiryRows[0] ? mapEnquiry(enquiryRows[0]) : null });
}));

enquiriesRouter.delete('/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const id = parseUuid(req.params.id, 'enquiry id');
  const rows = await run<Record<string, any>[]>(db.from('enquiries').delete().eq('id', id).select('id'), 'Delete enquiry');
  if (!rows[0]) throw new ApiError(404, 'Enquiry not found');
  res.status(204).end();
}));
