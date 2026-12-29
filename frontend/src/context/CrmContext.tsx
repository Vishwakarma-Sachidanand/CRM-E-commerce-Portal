import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, apiFetch, errorMessage } from '../lib/api';
import { uid } from '../lib/utils';
import type {
  Activity,
  AppUser,
  AttendanceMap,
  AttendanceStatus,
  Batch,
  Course,
  CrmState,
  Enquiry,
  EnquiryStatus,
  MyStudentProfile,
  Order,
  OrderStatus,
  PageKey,
  Payment,
  PaymentMode,
  Product,
  Settings,
  Student,
  StudentStatus,
  ToastMessage,
  UserRole,
} from '../types';
import { useAuth } from './AuthContext';

export interface EnquiryInput {
  name: string;
  phone: string;
  courseId: string;
  source: Enquiry['source'];
  status: EnquiryStatus;
  followUpAt: string | null;
  notes: string;
  topic: string;
}

export interface StudentInput {
  name: string;
  phone: string;
  email: string;
  courseId: string;
  batchId: string;
  admissionDate: string;
  status: StudentStatus;
  totalFee: number;
}

export interface PaymentInput {
  studentId: string;
  amount: number;
  mode: PaymentMode;
  date: string;
  note: string;
}

export interface ProductInput {
  name: string;
  category: Product['category'];
  price: number;
  stock: number;
  sku: string;
  accent: Product['accent'];
  icon: string;
  description: string;
}

export interface CourseInput {
  name: string;
  code: string;
  category: string;
  duration: string;
  fee: number;
  seats: number;
  trainer: string;
  schedule: string;
  description: string;
  accent: Course['accent'];
}

export interface OrderInput {
  customer: string;
  phone: string;
  productId: string;
  qty: number;
  paymentMode: PaymentMode;
}

export interface BatchInput {
  courseId: string;
  name: string;
  days: string;
  time: string;
  trainer: string;
  capacity: number;
}

export interface UserInput {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  phone: string;
}

export interface UserPatch {
  fullName?: string;
  phone?: string;
  role?: UserRole;
  isActive?: boolean;
  password?: string;
}

interface CrmContextValue extends CrmState {
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addEnquiry: (input: EnquiryInput) => Promise<boolean>;
  updateEnquiryStatus: (id: string, status: EnquiryStatus) => Promise<boolean>;
  convertEnquiry: (id: string) => Promise<boolean>;
  addStudent: (input: StudentInput) => Promise<boolean>;
  recordPayment: (input: PaymentInput) => Promise<boolean>;
  addCourse: (input: CourseInput) => Promise<Course | null>;
  addBatch: (input: BatchInput) => Promise<boolean>;
  saveAttendance: (date: string, batchId: string, records: Record<string, AttendanceStatus>) => Promise<boolean>;
  addProduct: (input: ProductInput, quantity?: number) => Promise<Product | null>;
  updateProduct: (id: string, input: ProductInput) => Promise<boolean>;
  adjustStock: (productId: string, mode: 'add' | 'set', quantity: number) => Promise<boolean>;
  createOrder: (input: OrderInput) => Promise<Order | null>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<boolean>;
  updateSettings: (patch: Partial<Settings>) => Promise<boolean>;
  resetData: () => Promise<boolean>;
  importData: (next: CrmState) => Promise<boolean>;
  createUser: (input: UserInput) => Promise<boolean>;
  updateUser: (id: string, patch: UserPatch) => Promise<boolean>;
  deleteUser: (id: string) => Promise<boolean>;
  toasts: ToastMessage[];
  notify: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
}

interface BootstrapPayload {
  settings: Settings;
  courses: Course[];
  batches: Batch[];
  enquiries: Enquiry[];
  students: Student[];
  payments: Payment[];
  products: Product[];
  orders: Order[];
  activities: Activity[];
  attendance: AttendanceMap;
  users?: AppUser[];
  myStudent?: MyStudentProfile | null;
}

const emptyState: CrmState = {
  students: [],
  courses: [],
  batches: [],
  enquiries: [],
  attendance: {},
  payments: [],
  products: [],
  orders: [],
  activities: [],
  users: [],
  myStudent: null,
  settings: {
    instituteName: 'STech AI Coaching Centre',
    phone: '',
    address: '',
    adminName: '',
    adminRole: '',
    emailNotifications: true,
    paymentAlerts: true,
    lowStockAlerts: true,
    weeklyDigest: false,
    hiddenTabs: [],
    sidebarCompact: false,
  },
};

const CrmContext = createContext<CrmContextValue | null>(null);

function normalise(payload: BootstrapPayload): CrmState {
  return {
    students: payload.students ?? [],
    courses: payload.courses ?? [],
    batches: payload.batches ?? [],
    enquiries: payload.enquiries ?? [],
    attendance: payload.attendance ?? {},
    payments: payload.payments ?? [],
    products: payload.products ?? [],
    orders: payload.orders ?? [],
    activities: payload.activities ?? [],
    users: payload.users ?? [],
    myStudent: payload.myStudent ?? null,
    settings: {
      ...emptyState.settings,
      ...payload.settings,
      hiddenTabs: (payload.settings?.hiddenTabs ?? []) as PageKey[],
      sidebarCompact: Boolean(payload.settings?.sidebarCompact),
    },
  };
}

export function CrmProvider({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const [state, setState] = useState<CrmState>(emptyState);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ToastMessage['tone'] = 'success') => {
    const id = uid('toast');
    setToasts((current) => [...current.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 3800);
  }, []);

  const handleError = useCallback((caught: unknown, shown = true) => {
    if (caught instanceof ApiError && caught.status === 401) {
      void signOut();
      return;
    }
    if (shown) notify(errorMessage(caught), 'warning');
  }, [notify, signOut]);

  const refresh = useCallback(async () => {
    try {
      const payload = await apiFetch<BootstrapPayload>('/bootstrap');
      setState(normalise(payload));
      setError(null);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        void signOut();
        return;
      }
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [signOut]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const attempt = useCallback(async (task: () => Promise<void>): Promise<boolean> => {
    try {
      await task();
      return true;
    } catch (caught) {
      handleError(caught);
      return false;
    }
  }, [handleError]);

  const addEnquiry = useCallback((input: EnquiryInput) => attempt(async () => {
    const enquiry = await apiFetch<Enquiry>('/enquiries', { method: 'POST', body: input });
    setState((current) => ({ ...current, enquiries: [enquiry, ...current.enquiries] }));
    void refresh();
  }), [attempt, refresh]);

  const updateEnquiryStatus = useCallback((id: string, status: EnquiryStatus) => attempt(async () => {
    const enquiry = await apiFetch<Enquiry>(`/enquiries/${id}`, { method: 'PATCH', body: { status } });
    setState((current) => ({
      ...current,
      enquiries: current.enquiries.map((item) => (item.id === id ? enquiry : item)),
    }));
  }), [attempt]);

  const convertEnquiry = useCallback((id: string) => attempt(async () => {
    const { student, enquiry } = await apiFetch<{ student: Student; enquiry: Enquiry | null }>(`/enquiries/${id}/convert`, {
      method: 'POST',
      body: {},
    });
    setState((current) => ({
      ...current,
      students: [student, ...current.students],
      enquiries: enquiry ? current.enquiries.map((item) => (item.id === id ? enquiry : item)) : current.enquiries,
    }));
    void refresh();
  }), [attempt, refresh]);

  const addStudent = useCallback((input: StudentInput) => attempt(async () => {
    const student = await apiFetch<Student>('/students', { method: 'POST', body: input });
    setState((current) => ({ ...current, students: [student, ...current.students] }));
    void refresh();
  }), [attempt, refresh]);

  const recordPayment = useCallback((input: PaymentInput) => attempt(async () => {
    const payment = await apiFetch<Payment>('/payments', { method: 'POST', body: input });
    setState((current) => ({ ...current, payments: [payment, ...current.payments] }));
    void refresh();
  }), [attempt, refresh]);

  const addCourse = useCallback(async (input: CourseInput): Promise<Course | null> => {
    try {
      const { course, batch } = await apiFetch<{ course: Course; batch: Batch }>('/courses', { method: 'POST', body: input });
      setState((current) => ({
        ...current,
        courses: [course, ...current.courses],
        batches: [...current.batches, batch],
      }));
      void refresh();
      return course;
    } catch (caught) {
      handleError(caught);
      return null;
    }
  }, [handleError, refresh]);

  const addBatch = useCallback((input: BatchInput) => attempt(async () => {
    const batch = await apiFetch<Batch>('/batches', { method: 'POST', body: input });
    setState((current) => ({ ...current, batches: [...current.batches, batch] }));
    void refresh();
  }), [attempt, refresh]);

  const saveAttendance = useCallback((date: string, batchId: string, records: Record<string, AttendanceStatus>) => attempt(async () => {
    await apiFetch('/attendance', { method: 'PUT', body: { date, batchId, records } });
    setState((current) => ({
      ...current,
      attendance: { ...current.attendance, [`${date}|${batchId}`]: records },
    }));
  }), [attempt]);

  const addProduct = useCallback(async (input: ProductInput, quantity?: number): Promise<Product | null> => {
    try {
      const body = { ...input, stock: typeof quantity === 'number' ? Math.max(0, quantity) : Math.max(0, input.stock) };
      const product = await apiFetch<Product>('/products', { method: 'POST', body });
      setState((current) => ({ ...current, products: [product, ...current.products] }));
      void refresh();
      return product;
    } catch (caught) {
      handleError(caught);
      return null;
    }
  }, [handleError, refresh]);

  const updateProduct = useCallback((id: string, input: ProductInput) => attempt(async () => {
    const product = await apiFetch<Product>(`/products/${id}`, { method: 'PATCH', body: input });
    setState((current) => ({
      ...current,
      products: current.products.map((item) => (item.id === id ? product : item)),
    }));
  }), [attempt]);

  const adjustStock = useCallback((productId: string, mode: 'add' | 'set', quantity: number) => attempt(async () => {
    const product = await apiFetch<Product>(`/products/${productId}/stock`, {
      method: 'POST',
      body: { mode, quantity },
    });
    setState((current) => ({
      ...current,
      products: current.products.map((item) => (item.id === productId ? product : item)),
    }));
    void refresh();
  }), [attempt, refresh]);

  const createOrder = useCallback(async (input: OrderInput): Promise<Order | null> => {
    try {
      const order = await apiFetch<Order>('/orders', { method: 'POST', body: input });
      setState((current) => ({
        ...current,
        orders: [order, ...current.orders],
        products: current.products.map((item) =>
          item.id === input.productId ? { ...item, stock: Math.max(0, item.stock - input.qty) } : item,
        ),
      }));
      void refresh();
      return order;
    } catch (caught) {
      handleError(caught);
      return null;
    }
  }, [handleError, refresh]);

  const updateOrderStatus = useCallback((orderId: string, status: OrderStatus) => attempt(async () => {
    const order = await apiFetch<Order>(`/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      body: { status },
    });
    setState((current) => ({
      ...current,
      orders: current.orders.map((item) => (item.id === orderId ? order : item)),
    }));
    void refresh();
  }), [attempt, refresh]);

  const updateSettings = useCallback((patch: Partial<Settings>) => attempt(async () => {
    const settings = await apiFetch<Settings>('/settings', { method: 'PUT', body: patch });
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        ...settings,
        hiddenTabs: (settings.hiddenTabs ?? []) as PageKey[],
      },
    }));
  }), [attempt]);

  const resetData = useCallback(() => attempt(async () => {
    await apiFetch('/maintenance/reset', { method: 'POST', body: {} });
    await refresh();
  }), [attempt, refresh]);

  const importData = useCallback((next: CrmState) => attempt(async () => {
    await apiFetch('/backup', { method: 'PUT', body: next });
    await refresh();
  }), [attempt, refresh]);

  const createUser = useCallback((input: UserInput) => attempt(async () => {
    const user = await apiFetch<AppUser>('/users', { method: 'POST', body: input });
    setState((current) => ({ ...current, users: [user, ...current.users] }));
  }), [attempt]);

  const updateUser = useCallback((id: string, patch: UserPatch) => attempt(async () => {
    const user = await apiFetch<AppUser>(`/users/${id}`, { method: 'PATCH', body: patch });
    setState((current) => ({ ...current, users: current.users.map((item) => (item.id === id ? user : item)) }));
  }), [attempt]);

  const deleteUser = useCallback((id: string) => attempt(async () => {
    await apiFetch(`/users/${id}`, { method: 'DELETE' });
    setState((current) => ({ ...current, users: current.users.filter((item) => item.id !== id) }));
  }), [attempt]);

  const value = useMemo<CrmContextValue>(() => ({
    ...state,
    loading,
    error,
    refresh,
    addEnquiry,
    updateEnquiryStatus,
    convertEnquiry,
    addStudent,
    recordPayment,
    addCourse,
    addBatch,
    saveAttendance,
    addProduct,
    updateProduct,
    adjustStock,
    createOrder,
    updateOrderStatus,
    updateSettings,
    resetData,
    importData,
    createUser,
    updateUser,
    deleteUser,
    toasts,
    notify,
    dismissToast,
  }), [
    state, loading, error, refresh, addEnquiry, updateEnquiryStatus, convertEnquiry, addStudent,
    recordPayment, addCourse, addBatch, saveAttendance, addProduct, updateProduct, adjustStock,
    createOrder, updateOrderStatus, updateSettings, resetData, importData, createUser, updateUser,
    deleteUser, toasts, notify, dismissToast,
  ]);

  return <CrmContext.Provider value={value}>{children}</CrmContext.Provider>;
}

export function useCrm() {
  const context = useContext(CrmContext);
  if (!context) throw new Error('useCrm must be used inside CrmProvider');
  return context;
}
