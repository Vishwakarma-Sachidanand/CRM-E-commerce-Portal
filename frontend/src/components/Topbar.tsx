import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Bell,
  CalendarDays,
  CheckCheck,
  ChevronDown,
  Inbox,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  TriangleAlert,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCrm } from '../context/CrmContext';
import { pageLabelForRole, ROLE_LABELS } from '../navigation';
import type { PageKey } from '../types';
import { buildFinance, cx, formatFollowUp, inr } from '../lib/utils';
import { Avatar } from './ui';

interface NotificationItem {
  id: string;
  title: string;
  meta: string;
  page: PageKey;
  tone: 'warm' | 'cyan' | 'mint';
  icon: ReactNode;
}

function useOutsideClose(ref: React.RefObject<HTMLElement>, onOutside: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const handler = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onOutside();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, onOutside, active]);
}

export function Topbar({
  page,
  onMenu,
  onNavigate,
  onOpenCommand,
}: {
  page: PageKey;
  onMenu: () => void;
  onNavigate: (page: PageKey) => void;
  onOpenCommand: () => void;
}) {
  const { user } = useAuth();
  const { students, courses, enquiries, payments, products, settings, updateSettings } = useCrm();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsSeen, setNotificationsSeen] = useState(false);
  const notificationWrapRef = useRef<HTMLDivElement>(null);

  useOutsideClose(notificationWrapRef, () => setNotificationsOpen(false), notificationsOpen);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotificationsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isStaff = (user?.role ?? 'client') !== 'client';
  const lowStockThreshold = settings.lowStockThreshold ?? 15;
  const displayName = user?.fullName || user?.email || settings.adminName;
  const roleLabel = ROLE_LABELS[user?.role ?? 'client'];

  const notifications = useMemo<NotificationItem[]>(() => {
    if (!isStaff) return [];
    const courseName = (id: string) => courses.find((course) => course.id === id)?.name ?? 'Course';
    const list: NotificationItem[] = [];

    products
      .filter((product) => product.stock <= lowStockThreshold)
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 2)
      .forEach((product) => {
        list.push({
          id: `stock-${product.id}`,
          title: `${product.name} is running low`,
          meta: `${product.stock} units left · reorder soon`,
          page: 'inventory',
          tone: 'warm',
          icon: <TriangleAlert size={16} />,
        });
      });

    enquiries
      .filter((enquiry) => enquiry.followUpAt && !['Converted', 'Lost'].includes(enquiry.status))
      .sort((a, b) => (a.followUpAt ?? '').localeCompare(b.followUpAt ?? ''))
      .slice(0, 2)
      .forEach((enquiry) => {
        list.push({
          id: `followup-${enquiry.id}`,
          title: `Follow up with ${enquiry.name}`,
          meta: `${courseName(enquiry.courseId)} · ${formatFollowUp(enquiry.followUpAt)}`,
          page: 'enquiries',
          tone: 'cyan',
          icon: <Inbox size={16} />,
        });
      });

    const finance = buildFinance(students, payments);
    const dueCount = students.filter((student) => (finance.get(student.id)?.due ?? 0) > 0).length;
    if (dueCount > 0) {
      const outstanding = students.reduce((total, student) => total + (finance.get(student.id)?.due ?? 0), 0);
      list.push({
        id: 'fees-due',
        title: 'Pending fees need attention',
        meta: `${inr(outstanding)} open across ${dueCount} students`,
        page: 'fees',
        tone: 'mint',
        icon: <Wallet size={16} />,
      });
    }
    return list.slice(0, 5);
  }, [products, enquiries, courses, students, payments, isStaff, lowStockThreshold]);

  const unread = notificationsSeen ? 0 : notifications.length;

  const jump = (next: PageKey) => {
    onNavigate(next);
    setNotificationsOpen(false);
  };

  const dateLabel = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="icon-btn menu-btn" onClick={onMenu} aria-label="Open navigation">
          <Menu size={20} />
        </button>
        <button
          type="button"
          className="icon-btn sidebar-toggle-btn"
          onClick={() => void updateSettings({ sidebarCompact: !settings.sidebarCompact })}
          aria-label={settings.sidebarCompact ? 'Expand sidebar' : 'Collapse sidebar'}
          title={settings.sidebarCompact ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {settings.sidebarCompact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
        <div className="topbar-crumb">
          <span>{user?.role === 'client' ? 'Client portal' : 'Workspace'}</span>
          <span className="crumb-sep">/</span>
          <strong>{pageLabelForRole(page, user?.role ?? 'client')}</strong>
        </div>
      </div>

      <div className="search-wrap">
        {isStaff ? (
          <button type="button" className="global-search command-trigger" onClick={onOpenCommand} aria-label="Open command palette and search">
            <Search size={17} />
            <span className="command-trigger-label">Search or jump to…</span>
            <kbd className="search-kbd">⌘K</kbd>
          </button>
        ) : (
          <span className="command-trigger-label topbar-portal-note">{settings.instituteName}</span>
        )}
      </div>

      <div className="topbar-right">
        <span className="date-chip">
          <CalendarDays size={15} />
          {dateLabel}
        </span>

        {isStaff && (
          <div className="topbar-popover-wrap" ref={notificationWrapRef}>
            <button
              type="button"
              className={cx('icon-btn topbar-bell', notificationsOpen && 'active')}
              onClick={() => setNotificationsOpen((value) => !value)}
              aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
              aria-expanded={notificationsOpen}
            >
              <Bell size={19} />
              {unread > 0 && <span className="bell-badge">{unread}</span>}
            </button>
            {notificationsOpen && (
              <div className="notification-panel">
                <div className="notification-head">
                  <div>
                    <strong>Notifications</strong>
                    <span>{notifications.length} alerts</span>
                  </div>
                  <button type="button" onClick={() => setNotificationsSeen(true)} disabled={notificationsSeen}>
                    <CheckCheck size={14} /> Mark read
                  </button>
                </div>
                <div className="notification-list">
                  {notifications.length === 0 && <p className="muted-copy">You are all caught up.</p>}
                  {notifications.map((item) => (
                    <button type="button" key={item.id} className="notification-item" onClick={() => jump(item.page)}>
                      <span className={cx('notification-icon', `tone-${item.tone}`)}>{item.icon}</span>
                      <span className="notification-copy">
                        <strong>{item.title}</strong>
                        <span>{item.meta}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <button type="button" className="profile-btn" onClick={() => jump('settings')} aria-label="Open account settings">
          <Avatar name={displayName} size="sm" />
          <span className="profile-copy">
            <strong>{displayName}</strong>
            <span>{roleLabel}</span>
          </span>
          <ChevronDown size={15} className="profile-chevron" />
        </button>
      </div>
    </header>
  );
}
