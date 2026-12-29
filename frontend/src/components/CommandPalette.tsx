import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  CreditCard,
  GraduationCap,
  Inbox,
  Package,
  PackagePlus,
  Search,
  ShoppingBag,
  UserPlus,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCrm } from '../context/CrmContext';
import { navGroupsForRole } from '../navigation';
import type { PageKey } from '../types';
import type { QuickModalType } from './modals';
import { cx } from '../lib/utils';

interface CommandItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  icon: ReactNode;
  keywords: string;
  run: () => void;
}

const quickActions: Array<{ kind: QuickModalType['kind']; title: string; subtitle: string; icon: LucideIcon; keywords: string }> = [
  { kind: 'student', title: 'New admission', subtitle: 'Create a student record and assign a batch', icon: UserPlus, keywords: 'student admission add create enrol' },
  { kind: 'enquiry', title: 'Add enquiry', subtitle: 'Log a new lead in the admission pipeline', icon: Inbox, keywords: 'enquiry lead pipeline add' },
  { kind: 'payment', title: 'Record fee payment', subtitle: 'Issue a receipt against an open balance', icon: Wallet, keywords: 'fee payment receipt collect money' },
  { kind: 'product', title: 'Add product', subtitle: 'Publish a course, book or kit to the catalogue', icon: PackagePlus, keywords: 'product catalogue store add publish' },
  { kind: 'order', title: 'Create order', subtitle: 'Record a phone or walk-in storefront sale', icon: CreditCard, keywords: 'order sale create store checkout' },
];

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onQuickAction,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (page: PageKey) => void;
  onQuickAction: (kind: QuickModalType['kind']) => void;
}) {
  const { user } = useAuth();
  const { students, courses, batches, enquiries, products, orders } = useCrm();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(0);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  const items = useMemo<CommandItem[]>(() => {
    const go = (page: PageKey) => () => {
      onNavigate(page);
      onClose();
    };
    const action = (kind: QuickModalType['kind']) => () => {
      onQuickAction(kind);
      onClose();
    };
    const courseName = (id: string) => courses.find((course) => course.id === id)?.name ?? 'Course';
    const batchName = (id: string) => batches.find((batch) => batch.id === id)?.name ?? 'Batch';
    const q = query.trim().toLowerCase();
    const matches = (value: string) => !q || value.toLowerCase().includes(q);

    const actions: CommandItem[] = quickActions
      .filter((item) => matches(`${item.title} ${item.subtitle} ${item.keywords}`))
      .map((item) => {
        const Icon = item.icon;
        return {
          id: `action-${item.kind}`,
          group: 'Quick actions',
          title: item.title,
          subtitle: item.subtitle,
          icon: <Icon size={16} />,
          keywords: item.keywords,
          run: action(item.kind),
        };
      });

    const pages: CommandItem[] = navGroupsForRole(user?.role ?? 'client').flatMap((group) => group.items)
      .filter((item) => matches(`${item.label} page navigate go to ${item.key}`))
      .map((item) => {
        const Icon = item.icon;
        return {
          id: `page-${item.key}`,
          group: 'Go to',
          title: item.label,
          subtitle: 'Open workspace page',
          icon: <Icon size={16} />,
          keywords: item.label,
          run: go(item.key),
        };
      });

    if (!q) return [...actions, ...pages];

    const studentResults: CommandItem[] = students
      .filter((student) => matches(`${student.name} ${student.phone} ${student.email} ${courseName(student.courseId)}`))
      .slice(0, 5)
      .map((student) => ({
        id: `student-${student.id}`,
        group: 'Students',
        title: student.name,
        subtitle: `${courseName(student.courseId)} · ${batchName(student.batchId)}`,
        icon: <GraduationCap size={16} />,
        keywords: student.name,
        run: go('students'),
      }));

    const courseResults: CommandItem[] = courses
      .filter((course) => matches(`${course.name} ${course.code} ${course.trainer}`))
      .slice(0, 4)
      .map((course) => ({
        id: `course-${course.id}`,
        group: 'Courses',
        title: course.name,
        subtitle: `${course.code} · ${course.trainer}`,
        icon: <BookOpen size={16} />,
        keywords: course.name,
        run: go('courses'),
      }));

    const productResults: CommandItem[] = products
      .filter((product) => matches(`${product.name} ${product.sku} ${product.category}`))
      .slice(0, 4)
      .map((product) => ({
        id: `product-${product.id}`,
        group: 'Products',
        title: product.name,
        subtitle: `${product.category} · ${product.sku}`,
        icon: <Package size={16} />,
        keywords: product.name,
        run: go('products'),
      }));

    const orderResults: CommandItem[] = orders
      .filter((order) => matches(`${order.id} ${order.customer} ${order.item}`))
      .slice(0, 4)
      .map((order) => ({
        id: `order-${order.id}`,
        group: 'Orders',
        title: order.id,
        subtitle: `${order.customer} · ${order.item}`,
        icon: <ShoppingBag size={16} />,
        keywords: order.id,
        run: go('orders'),
      }));

    const enquiryResults: CommandItem[] = enquiries
      .filter((enquiry) => matches(`${enquiry.name} ${enquiry.phone} ${enquiry.source}`))
      .slice(0, 4)
      .map((enquiry) => ({
        id: `enquiry-${enquiry.id}`,
        group: 'Enquiries',
        title: enquiry.name,
        subtitle: `${enquiry.source} · ${enquiry.status}`,
        icon: <Inbox size={16} />,
        keywords: enquiry.name,
        run: go('enquiries'),
      }));

    return [...actions, ...pages, ...studentResults, ...courseResults, ...productResults, ...orderResults, ...enquiryResults];
  }, [query, students, courses, batches, enquiries, products, orders, onNavigate, onClose, onQuickAction]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  const groups = useMemo(() => {
    const order: string[] = [];
    const map = new Map<string, Array<{ item: CommandItem; index: number }>>();
    items.forEach((item, index) => {
      if (!map.has(item.group)) {
        order.push(item.group);
        map.set(item.group, []);
      }
      map.get(item.group)?.push({ item, index });
    });
    return order.map((group) => ({ group, entries: map.get(group) ?? [] }));
  }, [items]);

  useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector<HTMLElement>(`[data-command-index="${active}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((current) => (items.length ? (current + 1) % items.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => (items.length ? (current - 1 + items.length) % items.length : 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const item = items[active];
      if (item) item.run();
    }
  };

  if (!open) return null;

  return createPortal(
    <div
      className="command-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="command-panel" role="dialog" aria-modal="true" aria-label="Command palette">
        <div className="command-search">
          <Search size={18} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="Search students, orders, courses — or run a command…"
            aria-label="Search or run a command"
            autoComplete="off"
          />
          <kbd>ESC</kbd>
        </div>

        <div className="command-list" ref={listRef}>
          {items.length === 0 ? (
            <div className="command-empty">
              <span className="command-empty-icon">
                <Search size={20} />
              </span>
              <strong>No matches for “{query.trim()}”</strong>
              <span>Try a student name, order ID, course code or a command like “new admission”.</span>
            </div>
          ) : (
            groups.map(({ group, entries }) => (
              <div className="command-group" key={group}>
                <div className="command-group-label">{group}</div>
                {entries.map(({ item, index }) => (
                  <button
                    type="button"
                    key={item.id}
                    data-command-index={index}
                    className={cx('command-item', index === active && 'active')}
                    onMouseEnter={() => setActive(index)}
                    onClick={item.run}
                  >
                    <span className="command-item-icon">{item.icon}</span>
                    <span className="command-item-copy">
                      <strong>{item.title}</strong>
                      <span>{item.subtitle}</span>
                    </span>
                    <span className="command-item-enter">↵</span>
                  </button>
                ))}
              </div>
            ))
          )}
        </div>

        <div className="command-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> navigate
          </span>
          <span>
            <kbd>↵</kbd> select
          </span>
          <span>
            <kbd>esc</kbd> close
          </span>
          <span className="command-count">{items.length} result{items.length === 1 ? '' : 's'}</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
