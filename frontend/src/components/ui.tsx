import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Check, Info, TriangleAlert, X } from 'lucide-react';
import type { Accent, ActivityType, ToastMessage } from '../types';
import { avatarTone, cx, initials } from '../lib/utils';

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div className="page-head-copy">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-sub">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  dot = false,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'violet';
  dot?: boolean;
}) {
  return (
    <span className={cx('badge', `badge-${tone}`)}>
      {dot && <span className="badge-dot" />}
      {children}
    </span>
  );
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const tone: Accent = avatarTone(name);
  return (
    <span className={cx('avatar', `avatar-${size}`, `tone-${tone}`)} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function MetricCard({
  label,
  value,
  icon,
  hint,
  accent = 'cyan',
  format,
  trend,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  hint: string;
  accent?: Accent;
  format?: (value: number) => string;
  trend?: string;
}) {
  return (
    <article className={cx('card metric-card', `tone-${accent}`)}>
      <div className="metric-top">
        <span className="metric-label">{label}</span>
        <span className="metric-icon">{icon}</span>
      </div>
      <div className="metric-value">{format ? format(value) : value.toLocaleString('en-IN')}</div>
      <div className="metric-bottom">
        <span className="metric-hint">{hint}</span>
        {trend && (
          <span className="metric-trend">
            <ArrowUpRight size={13} strokeWidth={2.4} />
            {trend}
          </span>
        )}
      </div>
    </article>
  );
}

export function ProgressBar({ value, tone = 'cyan' }: { value: number; tone?: Accent }) {
  return (
    <div className={cx('progress', `tone-${tone}`)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }} />
    </div>
  );
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          type="button"
          key={option.value}
          className={cx('segmented-btn', value === option.value && 'active')}
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
        >
          {option.label}
          {typeof option.count === 'number' && <span className="segmented-count">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">{icon}</span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  size = 'md',
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  footer?: ReactNode;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.setTimeout(() => dialogRef.current?.focus(), 20);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={cx('modal-panel', `modal-${size}`)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="modal-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cx('field', className)}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <img
      className="brand-mark"
      src="/stech-mark.png"
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      style={{ width: size, height: size }}
    />
  );
}

const activityIcons: Record<ActivityType, ReactNode> = {
  enquiry: <Info size={15} />,
  student: <Check size={15} />,
  payment: <ArrowUpRight size={15} />,
  order: <ArrowUpRight size={15} />,
  inventory: <TriangleAlert size={15} />,
  course: <Check size={15} />,
};

export function ActivityGlyph({ type, tone }: { type: ActivityType; tone?: string }) {
  const tones: Record<ActivityType, string> = {
    enquiry: 'cyan',
    student: 'violet',
    payment: 'mint',
    order: 'blue',
    inventory: 'amber',
    course: 'cyan',
  };
  return <span className={cx('activity-glyph', `tone-${tone ?? tones[type]}`)}>{activityIcons[type]}</span>;
}

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (!toasts.length) return null;
  return createPortal(
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={cx('toast', `toast-${toast.tone}`)}>
          <span className="toast-icon">
            {toast.tone === 'success' ? <Check size={14} /> : toast.tone === 'warning' ? <TriangleAlert size={14} /> : <Info size={14} />}
          </span>
          <span>{toast.message}</span>
          <button type="button" onClick={() => onDismiss(toast.id)} aria-label="Dismiss notification">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}

export function Donut({
  value,
  size = 152,
  stroke = 12,
  label,
  sublabel,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  sublabel?: string;
}) {
  const safe = Math.min(Math.max(value, 0), 100);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#eaecf0" strokeWidth={stroke} />
        <circle
          className="donut-progress"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--brand)"
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="donut-copy">
        <strong>{label ?? `${Math.round(safe)}%`}</strong>
        {sublabel && <span>{sublabel}</span>}
      </div>
    </div>
  );
}
