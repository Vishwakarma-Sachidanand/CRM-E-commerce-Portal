export type PageKey =
  | 'dashboard'
  | 'enquiries'
  | 'students'
  | 'courses'
  | 'attendance'
  | 'fees'
  | 'products'
  | 'orders'
  | 'inventory'
  | 'reports'
  | 'assistant'
  | 'users'
  | 'storefront'
  | 'settings';

export type Accent = 'cyan' | 'blue' | 'mint' | 'violet' | 'amber' | 'rose';

export type UserRole = 'admin' | 'counsellor' | 'accounts' | 'client';

export interface AppUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  isActive: boolean;
  preferences: { hiddenTabs: string[]; sidebarCompact: boolean };
  createdAt: string;
}

export interface MyStudentProfile {
  id: string;
  name: string;
  courseId: string;
  batchId: string;
  admissionDate: string;
  status: StudentStatus;
  totalFee: number;
  paid: number;
  due: number;
  attendanceRate: number | null;
}

export type EnquiryStatus = 'New' | 'Contacted' | 'Follow-up' | 'Converted' | 'Lost';
export type EnquirySource = 'Instagram' | 'Referral' | 'Website' | 'Walk-in' | 'WhatsApp' | 'Google Ads';

export interface Enquiry {
  id: string;
  name: string;
  phone: string;
  courseId: string;
  source: EnquirySource;
  status: EnquiryStatus;
  followUpAt: string | null;
  notes: string;
  topic: string;
  createdAt: string;
}

export type StudentStatus = 'Active' | 'On Hold' | 'Completed';

export interface Student {
  id: string;
  name: string;
  phone: string;
  email: string;
  courseId: string;
  batchId: string;
  admissionDate: string;
  status: StudentStatus;
  totalFee: number;
}

export interface Course {
  id: string;
  name: string;
  code: string;
  category: string;
  duration: string;
  fee: number;
  seats: number;
  trainer: string;
  schedule: string;
  description: string;
  status: 'Active' | 'Archived';
  accent: Accent;
}

export interface Batch {
  id: string;
  courseId: string;
  name: string;
  days: string;
  time: string;
  trainer: string;
  capacity: number;
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Late';
export type AttendanceMap = Record<string, Record<string, AttendanceStatus>>;

export type PaymentMode = 'UPI' | 'Cash' | 'Card' | 'Bank Transfer';

export interface Payment {
  id: string;
  studentId: string;
  amount: number;
  date: string;
  mode: PaymentMode;
  receiptNo: string;
  note?: string;
}

export type ProductCategory =
  | 'Online Course'
  | 'Recorded Course'
  | 'Study Material'
  | 'Books'
  | 'Accessories'
  | 'Digital Product';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  sku: string;
  accent: Accent;
  icon: string;
  description: string;
  isActive?: boolean;
}

export type OrderStatus = 'Paid' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';

export interface Order {
  id: string;
  uuid?: string;
  customer: string;
  phone: string;
  customerId?: string | null;
  productId: string;
  item: string;
  qty: number;
  amount: number;
  unitPrice?: number;
  status: OrderStatus;
  date: string;
  paymentMode: PaymentMode;
}

export type ActivityType = 'enquiry' | 'student' | 'payment' | 'order' | 'inventory' | 'course';

export interface Activity {
  id: string;
  type: ActivityType;
  title: string;
  meta: string;
  at: string;
}

export interface Settings {
  instituteName: string;
  phone: string;
  address: string;
  adminName: string;
  adminRole: string;
  emailNotifications: boolean;
  paymentAlerts: boolean;
  lowStockAlerts: boolean;
  weeklyDigest: boolean;
  lowStockThreshold?: number;
  hiddenTabs: PageKey[];
  sidebarCompact: boolean;
  signedInAs?: string;
  signedInRole?: UserRole;
}

export interface CrmState {
  students: Student[];
  courses: Course[];
  batches: Batch[];
  enquiries: Enquiry[];
  attendance: AttendanceMap;
  payments: Payment[];
  products: Product[];
  orders: Order[];
  activities: Activity[];
  users: AppUser[];
  myStudent: MyStudentProfile | null;
  settings: Settings;
}

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'warning';
}
