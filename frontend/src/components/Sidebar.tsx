import { ArrowUpRight, LogOut, MapPin, Phone, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCrm } from '../context/CrmContext';
import { defaultPageForRole, navGroupsForRole } from '../navigation';
import type { PageKey } from '../types';
import { cx, localISO } from '../lib/utils';
import { BrandMark } from './ui';

export function Sidebar({
  page,
  onNavigate,
  open,
  onClose,
}: {
  page: PageKey;
  onNavigate: (page: PageKey) => void;
  open: boolean;
  onClose: () => void;
}) {
  const { user, signOut } = useAuth();
  const { enquiries, orders, products, settings } = useCrm();
  const role = user?.role ?? 'client';
  const hiddenTabs = settings.hiddenTabs ?? [];
  const roleGroups = navGroupsForRole(role);
  const visibleGroups = roleGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !hiddenTabs.includes(item.key)),
    }))
    .filter((group) => group.items.length > 0);

  const homePage = defaultPageForRole(role);
  const lowStockThreshold = settings.lowStockThreshold ?? 15;
  const liveEnquiries = enquiries.filter((item) => !['Converted', 'Lost'].includes(item.status)).length;
  const dueToday = enquiries.filter(
    (item) => item.followUpAt && localISO(new Date(item.followUpAt)) === localISO() && !['Converted', 'Lost'].includes(item.status),
  ).length;
  const processingOrders = orders.filter((item) => ['Processing', 'Shipped'].includes(item.status)).length;
  const lowStock = products.filter((item) => item.stock <= lowStockThreshold).length;

  const badgeFor = (key: PageKey) => {
    if (key === 'enquiries') return enquiries.filter((item) => item.status === 'New').length;
    if (key === 'orders' && role !== 'client') return processingOrders;
    if (key === 'inventory') return lowStock;
    return 0;
  };

  return (
    <>
      <div className={cx('sidebar-scrim', open && 'show')} onClick={onClose} aria-hidden="true" />
      <aside className={cx('sidebar', open && 'open')} aria-label="Primary navigation">
        <div className="brand-row">
          <button type="button" className="brand" onClick={() => onNavigate(homePage)} aria-label="Go to home">
            <BrandMark />
            <span className="brand-copy">
              <span className="brand-name">STech AI</span>
              <span className="brand-sub">{role === 'client' ? 'Student & client portal' : 'Coaching Centre CRM'}</span>
            </span>
          </button>
          <button type="button" className="icon-btn sidebar-close" onClick={onClose} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>

        <nav className="side-nav">
          {visibleGroups.length === 0 && (
            <div className="nav-empty">
              <strong>No tabs visible</strong>
              <span>Re-enable tabs from Settings.</span>
              <button
                type="button"
                onClick={() => {
                  onNavigate('settings');
                  onClose();
                }}
              >
                Open settings
              </button>
            </div>
          )}
          {visibleGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              <div className="nav-list">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const badge = badgeFor(item.key);
                  const active = page === item.key;
                  return (
                    <button
                      type="button"
                      key={item.key}
                      className={cx('nav-item', active && 'active')}
                      onClick={() => {
                        onNavigate(item.key);
                        onClose();
                      }}
                      aria-current={active ? 'page' : undefined}
                      data-label={item.label}
                      title={settings.sidebarCompact ? item.label : undefined}
                    >
                      <Icon size={18} strokeWidth={1.8} />
                      <span>{item.label}</span>
                      {badge > 0 && <span className={cx('nav-badge', item.key === 'inventory' && 'warm')}>{badge}</span>}
                      {active && <span className="nav-active-bar" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="side-bottom">
          {role !== 'client' && (role === 'admin' || role === 'counsellor') && (
            <button
              type="button"
              className="admission-card"
              onClick={() => {
                onNavigate('enquiries');
                onClose();
              }}
            >
              <span className="side-card-kicker">Admission desk</span>
              <span className="side-card-title">{liveEnquiries} live enquiries</span>
              <span className="side-card-meta">{dueToday ? `${dueToday} follow-up${dueToday > 1 ? 's' : ''} due today` : 'No follow-ups due today'}</span>
              <span className="side-card-link">
                Open pipeline <ArrowUpRight size={14} />
              </span>
            </button>
          )}

          <div className="campus-card">
            <strong>{settings.instituteName}</strong>
            <span>
              <MapPin size={13} /> {settings.address}
            </span>
            <span>
              <Phone size={13} /> {settings.phone}
            </span>
          </div>

          <button
            type="button"
            className="side-signout"
            onClick={() => {
              onClose();
              void signOut();
            }}
          >
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
