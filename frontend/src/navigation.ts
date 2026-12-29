import {
  BarChart3,
  BookOpen,
  Boxes,
  CalendarCheck,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  MessageSquareText,
  Package,
  Settings,
  ShoppingBag,
  Store,
  UsersRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { PageKey, UserRole } from './types';

export interface NavItem {
  key: PageKey;
  label: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Academy',
    items: [
      { key: 'enquiries', label: 'Enquiries', icon: Inbox },
      { key: 'students', label: 'Students', icon: GraduationCap },
      { key: 'courses', label: 'Courses & Batches', icon: BookOpen },
      { key: 'attendance', label: 'Attendance', icon: CalendarCheck },
      { key: 'fees', label: 'Fees & Payments', icon: Wallet },
    ],
  },
  {
    label: 'Commerce',
    items: [
      { key: 'products', label: 'E-Commerce Products', icon: Package },
      { key: 'orders', label: 'Orders & Sales', icon: ShoppingBag },
      { key: 'inventory', label: 'Inventory', icon: Boxes },
    ],
  },
  {
    label: 'Administration',
    items: [
      { key: 'reports', label: 'Reports', icon: BarChart3 },
      { key: 'assistant', label: 'AI Assistant', icon: MessageSquareText },
      { key: 'users', label: 'Users & Roles', icon: UsersRound },
      { key: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const CLIENT_NAV_GROUPS: NavGroup[] = [
  {
    label: 'Store',
    items: [
      { key: 'storefront', label: 'Storefront', icon: Store },
      { key: 'orders', label: 'My Orders', icon: ShoppingBag },
    ],
  },
  {
    label: 'Account',
    items: [{ key: 'settings', label: 'My Account', icon: Settings }],
  },
];

export const PAGE_LABELS: Record<PageKey, string> = {
  dashboard: 'Dashboard',
  enquiries: 'Enquiries',
  students: 'Students',
  courses: 'Courses & Batches',
  attendance: 'Attendance',
  fees: 'Fees & Payments',
  products: 'E-Commerce Products',
  orders: 'Orders & Sales',
  inventory: 'Inventory',
  reports: 'Reports',
  assistant: 'AI Assistant',
  users: 'Users & Roles',
  storefront: 'Storefront',
  settings: 'Settings',
};

export const PAGE_KEYS = Object.keys(PAGE_LABELS) as PageKey[];

export function isPageKey(value: string): value is PageKey {
  return (PAGE_KEYS as string[]).includes(value);
}

/** Pages each role may open. The backend enforces the same boundaries. */
export const ROLE_PAGES: Record<UserRole, PageKey[]> = {
  admin: [
    'dashboard', 'enquiries', 'students', 'courses', 'attendance', 'fees',
    'products', 'orders', 'inventory', 'reports', 'assistant', 'users', 'settings',
  ],
  counsellor: ['dashboard', 'enquiries', 'students', 'courses', 'attendance', 'fees', 'reports', 'assistant', 'settings'],
  accounts: ['dashboard', 'students', 'fees', 'products', 'orders', 'inventory', 'reports', 'assistant', 'settings'],
  client: ['storefront', 'orders', 'settings'],
};

export function navGroupsForRole(role: UserRole): NavGroup[] {
  if (role === 'client') return CLIENT_NAV_GROUPS;
  const allowed = new Set(ROLE_PAGES[role]);
  return NAV_GROUPS
    .map((group) => ({ ...group, items: group.items.filter((item) => allowed.has(item.key)) }))
    .filter((group) => group.items.length > 0);
}

export function pageLabelForRole(page: PageKey, role: UserRole): string {
  if (role === 'client') {
    if (page === 'orders') return 'My Orders';
    if (page === 'settings') return 'My Account';
  }
  return PAGE_LABELS[page];
}

export function pagesForRole(role: UserRole): PageKey[] {
  return ROLE_PAGES[role];
}

export function defaultPageForRole(role: UserRole): PageKey {
  return role === 'client' ? 'storefront' : 'dashboard';
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  counsellor: 'Counsellor',
  accounts: 'Accounts',
  client: 'Client',
};
