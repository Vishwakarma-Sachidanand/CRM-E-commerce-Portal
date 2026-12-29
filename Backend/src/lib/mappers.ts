import type { AttendanceStatus } from '../modules/attendance.types.js';

export type Role = 'admin' | 'counsellor' | 'accounts' | 'client';

export interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: Role;
  is_active: boolean;
  preferences: { hiddenTabs?: string[]; sidebarCompact?: boolean } | null;
  created_at: string;
}

export function mapUser(row: ProfileRow) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    isActive: row.is_active,
    preferences: {
      hiddenTabs: Array.isArray(row.preferences?.hiddenTabs) ? row.preferences!.hiddenTabs! : [],
      sidebarCompact: Boolean(row.preferences?.sidebarCompact),
    },
    createdAt: row.created_at,
  };
}

export function mapSettings(row: Record<string, any>, user: { fullName: string; role: Role; preferences: { hiddenTabs: string[]; sidebarCompact: boolean } }) {
  return {
    instituteName: row.institute_name,
    phone: row.institute_phone,
    address: row.address,
    adminName: row.admin_name,
    adminRole: row.admin_role,
    emailNotifications: row.email_notifications,
    paymentAlerts: row.payment_alerts,
    lowStockAlerts: row.low_stock_alerts,
    weeklyDigest: row.weekly_digest,
    lowStockThreshold: row.low_stock_threshold,
    hiddenTabs: user.preferences.hiddenTabs,
    sidebarCompact: user.preferences.sidebarCompact,
    signedInAs: user.fullName,
    signedInRole: user.role,
  };
}

export function mapCourse(row: Record<string, any>) {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    category: row.category,
    duration: row.duration,
    fee: Number(row.fee),
    seats: row.seats,
    trainer: row.trainer,
    schedule: row.schedule,
    description: row.description,
    status: row.status,
    accent: row.accent,
  };
}

export function mapBatch(row: Record<string, any>) {
  return {
    id: row.id,
    courseId: row.course_id,
    name: row.name,
    days: row.days,
    time: row.time,
    trainer: row.trainer,
    capacity: row.capacity,
  };
}

export function mapEnquiry(row: Record<string, any>) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    courseId: row.course_id ?? '',
    source: row.source,
    status: row.status,
    followUpAt: row.follow_up_at ?? null,
    notes: row.notes ?? '',
    topic: row.topic ?? 'Course details',
    createdAt: row.created_at,
  };
}

export function mapStudent(row: Record<string, any>) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email ?? '',
    courseId: row.course_id ?? '',
    batchId: row.batch_id ?? '',
    admissionDate: row.admission_date,
    status: row.status,
    totalFee: Number(row.total_fee),
  };
}

export function mapPayment(row: Record<string, any>) {
  return {
    id: row.id,
    studentId: row.student_id,
    amount: Number(row.amount),
    date: row.paid_on,
    mode: row.mode,
    receiptNo: row.receipt_no,
    note: row.note ?? '',
  };
}

export function mapProduct(row: Record<string, any>) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    price: Number(row.price),
    stock: row.stock,
    sku: row.sku,
    accent: row.accent,
    icon: row.icon,
    description: row.description ?? '',
    isActive: row.is_active,
  };
}

export function mapOrder(row: Record<string, any>) {
  return {
    id: row.code,
    uuid: row.id,
    customer: row.customer_name,
    phone: row.phone,
    customerId: row.customer_id ?? null,
    productId: row.product_id ?? '',
    item: row.item_name,
    qty: row.qty,
    amount: Number(row.amount),
    unitPrice: Number(row.unit_price),
    status: row.status,
    date: row.ordered_on,
    paymentMode: row.payment_mode,
    createdAt: row.created_at,
  };
}

export function mapActivity(row: Record<string, any>) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    meta: row.meta ?? '',
    at: row.created_at,
  };
}

export function buildAttendanceMap(rows: Array<{ batch_id: string; student_id: string; session_date: string; status: AttendanceStatus }>) {
  const map: Record<string, Record<string, AttendanceStatus>> = {};
  for (const row of rows) {
    const key = `${row.session_date}|${row.batch_id}`;
    map[key] = map[key] ?? {};
    map[key][row.student_id] = row.status;
  }
  return map;
}
