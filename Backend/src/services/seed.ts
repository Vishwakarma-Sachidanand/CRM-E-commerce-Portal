import { db, run } from '../lib/supabase.js';
import {
  DEMO_ACTIVITIES,
  DEMO_BATCHES,
  DEMO_COURSES,
  DEMO_ENQUIRIES,
  DEMO_ORDERS,
  DEMO_PAYMENTS,
  DEMO_PRODUCTS,
  DEMO_STUDENTS,
  buildDemoAttendance,
} from './demoData.js';

/** Tables that hold institute data, listed child-first so deletes stay safe. */
export const BUSINESS_TABLES = [
  'activities',
  'stock_movements',
  'attendance_records',
  'payments',
  'orders',
  'enquiries',
  'students',
  'batches',
  'courses',
  'products',
] as const;

export async function wipeBusinessData() {
  for (const table of BUSINESS_TABLES) {
    await run(db.from(table).delete().not('id', 'is', null), `Clear ${table}`);
  }
}

export async function seedDemoData(actorId: string | null = null) {
  await wipeBusinessData();

  await run(db.from('courses').insert(DEMO_COURSES.map((course) => ({ ...course, created_by: actorId }))), 'Seed courses');
  await run(db.from('batches').insert(DEMO_BATCHES), 'Seed batches');
  await run(db.from('students').insert(DEMO_STUDENTS.map((student) => ({ ...student, created_by: actorId }))), 'Seed students');
  await run(db.from('payments').insert(DEMO_PAYMENTS.map((payment) => ({ ...payment, recorded_by: actorId }))), 'Seed payments');
  await run(db.from('enquiries').insert(DEMO_ENQUIRIES.map((enquiry) => ({ ...enquiry, created_by: actorId }))), 'Seed enquiries');
  await run(db.from('products').insert(DEMO_PRODUCTS.map((product) => ({ ...product, created_by: actorId }))), 'Seed products');
  await run(db.from('orders').insert(DEMO_ORDERS.map((order) => ({ ...order, created_by: actorId }))), 'Seed orders');
  await run(db.from('attendance_records').insert(buildDemoAttendance()), 'Seed attendance');
  await run(db.from('activities').insert(DEMO_ACTIVITIES.map((activity) => ({ ...activity, actor_id: actorId }))), 'Seed activities');
  await run(db.rpc('api_set_sequences', { p_order_start: 1049, p_receipt_start: 2043 }), 'Reset sequences');
}
