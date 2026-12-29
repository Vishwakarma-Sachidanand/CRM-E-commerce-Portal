import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, CalendarDays, Check, Clock, Save, Users, X } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { AttendanceStatus } from '../types';
import { Avatar, Badge, Donut, EmptyState, PageHeader } from '../components/ui';
import { attendanceForDate, cx, formatDate, localISO } from '../lib/utils';

const markOptions: Array<{ value: AttendanceStatus; label: string; icon: typeof Check }> = [
  { value: 'Present', label: 'Present', icon: Check },
  { value: 'Late', label: 'Late', icon: Clock },
  { value: 'Absent', label: 'Absent', icon: X },
];

const markTone: Record<AttendanceStatus, 'success' | 'warning' | 'danger'> = {
  Present: 'success',
  Late: 'warning',
  Absent: 'danger',
};

export function Attendance() {
  const { batches, courses, students, attendance, saveAttendance, notify } = useCrm();
  const firstBatchWithStudents = batches.find((batch) => students.some((student) => student.batchId === batch.id));
  const [batchId, setBatchId] = useState(firstBatchWithStudents?.id ?? batches[0]?.id ?? '');
  const [date, setDate] = useState(localISO());
  const savedRecords = useMemo(() => attendanceForDate(attendance, date, batchId), [attendance, date, batchId]);
  const [records, setRecords] = useState<Record<string, AttendanceStatus>>({ ...savedRecords });

  useEffect(() => {
    setRecords({ ...savedRecords });
  }, [savedRecords]);

  useEffect(() => {
    if (batches.length > 0 && !batches.some((item) => item.id === batchId)) {
      setBatchId(firstBatchWithStudents?.id ?? batches[0].id);
    }
  }, [batches, batchId, firstBatchWithStudents]);

  const batch = batches.find((item) => item.id === batchId);
  const course = courses.find((item) => item.id === batch?.courseId);
  const batchStudents = useMemo(
    () => students.filter((student) => student.batchId === batchId).sort((a, b) => a.name.localeCompare(b.name)),
    [students, batchId],
  );

  const counts = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    batchStudents.forEach((student) => {
      const value = records[student.id];
      if (value === 'Present') present += 1;
      else if (value === 'Late') late += 1;
      else if (value === 'Absent') absent += 1;
    });
    const marked = present + late + absent;
    return {
      present,
      late,
      absent,
      marked,
      unmarked: batchStudents.length - marked,
      rate: marked ? Math.round(((present + late) / marked) * 100) : 0,
    };
  }, [batchStudents, records]);

  const dirty = useMemo(() => JSON.stringify(records) !== JSON.stringify(savedRecords), [records, savedRecords]);

  const setMark = (studentId: string, status: AttendanceStatus) => {
    setRecords((current) => ({ ...current, [studentId]: status }));
  };

  const markAllPresent = () => {
    const next: Record<string, AttendanceStatus> = {};
    batchStudents.forEach((student) => {
      next[student.id] = 'Present';
    });
    setRecords(next);
  };

  const handleSave = async () => {
    if (counts.marked === 0) {
      notify('Mark at least one student before saving.', 'warning');
      return;
    }
    if (await saveAttendance(date, batchId, records)) {
      notify(`Attendance saved for ${batch?.name ?? 'batch'} · ${formatDate(date)}.`);
    }
  };

  const prettyDate = new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className="page">
      <PageHeader
        eyebrow="Daily roll call"
        title="Attendance"
        subtitle="Mark a session for a batch and keep an attendance record for every student."
      />

      <section className="card attendance-toolbar">
        <div className="toolbar-field">
          <label htmlFor="attendance-batch">Batch</label>
          <select
            id="attendance-batch"
            className="input"
            value={batchId}
            onChange={(event) => setBatchId(event.target.value)}
          >
            {batches.map((item) => {
              const itemCourse = courses.find((courseItem) => courseItem.id === item.courseId);
              return (
                <option key={item.id} value={item.id}>
                  {item.name} · {itemCourse?.name ?? 'Course'}
                </option>
              );
            })}
          </select>
        </div>
        <div className="toolbar-field">
          <label htmlFor="attendance-date">Session date</label>
          <input
            id="attendance-date"
            className="input"
            type="date"
            value={date}
            max={localISO()}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>
        <div className="toolbar-field toolbar-field-grow">
          <span className="toolbar-label">Session</span>
          <div className="session-chip">
            <CalendarDays size={16} />
            <div>
              <strong>{prettyDate}</strong>
              <span>{batch ? `${batch.days} · ${batch.time}` : 'Pick a batch to begin'}</span>
            </div>
          </div>
        </div>
        <button type="button" className="btn btn-secondary attendance-all-btn" onClick={markAllPresent} disabled={batchStudents.length === 0}>
          <Check size={16} /> Mark all present
        </button>
      </section>

      {!batch || batchStudents.length === 0 ? (
        <section className="card">
          <EmptyState
            icon={<Users size={22} />}
            title="No students in this batch yet"
            description="Confirm an admission into this batch and it will appear here for daily attendance."
          />
        </section>
      ) : (
        <>
          <section className="attendance-overview">
            <div className="card attendance-rate-card">
              <Donut value={counts.rate} size={132} stroke={11} label={counts.marked ? `${counts.rate}%` : '—'} sublabel="attendance" />
              <div>
                <span className="card-kicker">Session health</span>
                <h2>{counts.rate >= 85 ? 'Attendance is on track.' : counts.rate >= 65 ? 'Attendance is steady.' : counts.marked ? 'Attendance needs follow-up.' : 'No marks recorded yet.'}</h2>
                <p>
                  {counts.marked} of {batchStudents.length} students marked for {formatDate(date, false)}.
                </p>
              </div>
            </div>
            <div className="attendance-marks">
              {[
                { label: 'Present', value: counts.present, tone: 'mint', icon: <Check size={16} /> },
                { label: 'Late', value: counts.late, tone: 'amber', icon: <Clock size={16} /> },
                { label: 'Absent', value: counts.absent, tone: 'rose', icon: <X size={16} /> },
                { label: 'Not marked', value: counts.unmarked, tone: 'blue', icon: <Users size={16} /> },
              ].map((item) => (
                <div className={cx('card attendance-mark', `tone-${item.tone}`)} key={item.label}>
                  <span className="attendance-mark-icon">{item.icon}</span>
                  <strong>{item.value}</strong>
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="card card-flush">
            <div className="card-head list-head">
              <div>
                <span className="card-kicker">{course?.name ?? 'Course'} · {batch.name}</span>
                <h2>Roll call <span className="count-chip">{batchStudents.length}</span></h2>
              </div>
              <div className="attendance-legend">
                <Badge tone="neutral" dot>Marks save to the register</Badge>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table attendance-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Enrolment</th>
                    <th>Today’s mark</th>
                    <th>Saved record</th>
                  </tr>
                </thead>
                <tbody>
                  {batchStudents.map((student) => {
                    const mark = records[student.id];
                    const saved = savedRecords[student.id];
                    return (
                      <tr key={student.id}>
                        <td>
                          <div className="person-cell">
                            <Avatar name={student.name} size="sm" />
                            <div>
                              <strong>{student.name}</strong>
                              <span>{student.phone}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="cell-main">{batch.name}</span>
                          <span className="cell-sub">
                            {formatDate(student.admissionDate, false)} · {student.status}
                          </span>
                        </td>
                        <td>
                          <div className="mark-group" role="group" aria-label={`Attendance for ${student.name}`}>
                            {markOptions.map((option) => {
                              const Icon = option.icon;
                              const active = mark === option.value;
                              return (
                                <button
                                  type="button"
                                  key={option.value}
                                  className={cx('mark-btn', `mark-${option.value.toLowerCase()}`, active && 'active')}
                                  onClick={() => setMark(student.id, option.value)}
                                  aria-pressed={active}
                                >
                                  <Icon size={14} />
                                  {option.label}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td>
                          {saved ? (
                            <Badge tone={markTone[saved]} dot>
                              {saved}
                            </Badge>
                          ) : (
                            <span className="cell-sub">Not saved</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="attendance-foot">
              <span className={cx('save-state', dirty && 'dirty')}>
                <span className="save-state-dot" />
                {counts.marked === 0 ? 'No marks yet' : dirty ? 'Unsaved changes' : 'All changes saved'}
              </span>
              <div className="attendance-foot-actions">
                <span className="attendance-foot-count">
                  <CalendarCheck size={15} /> {counts.marked}/{batchStudents.length} marked
                </span>
                <button type="button" className="btn btn-primary" onClick={handleSave} disabled={!dirty || counts.marked === 0}>
                  <Save size={16} /> Save attendance
                </button>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
