import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  IndianRupee,
  PackagePlus,
  ReceiptIndianRupee,
  ShoppingBag,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { PageKey } from '../types';
import type { QuickModalType } from '../components/modals';
import {
  buildFinance,
  clamp,
  compactInr,
  formatFollowUp,
  inr,
  monthMeta,
  relativeTime,
  todayLongLabel,
} from '../lib/utils';
import { ActivityGlyph, Avatar, Badge, Donut, MetricCard, PageHeader, ProgressBar } from '../components/ui';

interface MonthPoint {
  key: string;
  label: string;
  year: number;
  collections: number;
  admissions: number;
}

function ActivityChart({ data }: { data: MonthPoint[] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const width = 640;
  const height = 242;
  const left = 54;
  const right = 18;
  const top = 26;
  const bottom = 38;
  const base = height - bottom;
  const plotWidth = width - left - right;
  const step = plotWidth / data.length;
  const maxCollections = Math.max(...data.map((item) => item.collections), 1);
  const maxAdmissions = Math.max(...data.map((item) => item.admissions), 1);
  const barWidth = 28;
  const barRoom = base - top - 18;
  const lineRoom = base - top - 38;

  const centers = data.map((_, index) => left + step * (index + 0.5));
  const linePoints = data
    .map((item, index) => `${centers[index]},${base - (item.admissions / maxAdmissions) * lineRoom}`)
    .join(' ');
  const areaPath = `M ${centers[0]},${base} L ${linePoints.split(' ').join(' L ')} L ${centers[centers.length - 1]},${base} Z`;
  const ticks = [1, 0.5, 0];

  return (
    <svg className="activity-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Monthly fee collections and admissions for the last six months">
      {ticks.map((fraction) => {
        const y = base - fraction * barRoom;
        return (
          <g key={fraction}>
            <line x1={left} x2={width - right} y1={y} y2={y} stroke="#e4e7ec" />
            <text x={left - 10} y={y + 4} textAnchor="end" className="chart-axis-label">
              {compactInr(maxCollections * fraction)}
            </text>
          </g>
        );
      })}

      <path d={areaPath} fill="#0b7a55" opacity="0.06" />
      <polyline points={linePoints} fill="none" stroke="#0b7a55" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

      {data.map((item, index) => {
        const center = centers[index];
        const barHeight = Math.max((item.collections / maxCollections) * barRoom, 3);
        const lineY = base - (item.admissions / maxAdmissions) * lineRoom;
        const active = hovered === null || hovered === index;
        return (
          <g key={item.key} onMouseEnter={() => setHovered(index)} onMouseLeave={() => setHovered(null)}>
            <rect x={center - step / 2} y={top} width={step} height={base - top + 24} fill="transparent" />
            <rect
              x={center - barWidth / 2}
              y={base - barHeight}
              width={barWidth}
              height={barHeight}
              rx="3"
              fill="#1d4488"
              opacity={hovered === null || hovered === index ? 1 : 0.35}
            />
            <circle cx={center} cy={lineY} r={hovered === index ? 5 : 4} fill="#ffffff" stroke="#0b7a55" strokeWidth="2" opacity={active ? 1 : 0.45} />
            <text x={center} y={height - 12} textAnchor="middle" className="chart-month-label" opacity={active ? 1 : 0.45}>
              {item.label}
            </text>
          </g>
        );
      })}

      {hovered !== null && (
        <g transform={`translate(${clamp(centers[hovered] - 76, left, width - right - 156)}, 4)`} pointerEvents="none">
          <rect width="156" height="64" rx="8" fill="#ffffff" stroke="#d0d5dd" />
          <text x="12" y="19" className="chart-tooltip-label">
            {data[hovered].label} {data[hovered].year}
          </text>
          <text x="12" y="36" className="chart-tooltip-value">
            {inr(data[hovered].collections)} collected
          </text>
          <text x="12" y="52" className="chart-tooltip-sub">
            {data[hovered].admissions} admission{data[hovered].admissions === 1 ? '' : 's'}
          </text>
        </g>
      )}
    </svg>
  );
}

const stageTone: Record<string, 'info' | 'violet' | 'warning'> = {
  New: 'info',
  Contacted: 'violet',
  'Follow-up': 'warning',
};

export function Dashboard({
  onNavigate,
  onQuickAction,
}: {
  onNavigate: (page: PageKey) => void;
  onQuickAction: (kind: QuickModalType['kind']) => void;
}) {
  const { students, courses, enquiries, payments, products, orders, activities, settings } = useCrm();

  const analytics = useMemo(() => {
    const finance = buildFinance(students, payments);
    const activeStudents = students.filter((student) => student.status === 'Active').length;
    const currentMonth = new Date().toISOString().slice(0, 7);
    const monthAdmissions = students.filter((student) => student.admissionDate.startsWith(currentMonth)).length;
    const collections = payments.reduce((total, payment) => total + payment.amount, 0);
    const monthCollections = payments
      .filter((payment) => payment.date.startsWith(currentMonth))
      .reduce((total, payment) => total + payment.amount, 0);
    const totalBilled = students.reduce((total, student) => total + student.totalFee, 0);
    const outstanding = students.reduce((total, student) => total + (finance.get(student.id)?.due ?? 0), 0);
    const dueCount = students.filter((student) => (finance.get(student.id)?.due ?? 0) > 0).length;
    const validOrders = orders.filter((order) => order.status !== 'Cancelled');
    const storeRevenue = validOrders.reduce((total, order) => total + order.amount, 0);
    const averageOrder = validOrders.length ? storeRevenue / validOrders.length : 0;
    const lowStock = products.filter((product) => product.stock <= 15);

    const months = monthMeta(6);
    const chartData: MonthPoint[] = months.map((month) => ({
      ...month,
      collections: payments.filter((payment) => payment.date.startsWith(month.key)).reduce((total, payment) => total + payment.amount, 0),
      admissions: students.filter((student) => student.admissionDate.startsWith(month.key)).length,
    }));

    const followUps = enquiries
      .filter((enquiry) => enquiry.followUpAt && !['Converted', 'Lost'].includes(enquiry.status))
      .sort((a, b) => (a.followUpAt ?? '').localeCompare(b.followUpAt ?? ''))
      .slice(0, 5);

    const courseLoad = courses
      .map((course) => ({
        course,
        enrolled: students.filter((student) => student.courseId === course.id && student.status !== 'Completed').length,
      }))
      .sort((a, b) => b.enrolled - a.enrolled)
      .slice(0, 4);

    const latestActivity = [...activities].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);

    return {
      finance,
      activeStudents,
      monthAdmissions,
      collections,
      monthCollections,
      totalBilled,
      outstanding,
      dueCount,
      storeRevenue,
      averageOrder,
      orderCount: validOrders.length,
      lowStock,
      chartData,
      followUps,
      courseLoad,
      latestActivity,
    };
  }, [students, courses, enquiries, payments, products, orders, activities]);

  const feeHealth = analytics.totalBilled ? Math.round((analytics.collections / analytics.totalBilled) * 100) : 0;

  return (
    <div className="page dashboard-page">
      <PageHeader
        eyebrow={todayLongLabel()}
        title="Dashboard"
        subtitle={`${settings.instituteName} · admissions, fee collections and storefront activity at a glance.`}
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => onQuickAction('product')}>
              <PackagePlus size={16} /> Add product
            </button>
            <button type="button" className="btn btn-primary" onClick={() => onQuickAction('student')}>
              <UserPlus size={16} /> New admission
            </button>
          </>
        }
      />

      <section className="stat-grid" aria-label="Key numbers">
        <MetricCard
          label="Total students"
          value={students.length}
          icon={<Users size={19} />}
          hint={`${analytics.activeStudents} active learners`}
          accent="cyan"
        />
        <MetricCard
          label="Admissions this month"
          value={analytics.monthAdmissions}
          icon={<UserPlus size={19} />}
          hint="New students enrolled"
          accent="violet"
        />
        <MetricCard
          label="Fee collections"
          value={analytics.collections}
          icon={<IndianRupee size={19} />}
          hint={`${inr(analytics.monthCollections)} this month`}
          accent="mint"
          format={(value) => inr(value)}
        />
        <MetricCard
          label="Store revenue"
          value={analytics.storeRevenue}
          icon={<ShoppingBag size={19} />}
          hint={`${analytics.orderCount} orders · avg ${inr(analytics.averageOrder)}`}
          accent="amber"
          format={(value) => inr(value)}
        />
      </section>

      <div className="dash-grid">
        <section className="card span-8 chart-card">
          <div className="card-head">
            <div>
              <span className="card-kicker">Last 6 months</span>
              <h2>Admissions & collections</h2>
            </div>
            <div className="chart-legend" aria-hidden="true">
              <span>
                <i className="legend-bar" /> Collections
              </span>
              <span>
                <i className="legend-line" /> Admissions
              </span>
            </div>
          </div>
          <ActivityChart data={analytics.chartData} />
        </section>

        <section className="card span-4 fee-card">
          <div className="card-head">
            <div>
              <span className="card-kicker">Fee health</span>
              <h2>Collection pace</h2>
            </div>
            <Badge tone={feeHealth >= 75 ? 'success' : 'warning'} dot>
              {feeHealth >= 75 ? 'On track' : 'Needs a nudge'}
            </Badge>
          </div>
          <div className="fee-ring-wrap">
            <Donut value={feeHealth} size={154} stroke={12} sublabel="fee collected" />
            <div className="fee-ring-copy">
              <div>
                <span>Collected</span>
                <strong>{inr(analytics.collections)}</strong>
              </div>
              <div>
                <span>Outstanding</span>
                <strong className="text-warm">{inr(analytics.outstanding)}</strong>
              </div>
            </div>
          </div>
          <div className="fee-card-foot">
            <span>{analytics.dueCount} students have an open balance.</span>
            <button type="button" className="link-btn" onClick={() => onNavigate('fees')}>
              View ledger <ArrowUpRight size={14} />
            </button>
          </div>
        </section>

        <section className="card span-4 quick-card">
          <div className="card-head">
            <div>
              <span className="card-kicker">Shortcuts</span>
              <h2>Quick actions</h2>
            </div>
          </div>
          <div className="quick-grid">
            <button type="button" className="quick-tile tone-cyan" onClick={() => onQuickAction('enquiry')}>
              <span className="quick-icon">
                <CalendarClock size={18} />
              </span>
              <span>
                <strong>Add enquiry</strong>
                <small>Log a new lead</small>
              </span>
              <ArrowUpRight size={15} className="quick-arrow" />
            </button>
            <button type="button" className="quick-tile tone-violet" onClick={() => onQuickAction('student')}>
              <span className="quick-icon">
                <UserPlus size={18} />
              </span>
              <span>
                <strong>Add student</strong>
                <small>Confirm admission</small>
              </span>
              <ArrowUpRight size={15} className="quick-arrow" />
            </button>
            <button type="button" className="quick-tile tone-mint" onClick={() => onQuickAction('payment')}>
              <span className="quick-icon">
                <ReceiptIndianRupee size={18} />
              </span>
              <span>
                <strong>Record payment</strong>
                <small>Issue a receipt</small>
              </span>
              <ArrowUpRight size={15} className="quick-arrow" />
            </button>
            <button type="button" className="quick-tile tone-amber" onClick={() => onQuickAction('product')}>
              <span className="quick-icon">
                <PackagePlus size={18} />
              </span>
              <span>
                <strong>Add product</strong>
                <small>Grow the store</small>
              </span>
              <ArrowUpRight size={15} className="quick-arrow" />
            </button>
          </div>
          {analytics.lowStock.length > 0 && (
            <button type="button" className="stock-note" onClick={() => onNavigate('inventory')}>
              <span className="stock-note-dot" />
              {analytics.lowStock.length} product{analytics.lowStock.length === 1 ? '' : 's'} low on stock
              <ArrowRight size={14} />
            </button>
          )}
        </section>

        <section className="card card-flush span-8 followup-card">
          <div className="card-head">
            <div>
              <span className="card-kicker">Admission desk</span>
              <h2>Upcoming follow-ups</h2>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate('enquiries')}>
              Open pipeline <ArrowUpRight size={14} />
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table followup-table">
              <thead>
                <tr>
                  <th>Learner</th>
                  <th>Interest</th>
                  <th>Follow-up</th>
                  <th>Stage</th>
                </tr>
              </thead>
              <tbody>
                {analytics.followUps.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="table-empty-cell">
                      No follow-ups on the calendar. A clear desk is a good thing.
                    </td>
                  </tr>
                ) : (
                  analytics.followUps.map((enquiry) => {
                    const course = courses.find((item) => item.id === enquiry.courseId);
                    return (
                      <tr key={enquiry.id}>
                        <td>
                          <div className="person-cell">
                            <Avatar name={enquiry.name} size="sm" />
                            <div>
                              <strong>{enquiry.name}</strong>
                              <span>{enquiry.source}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="cell-main">{course?.name ?? 'General enquiry'}</span>
                        </td>
                        <td>
                          <span className="cell-main">{formatFollowUp(enquiry.followUpAt)}</span>
                        </td>
                        <td>
                          <Badge tone={stageTone[enquiry.status] ?? 'info'}>{enquiry.status}</Badge>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card span-7 courses-card">
          <div className="card-head">
            <div>
              <span className="card-kicker">Academy</span>
              <h2>Courses filling up</h2>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate('courses')}>
              All courses <ArrowUpRight size={14} />
            </button>
          </div>
          <div className="course-list">
            {analytics.courseLoad.map(({ course, enrolled }) => {
              const fill = Math.round((enrolled / Math.max(course.seats, 1)) * 100);
              return (
                <button type="button" className="course-row" key={course.id} onClick={() => onNavigate('courses')}>
                  <span className={`course-glyph tone-${course.accent}`}>
                    <BookOpen size={17} />
                  </span>
                  <span className="course-row-copy">
                    <strong>{course.name}</strong>
                    <span>
                      {course.code} · {enrolled} enrolled of {course.seats}
                    </span>
                  </span>
                  <span className="course-fill">
                    <strong>{fill}%</strong>
                    <ProgressBar value={fill} tone={course.accent} />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="card span-5 activity-card">
          <div className="card-head">
            <div>
              <span className="card-kicker">Live feed</span>
              <h2>Recent activity</h2>
            </div>
          </div>
          <div className="activity-list">
            {analytics.latestActivity.map((activity) => (
              <div className="activity-item" key={activity.id}>
                <ActivityGlyph type={activity.type} />
                <div className="activity-copy">
                  <strong>{activity.title}</strong>
                  <span>{activity.meta}</span>
                </div>
                <time dateTime={activity.at}>{relativeTime(activity.at)}</time>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
