import type { Accent, AttendanceMap, CrmState, Payment, Student } from '../types';

const pad = (value: number) => String(value).padStart(2, '0');

export const LOW_STOCK_THRESHOLD = 15;

export function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ');
}

export function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function localISO(date: Date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function daysAgoISO(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return localISO(date);
}

export function monthsBackISO(monthsBack: number, dayOfMonth: number) {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const day = monthsBack === 0 ? Math.min(dayOfMonth, Math.max(1, now.getDate())) : Math.min(dayOfMonth, lastDay);
  return localISO(new Date(first.getFullYear(), first.getMonth(), day));
}

export function parseISODate(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day);
  }
  return new Date(value);
}

export function toDateTimeLocal(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${localISO(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatDate(value: string, withYear = true) {
  const date = parseISODate(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  });
}

export function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatFollowUp(value: string | null) {
  if (!value) return 'Not scheduled';
  const date = parseISODate(value);
  if (Number.isNaN(date.getTime())) return 'Not scheduled';
  const today = localISO();
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const target = localISO(date);
  const dayLabel = target === today ? 'Today' : target === localISO(tomorrowDate) ? 'Tomorrow' : formatDate(target, false);
  if (!value.includes('T')) return dayLabel;
  return `${dayLabel}, ${date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
}

export function relativeTime(value: string) {
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  if (Number.isNaN(diff)) return '—';
  const future = diff < 0;
  const abs = Math.abs(diff);
  const minutes = Math.round(abs / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return future ? `in ${minutes}m` : `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return future ? `in ${hours}h` : `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return future ? `in ${days}d` : `${days}d ago`;
  return formatDate(value);
}

export function inr(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function compactInr(value: number) {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`;
  return `₹${Math.round(value)}`;
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function avatarTone(name: string): Accent {
  const tones: Accent[] = ['cyan', 'blue', 'mint', 'violet', 'amber', 'rose'];
  const sum = Array.from(name).reduce((total, char) => total + char.charCodeAt(0), 0);
  return tones[sum % tones.length];
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function monthMeta(count = 6) {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1);
    return {
      key: `${date.getFullYear()}-${pad(date.getMonth() + 1)}`,
      label: date.toLocaleDateString('en-IN', { month: 'short' }),
      year: date.getFullYear(),
    };
  });
}

export interface StudentFinance {
  paid: number;
  due: number;
  payments: Payment[];
}

export function studentFinance(studentId: string, payments: Payment[]): StudentFinance {
  const own = payments
    .filter((payment) => payment.studentId === studentId)
    .sort((a, b) => b.date.localeCompare(a.date));
  const paid = own.reduce((total, payment) => total + payment.amount, 0);
  return { paid, due: 0, payments: own };
}

export function buildFinance(students: Student[], payments: Payment[]) {
  const map = new Map<string, StudentFinance>();
  for (const student of students) {
    const own = payments
      .filter((payment) => payment.studentId === student.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const paid = own.reduce((total, payment) => total + payment.amount, 0);
    map.set(student.id, { paid, due: Math.max(student.totalFee - paid, 0), payments: own });
  }
  return map;
}

export function attendanceStats(studentId: string, batchId: string, attendance: AttendanceMap) {
  let present = 0;
  let late = 0;
  let absent = 0;
  for (const [key, records] of Object.entries(attendance)) {
    if (!key.endsWith(`|${batchId}`)) continue;
    const status = records[studentId];
    if (status === 'Present') present += 1;
    else if (status === 'Late') late += 1;
    else if (status === 'Absent') absent += 1;
  }
  const total = present + late + absent;
  return {
    present,
    late,
    absent,
    total,
    rate: total ? Math.round(((present + late) / total) * 100) : 0,
  };
}

export function attendanceForDate(attendance: AttendanceMap, date: string, batchId: string) {
  return attendance[`${date}|${batchId}`] ?? {};
}

export function addDaysToDateTime(dateTime: string, days: number) {
  const date = new Date(dateTime);
  if (Number.isNaN(date.getTime())) return '';
  date.setDate(date.getDate() + days);
  return toDateTimeLocal(date.toISOString());
}

export function nextFollowUpInput(days = 1) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localISO(date);
}

export function sumsByMonth(dates: Array<{ date: string; amount: number }>, months: Array<{ key: string }>) {
  return months.map((month) => dates.filter((entry) => entry.date.startsWith(month.key)).reduce((total, entry) => total + entry.amount, 0));
}

export function greetingForNow() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function todayLongLabel() {
  return new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function totalOutstanding(state: CrmState) {
  const finance = buildFinance(state.students, state.payments);
  return state.students.reduce((total, student) => total + (finance.get(student.id)?.due ?? 0), 0);
}

export function csvEscape(value: string | number) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function downloadCSV(filename: string, rows: Array<Array<string | number>>) {
  const csv = rows.map((row) => row.map(csvEscape).join(',')).join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
