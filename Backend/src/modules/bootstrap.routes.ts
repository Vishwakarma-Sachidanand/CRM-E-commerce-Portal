import { Router } from 'express';
import { asyncHandler } from '../lib/http.js';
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
  mapUser,
  type ProfileRow,
} from '../lib/mappers.js';
import { db, run } from '../lib/supabase.js';
import { currentUser } from '../middleware/auth.js';

export const bootstrapRouter = Router();

const ACTIVITY_LIMIT = 48;

bootstrapRouter.get('/', asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const isAdmin = user.role === 'admin';
  const canAcademy = user.role === 'admin' || user.role === 'counsellor';
  const canCommerce = user.role === 'admin' || user.role === 'accounts';
  const canFees = user.role === 'admin' || user.role === 'counsellor' || user.role === 'accounts';
  const isClient = user.role === 'client';

  const [settingsRows, courseRows, batchRows] = await Promise.all([
    run<Record<string, any>[]>(db.from('app_settings').select('*').eq('id', 1).limit(1), 'Load settings'),
    run<Record<string, any>[]>(db.from('courses').select('*').order('created_at', { ascending: true }), 'Load courses'),
    run<Record<string, any>[]>(db.from('batches').select('*').order('created_at', { ascending: true }), 'Load batches'),
  ]);

  const payload: Record<string, unknown> = {
    settings: mapSettings(settingsRows[0] ?? {}, user),
    courses: courseRows.map(mapCourse),
    batches: batchRows.map(mapBatch),
    enquiries: [],
    students: [],
    payments: [],
    products: [],
    orders: [],
    activities: [],
    attendance: {},
    users: [],
    myStudent: null,
  };

  if (isClient) {
    const [productRows, orderRows, studentRows] = await Promise.all([
      run<Record<string, any>[]>(db.from('products').select('*').eq('is_active', true).order('created_at', { ascending: true }), 'Load products'),
      run<Record<string, any>[]>(db.from('orders').select('*').eq('customer_id', user.id).order('created_at', { ascending: false }), 'Load orders'),
      run<Record<string, any>[]>(db.from('students').select('*').eq('user_id', user.id).limit(1), 'Load student record'),
    ]);

    payload.products = productRows.map(mapProduct);
    payload.orders = orderRows.map(mapOrder);

    if (studentRows[0]) {
      const student = studentRows[0];
      const [paymentRows, attendanceRows] = await Promise.all([
        run<Record<string, any>[]>(db.from('payments').select('amount').eq('student_id', student.id), 'Load payments'),
        run<Record<string, any>[]>(db.from('attendance_records').select('status').eq('student_id', student.id), 'Load attendance'),
      ]);
      const paid = paymentRows.reduce((total, row) => total + Number(row.amount), 0);
      const present = attendanceRows.filter((row) => row.status !== 'Absent').length;
      payload.myStudent = {
        id: student.id,
        name: student.name,
        courseId: student.course_id,
        batchId: student.batch_id,
        admissionDate: student.admission_date,
        status: student.status,
        totalFee: Number(student.total_fee),
        paid,
        due: Math.max(0, Number(student.total_fee) - paid),
        attendanceRate: attendanceRows.length ? Math.round((present / attendanceRows.length) * 100) : null,
      };
    }

    res.json(payload);
    return;
  }

  const queries: Promise<unknown>[] = [
    run<Record<string, any>[]>(db.from('activities').select('*').order('created_at', { ascending: false }).limit(ACTIVITY_LIMIT), 'Load activity').then((rows) => {
      payload.activities = rows.map(mapActivity);
    }),
    isAdmin
      ? run<ProfileRow[]>(db.from('profiles').select('*').order('created_at', { ascending: false }), 'Load users').then((rows) => {
          payload.users = rows.map(mapUser);
        })
      : Promise.resolve(),
  ];

  if (canFees) {
    queries.push(
      run<Record<string, any>[]>(db.from('enquiries').select('*').order('created_at', { ascending: false }), 'Load enquiries').then((rows) => {
        payload.enquiries = rows.map(mapEnquiry);
      }),
      run<Record<string, any>[]>(db.from('students').select('*').order('admission_date', { ascending: false }), 'Load students').then((rows) => {
        payload.students = rows.map(mapStudent);
      }),
      run<Record<string, any>[]>(db.from('payments').select('*').order('paid_on', { ascending: false }), 'Load payments').then((rows) => {
        payload.payments = rows.map(mapPayment);
      }),
    );
  }

  if (canAcademy) {
    queries.push(
      run<Record<string, any>[]>(db.from('attendance_records').select('batch_id, student_id, session_date, status'), 'Load attendance').then((rows) => {
        payload.attendance = buildAttendanceMap(rows as any);
      }),
    );
  }

  if (canCommerce) {
    queries.push(
      run<Record<string, any>[]>(db.from('products').select('*').order('created_at', { ascending: true }), 'Load products').then((rows) => {
        payload.products = rows.map(mapProduct);
      }),
      run<Record<string, any>[]>(db.from('orders').select('*').order('created_at', { ascending: false }), 'Load orders').then((rows) => {
        payload.orders = rows.map(mapOrder);
      }),
    );
  }

  await Promise.all(queries);
  res.json(payload);
}));
