import { useMemo, useState } from 'react';
import { ArrowUpRight, Download, TriangleAlert, Users, Wallet } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { PageKey } from '../types';
import { Badge, Donut, PageHeader, ProgressBar, SegmentedTabs } from '../components/ui';
import { buildFinance, compactInr, downloadCSV, inr, monthMeta } from '../lib/utils';

export function Reports({ onNavigate }: { onNavigate: (page: PageKey) => void }) {
  const { students, courses, enquiries, payments, products, orders, notify } = useCrm();
  const [range, setRange] = useState<'3m' | '6m'>('6m');

  const data = useMemo(() => {
    const monthCount = range === '3m' ? 3 : 6;
    const months = monthMeta(monthCount);
    const validOrders = orders.filter((order) => order.status !== 'Cancelled');
    const trend = months.map((month) => ({
      ...month,
      fees: payments.filter((payment) => payment.date.startsWith(month.key)).reduce((total, payment) => total + payment.amount, 0),
      store: validOrders.filter((order) => order.date.startsWith(month.key)).reduce((total, order) => total + order.amount, 0),
      admissions: students.filter((student) => student.admissionDate.startsWith(month.key)).length,
    }));
    const feesRange = trend.reduce((total, item) => total + item.fees, 0);
    const storeRange = trend.reduce((total, item) => total + item.store, 0);
    const totalRange = feesRange + storeRange;
    const admissionsRange = trend.reduce((total, item) => total + item.admissions, 0);

    const stageOrder: Array<{ label: string; tone: 'cyan' | 'violet' | 'amber' | 'mint' | 'rose' }> = [
      { label: 'New', tone: 'cyan' },
      { label: 'Contacted', tone: 'violet' },
      { label: 'Follow-up', tone: 'amber' },
      { label: 'Converted', tone: 'mint' },
      { label: 'Lost', tone: 'rose' },
    ];
    const stageCounts = stageOrder.map((stage) => ({
      ...stage,
      count: enquiries.filter((enquiry) => enquiry.status === stage.label).length,
    }));
    const convertedCount = stageCounts.find((stage) => stage.label === 'Converted')?.count ?? 0;

    const courseStats = courses
      .map((course) => ({
        course,
        enrolled: students.filter((student) => student.courseId === course.id && student.status !== 'Completed').length,
      }))
      .sort((a, b) => b.enrolled - a.enrolled);

    const modeTotals = new Map<string, { count: number; amount: number }>();
    payments.forEach((payment) => {
      const current = modeTotals.get(payment.mode) ?? { count: 0, amount: 0 };
      modeTotals.set(payment.mode, { count: current.count + 1, amount: current.amount + payment.amount });
    });
    const modes = Array.from(modeTotals.entries())
      .map(([mode, value]) => ({ mode, ...value }))
      .sort((a, b) => b.amount - a.amount);

    const productStats = products
      .map((product) => {
        const matching = validOrders.filter((order) => order.productId === product.id);
        return {
          product,
          units: matching.reduce((total, order) => total + order.qty, 0),
          revenue: matching.reduce((total, order) => total + order.amount, 0),
        };
      })
      .filter((item) => item.units > 0)
      .sort((a, b) => b.revenue - a.revenue);

    const finance = buildFinance(students, payments);
    const outstanding = students.reduce((total, student) => total + (finance.get(student.id)?.due ?? 0), 0);
    const dueCount = students.filter((student) => (finance.get(student.id)?.due ?? 0) > 0).length;
    const lowStock = products.filter((product) => product.stock <= 15);
    const activeEnquiries = enquiries.filter((enquiry) => !['Converted', 'Lost'].includes(enquiry.status)).length;

    return {
      trend,
      feesRange,
      storeRange,
      totalRange,
      admissionsRange,
      stageCounts,
      conversion: enquiries.length ? Math.round((convertedCount / enquiries.length) * 100) : 0,
      courseStats,
      modes,
      productStats,
      outstanding,
      dueCount,
      lowStock,
      activeEnquiries,
      activeStudents: students.filter((student) => student.status === 'Active').length,
    };
  }, [range, students, courses, enquiries, payments, products, orders]);

  const maxTrend = Math.max(...data.trend.flatMap((item) => [item.fees, item.store]), 1);
  const maxStage = Math.max(...data.stageCounts.map((stage) => stage.count), 1);
  const maxCourse = Math.max(...data.courseStats.map((item) => item.enrolled), 1);
  const maxMode = Math.max(...data.modes.map((item) => item.amount), 1);
  const feeShare = data.totalRange ? Math.round((data.feesRange / data.totalRange) * 100) : 0;

  const exportReport = () => {
    const rows: Array<Array<string | number>> = [
      ['Month', 'Fee collections', 'Store revenue', 'Total revenue', 'Admissions'],
      ...data.trend.map((item) => [item.label, item.fees, item.store, item.fees + item.store, item.admissions]),
      [],
      ['Metric', 'Value'],
      ['Total revenue in period', data.totalRange],
      ['Fee collections in period', data.feesRange],
      ['Store revenue in period', data.storeRange],
      ['Admissions in period', data.admissionsRange],
      ['Total outstanding fees', data.outstanding],
      ['Enquiry conversion rate %', data.conversion],
    ];
    downloadCSV(`stech-report-${range}.csv`, rows);
    notify(`Report exported for the last ${range === '3m' ? '3' : '6'} months.`);
  };

  const bestSeller = data.productStats[0];

  return (
    <div className="page">
      <PageHeader
        eyebrow="Performance review"
        title="Reports"
        subtitle="Admissions, fee collections and storefront performance by month."
        actions={
          <>
            <SegmentedTabs
              ariaLabel="Report period"
              value={range}
              onChange={setRange}
              options={[
                { value: '3m', label: '3M' },
                { value: '6m', label: '6M' },
              ]}
            />
            <button type="button" className="btn btn-primary" onClick={exportReport}>
              <Download size={16} /> Export report
            </button>
          </>
        }
      />

      <div className="report-grid">
        <section className="card span-8">
          <div className="card-head">
            <div>
              <span className="card-kicker">Revenue trend · last {range === '3m' ? '3' : '6'} months</span>
              <h2>Fee collections vs store sales</h2>
            </div>
            <div className="chart-legend" aria-hidden="true">
              <span>
                <i className="legend-bar cyan" /> Fees
              </span>
              <span>
                <i className="legend-bar amber" /> Store
              </span>
            </div>
          </div>
          <div className="trend-totals">
            <div>
              <span>Total revenue</span>
              <strong>{inr(data.totalRange)}</strong>
            </div>
            <div>
              <span>Admissions</span>
              <strong>{data.admissionsRange}</strong>
            </div>
            <div>
              <span>Avg. monthly revenue</span>
              <strong>{compactInr(data.totalRange / data.trend.length)}</strong>
            </div>
          </div>
          <div className="trend-chart" role="img" aria-label={`Monthly fee collections and store revenue for the last ${range === '3m' ? '3' : '6'} months`}>
            {data.trend.map((item, index) => (
              <div className="trend-col" key={item.key} title={`${item.label}: ${inr(item.fees)} fees, ${inr(item.store)} store, ${item.admissions} admissions`}>
                <div className="trend-bars">
                  <span
                    className="trend-bar trend-fees"
                    style={{ height: `${Math.max((item.fees / maxTrend) * 100, item.fees > 0 ? 4 : 2)}%`, animationDelay: `${index * 70}ms` }}
                  />
                  <span
                    className="trend-bar trend-store"
                    style={{ height: `${Math.max((item.store / maxTrend) * 100, item.store > 0 ? 4 : 2)}%`, animationDelay: `${index * 70 + 40}ms` }}
                  />
                </div>
                <span className="trend-month">{item.label}</span>
              </div>
            ))}
          </div>
          <div className="trend-foot">
            <span>Store sales shown net of cancelled orders.</span>
            <span>Hover a month for the full breakdown.</span>
          </div>
        </section>

        <section className="card span-4">
          <div className="card-head">
            <div>
              <span className="card-kicker">Revenue mix</span>
              <h2>Revenue split</h2>
            </div>
          </div>
          <div className="mix-wrap">
            <Donut value={feeShare} size={146} stroke={11} label={`${feeShare}%`} sublabel="from fees" />
            <div className="mix-rows">
              <div className="breakdown-row">
                <span className="breakdown-label">
                  <i className="legend-dot cyan" /> Fee collections
                </span>
                <strong>{inr(data.feesRange)}</strong>
                <span className="breakdown-share">{feeShare}%</span>
              </div>
              <div className="breakdown-row">
                <span className="breakdown-label">
                  <i className="legend-dot amber" /> Store revenue
                </span>
                <strong>{inr(data.storeRange)}</strong>
                <span className="breakdown-share">{100 - feeShare}%</span>
              </div>
              <div className="breakdown-row breakdown-total">
                <span>Total in period</span>
                <strong>{inr(data.totalRange)}</strong>
                <span className="breakdown-share">100%</span>
              </div>
            </div>
          </div>
          <div className="mix-foot">
            <span>{data.trend.length}-month window · {data.activeStudents} active learners</span>
          </div>
        </section>

        <section className="card span-4">
          <div className="card-head">
            <div>
              <span className="card-kicker">Admission pipeline</span>
              <h2>Enquiry stages</h2>
            </div>
            <Badge tone={data.conversion >= 25 ? 'success' : 'warning'} dot>
              {data.conversion}% converted
            </Badge>
          </div>
          <div className="funnel-list">
            {data.stageCounts.map((stage) => (
              <div className="funnel-row" key={stage.label}>
                <div className="funnel-top">
                  <span>
                    <i className={`funnel-dot tone-${stage.tone}`} /> {stage.label}
                  </span>
                  <strong>{stage.count}</strong>
                </div>
                <ProgressBar value={(stage.count / maxStage) * 100} tone={stage.tone} />
              </div>
            ))}
          </div>
          <div className="report-note">
            {data.activeEnquiries} live enquir{data.activeEnquiries === 1 ? 'y' : 'ies'} still need a next step.
          </div>
        </section>

        <section className="card span-4">
          <div className="card-head">
            <div>
              <span className="card-kicker">Academy</span>
              <h2>Course enrolments</h2>
            </div>
            <Badge tone="info">{data.activeStudents} active</Badge>
          </div>
          <div className="funnel-list">
            {data.courseStats.map(({ course, enrolled }) => (
              <div className="funnel-row" key={course.id}>
                <div className="funnel-top">
                  <span className="report-course-name">{course.name}</span>
                  <strong>{enrolled}</strong>
                </div>
                <ProgressBar value={(enrolled / maxCourse) * 100} tone={course.accent} />
              </div>
            ))}
          </div>
          <div className="report-note">Counts exclude students who have completed the course.</div>
        </section>

        <section className="card span-4">
          <div className="card-head">
            <div>
              <span className="card-kicker">Collections</span>
              <h2>Payment modes</h2>
            </div>
          </div>
          <div className="funnel-list">
            {data.modes.map((item) => (
              <div className="funnel-row" key={item.mode}>
                <div className="funnel-top">
                  <span>{item.mode} <small>· {item.count} receipt{item.count === 1 ? '' : 's'}</small></span>
                  <strong>{inr(item.amount)}</strong>
                </div>
                <ProgressBar value={(item.amount / maxMode) * 100} tone={item.mode === 'UPI' ? 'cyan' : item.mode === 'Cash' ? 'amber' : item.mode === 'Card' ? 'violet' : 'mint'} />
              </div>
            ))}
          </div>
          <div className="report-note">UPI remains the fastest way to close a fee follow-up.</div>
        </section>

        <section className="card card-flush span-7">
          <div className="card-head">
            <div>
              <span className="card-kicker">Catalogue</span>
              <h2>Top products</h2>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate('products')}>
              Storefront <ArrowUpRight size={14} />
            </button>
          </div>
          {data.productStats.length === 0 ? (
            <p className="muted-copy report-empty">No store orders yet. Your first sale will show up here.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table report-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th className="align-right">Units sold</th>
                    <th className="align-right">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.productStats.slice(0, 5).map(({ product, units, revenue }) => (
                    <tr key={product.id}>
                      <td>
                        <strong className="cell-main">{product.name}</strong>
                        <span className="cell-sub">{product.sku}</span>
                      </td>
                      <td>
                        <span className="cell-main">{product.category}</span>
                      </td>
                      <td className="align-right">
                        <strong>{units}</strong>
                      </td>
                      <td className="align-right">
                        <strong className="amount-cell">{inr(revenue)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card span-5">
          <div className="card-head">
            <div>
              <span className="card-kicker">Attention</span>
              <h2>Items to review</h2>
            </div>
          </div>
          <div className="signals-list">
            <button type="button" className="signal-row" onClick={() => onNavigate('fees')}>
              <span className="signal-icon tone-amber"><Wallet size={17} /></span>
              <span>
                <strong>{inr(data.outstanding)} still outstanding</strong>
                <small>{data.dueCount} students have an open fee balance.</small>
              </span>
              <ArrowUpRight size={15} />
            </button>
            <button type="button" className="signal-row" onClick={() => onNavigate('inventory')}>
              <span className="signal-icon tone-rose"><TriangleAlert size={17} /></span>
              <span>
                <strong>{data.lowStock.length} product{data.lowStock.length === 1 ? '' : 's'} low on stock</strong>
                <small>{data.lowStock.map((product) => product.name).slice(0, 2).join(', ') || 'Everything is comfortably stocked.'}</small>
              </span>
              <ArrowUpRight size={15} />
            </button>
            <button type="button" className="signal-row" onClick={() => onNavigate('enquiries')}>
              <span className="signal-icon tone-cyan"><Users size={17} /></span>
              <span>
                <strong>{data.activeEnquiries} active enquiries</strong>
                <small>Follow up while the interest is still warm.</small>
              </span>
              <ArrowUpRight size={15} />
            </button>
            {bestSeller && (
              <button type="button" className="signal-row" onClick={() => onNavigate('orders')}>
                <span className="signal-icon tone-mint"><ArrowUpRight size={17} /></span>
                <span>
                  <strong>{bestSeller.product.name} leads the store</strong>
                  <small>{bestSeller.units} units sold · {inr(bestSeller.revenue)} in revenue.</small>
                </span>
                <ArrowUpRight size={15} />
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
