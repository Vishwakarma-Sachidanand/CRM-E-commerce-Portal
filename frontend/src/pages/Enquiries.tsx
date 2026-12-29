import { useMemo, useState } from 'react';
import { ArrowRight, Download, Inbox, Plus, Search, TrendingUp, UserPlus } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { EnquiryStatus } from '../types';
import { AddEnquiryModal } from '../components/modals';
import { Avatar, Badge, EmptyState, PageHeader } from '../components/ui';
import { cx, downloadCSV, formatDate, formatFollowUp, relativeTime } from '../lib/utils';

const stages: Array<{ value: EnquiryStatus; hint: string }> = [
  { value: 'New', hint: 'Yet to be called' },
  { value: 'Contacted', hint: 'First touch done' },
  { value: 'Follow-up', hint: 'Next step booked' },
  { value: 'Converted', hint: 'Joined STech' },
  { value: 'Lost', hint: 'Not this time' },
];

const stageTone: Record<EnquiryStatus, 'info' | 'violet' | 'warning' | 'success' | 'neutral'> = {
  New: 'info',
  Contacted: 'violet',
  'Follow-up': 'warning',
  Converted: 'success',
  Lost: 'neutral',
};

const barTones = ['blue', 'cyan', 'violet', 'mint', 'amber', 'rose'];

interface InsightRow {
  key: string;
  label: string;
  count: number;
  share: number;
}

function buildRows(buckets: Map<string, number>, total: number, labelFor: (key: string) => string): InsightRow[] {
  return Array.from(buckets.entries())
    .map(([key, count]) => ({
      key,
      label: labelFor(key),
      count,
      share: total ? Math.round((count / total) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function Enquiries({ onNavigate }: { onNavigate: (page: 'students') => void }) {
  const { enquiries, courses, updateEnquiryStatus, convertEnquiry, notify } = useCrm();
  const [modalOpen, setModalOpen] = useState(false);
  const [stageFilter, setStageFilter] = useState<EnquiryStatus | 'All'>('All');
  const [courseFilter, setCourseFilter] = useState('All');
  const [search, setSearch] = useState('');

  const courseName = (id: string) => courses.find((course) => course.id === id)?.name ?? 'General enquiry';

  const insights = useMemo(() => {
    const total = enquiries.length;
    const courseBuckets = new Map<string, number>();
    const topicBuckets = new Map<string, number>();
    const sourceBuckets = new Map<string, number>();

    enquiries.forEach((enquiry) => {
      const courseKey = enquiry.courseId || 'general';
      courseBuckets.set(courseKey, (courseBuckets.get(courseKey) ?? 0) + 1);

      const topic = enquiry.topic?.trim() || 'Course details';
      topicBuckets.set(topic, (topicBuckets.get(topic) ?? 0) + 1);

      sourceBuckets.set(enquiry.source, (sourceBuckets.get(enquiry.source) ?? 0) + 1);
    });

    const lookup = new Map(courses.map((course) => [course.id, course.name]));
    const byCourse = buildRows(courseBuckets, total, (key) => lookup.get(key) ?? 'General enquiry');
    const byTopic = buildRows(topicBuckets, total, (key) => key);
    const bySource = buildRows(sourceBuckets, total, (key) => key);

    const openCount = enquiries.filter((item) => !['Converted', 'Lost'].includes(item.status)).length;
    const converted = enquiries.filter((item) => item.status === 'Converted').length;

    return {
      total,
      openCount,
      conversionRate: total ? Math.round((converted / total) * 100) : 0,
      byCourse,
      byTopic,
      bySource,
      topCourse: byCourse[0],
      topTopic: byTopic[0],
      maxTopic: byTopic[0]?.count ?? 1,
      maxSource: bySource[0]?.count ?? 1,
    };
  }, [enquiries, courses]);

  const counts = useMemo(() => {
    const map = new Map<EnquiryStatus, number>();
    enquiries.forEach((enquiry) => map.set(enquiry.status, (map.get(enquiry.status) ?? 0) + 1));
    return map;
  }, [enquiries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries
      .filter((enquiry) => stageFilter === 'All' || enquiry.status === stageFilter)
      .filter((enquiry) => courseFilter === 'All' || enquiry.courseId === courseFilter)
      .filter((enquiry) => !q || enquiry.name.toLowerCase().includes(q) || enquiry.phone.includes(q) || courseName(enquiry.courseId).toLowerCase().includes(q) || enquiry.notes.toLowerCase().includes(q) || enquiry.topic.toLowerCase().includes(q))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enquiries, courses, stageFilter, courseFilter, search]);

  const serialById = useMemo(() => {
    const ordered = [...enquiries].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    return new Map(ordered.map((enquiry, index) => [enquiry.id, index + 1]));
  }, [enquiries]);

  const handleConvert = async (id: string, name: string) => {
    if (await convertEnquiry(id)) {
      notify(`${name} converted into a student.`);
    }
  };

  const exportCsv = () => {
    const rows: Array<Array<string | number>> = [
      ['S. No.', 'Name', 'Phone', 'Course', 'Topic', 'Source', 'Stage', 'Next follow-up', 'Notes', 'Created'],
      ...filtered.map((enquiry) => [
        serialById.get(enquiry.id) ?? '',
        enquiry.name,
        enquiry.phone,
        courseName(enquiry.courseId),
        enquiry.topic,
        enquiry.source,
        enquiry.status,
        enquiry.followUpAt ?? '',
        enquiry.notes,
        formatDate(enquiry.createdAt),
      ]),
    ];
    downloadCSV('stech-enquiries.csv', rows);
    notify('Enquiry pipeline exported as CSV.');
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Admissions"
        title="Enquiries"
        subtitle="Track every lead, see which course is in demand and what people are asking about."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={exportCsv}>
              <Download size={16} /> Export
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
              <Plus size={17} /> Add enquiry
            </button>
          </>
        }
      />

      <section className="enquiry-insights" aria-label="Enquiry insights">
        <div className="card insight-card">
          <div className="card-head">
            <div>
              <span className="card-kicker">Course demand</span>
              <h2>Enquiries by course</h2>
            </div>
            <Badge tone="info">{insights.total} total</Badge>
          </div>
          <p className="insight-note">
            {insights.topCourse
              ? <>Highest interest is in <strong>{insights.topCourse.label}</strong> ({insights.topCourse.count} of {insights.total} enquiries).</>
              : 'Add an enquiry to see which course is in demand.'}
          </p>
          {insights.byCourse.length === 0 ? (
            <p className="muted-copy">No enquiries recorded yet.</p>
          ) : (
            <ul className="insight-bars">
              {insights.byCourse.map((row, index) => (
                <li key={row.key}>
                  <div className="insight-bar-head">
                    <span className="insight-rank">{index + 1}</span>
                    <strong>{row.label}</strong>
                    <span className="insight-count">{row.count} {row.count === 1 ? 'enquiry' : 'enquiries'} · {row.share}%</span>
                  </div>
                  <div className="insight-track">
                    <span className={`insight-fill tilt-${barTones[index % barTones.length]}`} style={{ width: `${Math.max(4, row.share)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="insight-side">
          <div className="card insight-card">
            <div className="card-head">
              <div>
                <span className="card-kicker">What people ask about</span>
                <h2>Enquiry topics</h2>
              </div>
              {insights.topTopic && <Badge tone="violet"><TrendingUp size={13} /> {insights.topTopic.label}</Badge>}
            </div>
            {insights.byTopic.length === 0 ? (
              <p className="muted-copy">Topics appear here once enquiries are logged.</p>
            ) : (
              <ul className="topic-list">
                {insights.byTopic.map((row) => (
                  <li key={row.key}>
                    <span className="topic-label">{row.label}</span>
                    <span className="topic-bar" aria-hidden="true">
                      <i style={{ width: `${Math.max(6, Math.round((row.count / insights.maxTopic) * 100))}%` }} />
                    </span>
                    <span className="topic-count">{row.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card insight-card">
            <div className="card-head">
              <div>
                <span className="card-kicker">Channels</span>
                <h2>Where enquiries come from</h2>
              </div>
              <Badge tone="neutral">{insights.conversionRate}% converted</Badge>
            </div>
            <ul className="topic-list">
              {insights.bySource.map((row) => (
                <li key={row.key}>
                  <span className="topic-label">{row.label}</span>
                  <span className="topic-bar" aria-hidden="true">
                    <i className="source-fill" style={{ width: `${Math.max(6, Math.round((row.count / insights.maxSource) * 100))}%` }} />
                  </span>
                  <span className="topic-count">{row.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="pipeline-grid" aria-label="Enquiry stages">
        {stages.map((stage) => (
          <button
            type="button"
            key={stage.value}
            className={cx('card stage-card', `tone-${stageTone[stage.value]}`, stageFilter === stage.value && 'active')}
            onClick={() => setStageFilter((current) => (current === stage.value ? 'All' : stage.value))}
            aria-pressed={stageFilter === stage.value}
          >
            <span className="stage-card-label">
              <i className="stage-dot" />
              {stage.value}
            </span>
            <strong>{counts.get(stage.value) ?? 0}</strong>
            <span className="stage-card-hint">{stage.hint}</span>
          </button>
        ))}
      </section>

      <section className="card card-flush">
        <div className="card-head list-head">
          <div>
            <span className="card-kicker">Lead register</span>
            <h2>
              {stageFilter === 'All' ? 'All enquiries' : `${stageFilter} enquiries`}
              <span className="count-chip">{filtered.length}</span>
            </h2>
          </div>
          <div className="list-tools">
            <div className="filter-input">
              <Search size={15} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, topic or notes" aria-label="Search enquiries" />
            </div>
            <select className="input compact-select" value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)} aria-label="Filter by course">
              <option value="All">All courses</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                </option>
              ))}
            </select>
            {stageFilter !== 'All' && (
              <button type="button" className="link-btn" onClick={() => setStageFilter('All')}>
                Show all
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Inbox size={22} />}
            title="No enquiries match this view"
            description="Change the stage or course filter, or log a fresh lead to get the pipeline moving."
            action={
              <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                <Plus size={16} /> Add enquiry
              </button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="col-serial">S. No.</th>
                  <th>Enquirer</th>
                  <th>Interest</th>
                  <th>Follow-up</th>
                  <th>Stage</th>
                  <th className="hide-xl">Notes</th>
                  <th className="align-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((enquiry) => {
                  const course = courses.find((item) => item.id === enquiry.courseId);
                  const closed = enquiry.status === 'Converted';
                  return (
                    <tr key={enquiry.id}>
                      <td className="serial-cell">{serialById.get(enquiry.id) ?? '—'}</td>
                      <td>
                        <div className="person-cell">
                          <Avatar name={enquiry.name} size="sm" />
                          <div>
                            <strong>{enquiry.name}</strong>
                            <span>{enquiry.phone}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="cell-main">{course?.name ?? 'General enquiry'}</span>
                        <span className="cell-sub">{enquiry.topic} · {enquiry.source} · {relativeTime(enquiry.createdAt)}</span>
                      </td>
                      <td>
                        {enquiry.followUpAt ? (
                          <>
                            <span className="cell-main">{formatFollowUp(enquiry.followUpAt)}</span>
                            <span className="cell-sub">{formatDate(enquiry.followUpAt, false)}</span>
                          </>
                        ) : (
                          <span className="cell-sub">Not scheduled</span>
                        )}
                      </td>
                      <td>
                        {closed ? (
                          <Badge tone="success" dot>
                            Converted
                          </Badge>
                        ) : (
                          <select
                            className={cx('table-select', `stage-${enquiry.status.toLowerCase().replace('follow-up', 'followup')}`)}
                            value={enquiry.status}
                            onChange={(event) => void updateEnquiryStatus(enquiry.id, event.target.value as EnquiryStatus)}
                            aria-label={`Update stage for ${enquiry.name}`}
                          >
                            {stages.map((stage) => (
                              <option key={stage.value} value={stage.value} disabled={stage.value === 'Converted'}>
                                {stage.value}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="hide-xl">
                        <span className="note-cell" title={enquiry.notes}>
                          {enquiry.notes || <span className="muted">No notes yet</span>}
                        </span>
                      </td>
                      <td className="align-right">
                        {closed ? (
                          <button type="button" className="link-btn" onClick={() => onNavigate('students')}>
                            View students <ArrowRight size={14} />
                          </button>
                        ) : (
                          <button type="button" className="btn btn-small btn-soft" onClick={() => handleConvert(enquiry.id, enquiry.name)}>
                            <UserPlus size={14} /> Convert
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AddEnquiryModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
