import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, parseInput } from '../lib/http.js';
import {
  buildAttendanceMap,
  mapActivity,
  mapBatch,
  mapCourse,
  mapEnquiry,
  mapOrder,
  mapPayment,
  mapProduct,
  mapSettings,
  mapStudent,
} from '../lib/mappers.js';
import { db, run } from '../lib/supabase.js';
import { currentUser, requireRole } from '../middleware/auth.js';
import { seedDemoData, wipeBusinessData } from '../services/seed.js';

export const backupRouter = Router();
export const maintenanceRouter = Router();

backupRouter.get('/', requireRole('admin'), asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const [settingsRows, courses, batches, enquiries, students, payments, products, orders, attendance, activities] = await Promise.all([
    run<Record<string, any>[]>(db.from('app_settings').select('*').eq('id', 1).limit(1), 'Export settings'),
    run<Record<string, any>[]>(db.from('courses').select('*').order('created_at'), 'Export courses'),
    run<Record<string, any>[]>(db.from('batches').select('*').order('created_at'), 'Export batches'),
    run<Record<string, any>[]>(db.from('enquiries').select('*').order('created_at'), 'Export enquiries'),
    run<Record<string, any>[]>(db.from('students').select('*').order('created_at'), 'Export students'),
    run<Record<string, any>[]>(db.from('payments').select('*').order('paid_on'), 'Export payments'),
    run<Record<string, any>[]>(db.from('products').select('*').order('created_at'), 'Export products'),
    run<Record<string, any>[]>(db.from('orders').select('*').order('created_at'), 'Export orders'),
    run<Record<string, any>[]>(db.from('attendance_records').select('*'), 'Export attendance'),
    run<Record<string, any>[]>(db.from('activities').select('*').order('created_at', { ascending: false }).limit(500), 'Export activity'),
  ]);

  res.json({
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: mapSettings(settingsRows[0] ?? {}, user),
    courses: courses.map(mapCourse),
    batches: batches.map(mapBatch),
    enquiries: enquiries.map(mapEnquiry),
    students: students.map(mapStudent),
    payments: payments.map(mapPayment),
    products: products.map(mapProduct),
    orders: orders.map(mapOrder),
    attendance: buildAttendanceMap(attendance as any),
    activities: activities.map(mapActivity),
  });
}));

const restoreSchema = z.object({
  courses: z.array(z.record(z.any())).default([]),
  batches: z.array(z.record(z.any())).default([]),
  enquiries: z.array(z.record(z.any())).default([]),
  students: z.array(z.record(z.any())).default([]),
  payments: z.array(z.record(z.any())).default([]),
  products: z.array(z.record(z.any())).default([]),
  orders: z.array(z.record(z.any())).default([]),
  attendance: z.record(z.string(), z.record(z.string(), z.string())).default({}),
});

backupRouter.put('/', requireRole('admin'), asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const input = parseInput(restoreSchema, req.body);

  if (input.courses.length === 0 && input.products.length === 0) {
    throw new ApiError(422, 'This backup does not contain any courses or products');
  }

  await wipeBusinessData();

  const courseIds = new Set(input.courses.map((row) => row.id));
  const batchIds = new Set(input.batches.map((row) => row.id));
  const productIds = new Set(input.products.map((row) => row.id));

  if (input.courses.length) {
    await run(db.from('courses').insert(input.courses.map((row) => ({
      id: row.id,
      name: row.name,
      code: row.code,
      category: row.category ?? 'Online Course',
      duration: row.duration ?? '',
      fee: Number(row.fee) || 0,
      seats: Number(row.seats) || 30,
      trainer: row.trainer ?? '',
      schedule: row.schedule ?? '',
      description: row.description ?? '',
      status: row.status === 'Archived' ? 'Archived' : 'Active',
      accent: row.accent ?? 'blue',
      created_by: user.id,
    }))), 'Restore courses');
  }

  if (input.batches.length) {
    await run(db.from('batches').insert(input.batches
      .filter((row) => courseIds.has(row.courseId))
      .map((row) => ({
        id: row.id,
        course_id: row.courseId,
        name: row.name,
        days: row.days ?? '',
        time: row.time ?? '',
        trainer: row.trainer ?? '',
        capacity: Number(row.capacity) || 30,
      }))), 'Restore batches');
  }

  if (input.students.length) {
    await run(db.from('students').insert(input.students.map((row) => ({
      id: row.id,
      name: row.name,
      phone: row.phone,
      email: row.email ?? '',
      course_id: courseIds.has(row.courseId) ? row.courseId : null,
      batch_id: batchIds.has(row.batchId) ? row.batchId : null,
      admission_date: row.admissionDate ?? new Date().toISOString().slice(0, 10),
      status: row.status ?? 'Active',
      total_fee: Number(row.totalFee) || 0,
      created_by: user.id,
    }))), 'Restore students');
  }

  if (input.payments.length) {
    await run(db.from('payments').insert(input.payments.map((row) => ({
      id: row.id,
      student_id: row.studentId,
      amount: Number(row.amount) || 0,
      paid_on: row.date ?? new Date().toISOString().slice(0, 10),
      mode: row.mode ?? 'UPI',
      receipt_no: row.receiptNo,
      note: row.note ?? '',
      recorded_by: user.id,
    }))), 'Restore payments');
  }

  if (input.enquiries.length) {
    await run(db.from('enquiries').insert(input.enquiries.map((row) => ({
      id: row.id,
      name: row.name,
      phone: row.phone,
      course_id: courseIds.has(row.courseId) ? row.courseId : null,
      source: row.source ?? 'Website',
      status: row.status ?? 'New',
      follow_up_at: row.followUpAt ?? null,
      notes: row.notes ?? '',
      topic: row.topic ?? 'Course details',
      created_by: user.id,
    }))), 'Restore enquiries');
  }

  if (input.products.length) {
    await run(db.from('products').insert(input.products.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category ?? 'Study Material',
      price: Number(row.price) || 0,
      stock: Number(row.stock) || 0,
      sku: row.sku,
      accent: row.accent ?? 'blue',
      icon: row.icon ?? 'book',
      description: row.description ?? '',
      is_active: row.isActive !== false,
      created_by: user.id,
    }))), 'Restore products');
  }

  if (input.orders.length) {
    await run(db.from('orders').insert(input.orders.map((row) => ({
      code: row.id,
      customer_name: row.customer,
      phone: row.phone,
      product_id: productIds.has(row.productId) ? row.productId : null,
      item_name: row.item,
      qty: Number(row.qty) || 1,
      unit_price: Number(row.unitPrice) || Number(row.amount) || 0,
      amount: Number(row.amount) || 0,
      status: row.status ?? 'Paid',
      payment_mode: row.paymentMode ?? 'UPI',
      ordered_on: row.date ?? new Date().toISOString().slice(0, 10),
      stock_released: row.status === 'Cancelled',
      created_by: user.id,
    }))), 'Restore orders');
  }

  const attendanceRows: Record<string, unknown>[] = [];
  for (const [key, records] of Object.entries(input.attendance)) {
    const [sessionDate, batchId] = key.split('|');
    if (!sessionDate || !batchId || !batchIds.has(batchId)) continue;
    for (const [studentId, status] of Object.entries(records)) {
      attendanceRows.push({
        batch_id: batchId,
        student_id: studentId,
        session_date: sessionDate,
        status,
        marked_by: user.id,
      });
    }
  }
  if (attendanceRows.length) {
    await run(db.from('attendance_records').upsert(attendanceRows, { onConflict: 'batch_id,student_id,session_date' }), 'Restore attendance');
  }

  const maxOrder = input.orders.reduce((max, row) => Math.max(max, Number(String(row.id).replace(/\D/g, '')) || 0), 1048);
  const maxReceipt = input.payments.reduce((max, row) => Math.max(max, Number(String(row.receiptNo).replace(/\D/g, '')) || 0), 2042);
  await run(db.rpc('api_set_sequences', { p_order_start: maxOrder + 1, p_receipt_start: maxReceipt + 1 }), 'Reset sequences');

  await run(db.rpc('record_activity', {
    p_type: 'course',
    p_title: 'Workspace restored from a backup',
    p_meta: `${input.courses.length} courses · ${input.students.length} students · ${input.orders.length} orders`,
    p_actor: user.id,
  }), 'Log activity');

  res.json({ ok: true });
}));

maintenanceRouter.post('/reset', requireRole('admin'), asyncHandler(async (req, res) => {
  const user = currentUser(req);
  await seedDemoData(user.id);
  await run(db.rpc('record_activity', {
    p_type: 'course',
    p_title: 'Workspace reset to demo data',
    p_meta: `Performed by ${user.fullName || user.email}`,
    p_actor: user.id,
  }), 'Log activity');
  res.json({ ok: true });
}));
