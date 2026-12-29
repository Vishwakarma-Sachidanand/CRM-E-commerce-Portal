import { useMemo, useState } from 'react';
import { CalendarDays, Download, Eye, GraduationCap, Plus, Search, Wallet } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { Student, StudentStatus } from '../types';
import { AddStudentModal, RecordPaymentModal } from '../components/modals';
import { Avatar, Badge, EmptyState, Modal, PageHeader, ProgressBar, SegmentedTabs } from '../components/ui';
import {
  attendanceStats,
  buildFinance,
  downloadCSV,
  formatDate,
  inr,
} from '../lib/utils';

const statusTone: Record<StudentStatus, 'success' | 'warning' | 'neutral'> = {
  Active: 'success',
  'On Hold': 'warning',
  Completed: 'neutral',
};

export function Students() {
  const { students, courses, batches, payments, attendance, notify } = useCrm();
  const [modalOpen, setModalOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [paymentFor, setPaymentFor] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StudentStatus | 'All'>('All');
  const [courseFilter, setCourseFilter] = useState('All');
  const [feeFilter, setFeeFilter] = useState<'all' | 'due' | 'paid'>('all');
  const [search, setSearch] = useState('');

  const finance = useMemo(() => buildFinance(students, payments), [students, payments]);

  const summary = useMemo(() => {
    const dueStudents = students.filter((student) => (finance.get(student.id)?.due ?? 0) > 0);
    const attendanceRates = students.map((student) => attendanceStats(student.id, student.batchId, attendance).rate).filter((rate) => rate > 0);
    return {
      total: students.length,
      active: students.filter((student) => student.status === 'Active').length,
      dueCount: dueStudents.length,
      dueAmount: dueStudents.reduce((total, student) => total + (finance.get(student.id)?.due ?? 0), 0),
      avgAttendance: attendanceRates.length ? Math.round(attendanceRates.reduce((total, rate) => total + rate, 0) / attendanceRates.length) : 0,
    };
  }, [students, finance, attendance]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((student) => statusFilter === 'All' || student.status === statusFilter)
      .filter((student) => courseFilter === 'All' || student.courseId === courseFilter)
      .filter((student) => {
        const due = finance.get(student.id)?.due ?? 0;
        if (feeFilter === 'due') return due > 0;
        if (feeFilter === 'paid') return due === 0;
        return true;
      })
      .filter((student) => {
        if (!q) return true;
        const course = courses.find((item) => item.id === student.courseId)?.name.toLowerCase() ?? '';
        return (
          student.name.toLowerCase().includes(q) ||
          student.phone.toLowerCase().includes(q) ||
          student.email.toLowerCase().includes(q) ||
          course.includes(q)
        );
      })
      .sort((a, b) => b.admissionDate.localeCompare(a.admissionDate));
  }, [students, courses, finance, statusFilter, courseFilter, feeFilter, search]);

  const selected = detailId ? students.find((student) => student.id === detailId) : null;
  const selectedCourse = selected ? courses.find((course) => course.id === selected.courseId) : null;
  const selectedBatch = selected ? batches.find((batch) => batch.id === selected.batchId) : null;
  const selectedFinance = selected ? finance.get(selected.id) : null;
  const selectedAttendance = selected ? attendanceStats(selected.id, selected.batchId, attendance) : null;

  const exportCsv = () => {
    const rows: Array<Array<string | number>> = [
      ['Name', 'Phone', 'Email', 'Course', 'Batch', 'Admission date', 'Status', 'Total fee', 'Paid', 'Due', 'Attendance %'],
      ...filtered.map((student) => {
        const ledger = finance.get(student.id);
        return [
          student.name,
          student.phone,
          student.email,
          courses.find((course) => course.id === student.courseId)?.name ?? '',
          batches.find((batch) => batch.id === student.batchId)?.name ?? '',
          student.admissionDate,
          student.status,
          student.totalFee,
          ledger?.paid ?? 0,
          ledger?.due ?? 0,
          attendanceStats(student.id, student.batchId, attendance).rate,
        ];
      }),
    ];
    downloadCSV('stech-students.csv', rows);
    notify('Student register exported as CSV.');
  };

  const startPayment = (student: Student) => {
    setDetailId(null);
    setPaymentFor(student.id);
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Student register"
        title="Students"
        subtitle="Admitted students with course, batch, attendance and fee status."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={exportCsv}>
              <Download size={16} /> Export
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
              <Plus size={17} /> New admission
            </button>
          </>
        }
      />

      <section className="card mini-strip" aria-label="Student summary">
        <div className="mini-strip-item">
          <span className="mini-strip-label">Total students</span>
          <strong>{summary.total}</strong>
        </div>
        <div className="mini-strip-item">
          <span className="mini-strip-label">Active learners</span>
          <strong>{summary.active}</strong>
        </div>
        <div className="mini-strip-item">
          <span className="mini-strip-label">Pending fees</span>
          <strong className="text-warm">{inr(summary.dueAmount)}</strong>
          <span className="mini-strip-sub">{summary.dueCount} students</span>
        </div>
        <div className="mini-strip-item">
          <span className="mini-strip-label">Avg. attendance</span>
          <strong>{summary.avgAttendance}%</strong>
          <span className="mini-strip-sub">Across marked batches</span>
        </div>
      </section>

      <section className="card card-flush">
        <div className="list-toolbar">
          <SegmentedTabs
            ariaLabel="Filter students by status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'All', label: 'All', count: students.length },
              { value: 'Active', label: 'Active', count: students.filter((student) => student.status === 'Active').length },
              { value: 'On Hold', label: 'On hold', count: students.filter((student) => student.status === 'On Hold').length },
              { value: 'Completed', label: 'Completed', count: students.filter((student) => student.status === 'Completed').length },
            ]}
          />
          <div className="list-tools">
            <div className="filter-input">
              <Search size={15} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search students" aria-label="Search students" />
            </div>
            <select className="input compact-select" value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)} aria-label="Filter by course">
              <option value="All">All courses</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                </option>
              ))}
            </select>
            <select className="input compact-select" value={feeFilter} onChange={(event) => setFeeFilter(event.target.value as 'all' | 'due' | 'paid')} aria-label="Filter by fee status">
              <option value="all">All fee states</option>
              <option value="due">Fee pending</option>
              <option value="paid">Paid in full</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<GraduationCap size={22} />}
            title="No students in this view"
            description="Try a different status, course or fee filter, or confirm a new admission."
            action={
              <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                <Plus size={16} /> New admission
              </button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table student-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Course & batch</th>
                  <th>Fee health</th>
                  <th>Attendance</th>
                  <th>Status</th>
                  <th className="align-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((student) => {
                  const course = courses.find((item) => item.id === student.courseId);
                  const batch = batches.find((item) => item.id === student.batchId);
                  const ledger = finance.get(student.id) ?? { paid: 0, due: student.totalFee, payments: [] };
                  const att = attendanceStats(student.id, student.batchId, attendance);
                  const paidPct = student.totalFee ? Math.min(Math.round((ledger.paid / student.totalFee) * 100), 100) : 0;
                  const due = ledger.due;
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
                        <span className="cell-main">{course?.name ?? 'Course removed'}</span>
                        <span className="cell-sub">{batch?.name ?? 'No batch'} · {formatDate(student.admissionDate, false)}</span>
                      </td>
                      <td>
                        <div className="fee-cell">
                          <div className="fee-cell-top">
                            <strong>{inr(ledger.paid)}</strong>
                            {due > 0 ? (
                              <Badge tone="warning">{inr(due)} due</Badge>
                            ) : (
                              <Badge tone="success">Paid</Badge>
                            )}
                          </div>
                          <ProgressBar value={paidPct} tone={due > 0 ? 'amber' : 'mint'} />
                        </div>
                      </td>
                      <td>
                        <div className="att-cell">
                          <strong>{att.rate}%</strong>
                          <span>{att.total ? `${att.present + att.late}/${att.total} sessions` : 'Not marked'}</span>
                        </div>
                      </td>
                      <td>
                        <Badge tone={statusTone[student.status]} dot>
                          {student.status}
                        </Badge>
                      </td>
                      <td className="align-right">
                        <button type="button" className="btn btn-small btn-soft" onClick={() => setDetailId(student.id)}>
                          <Eye size={14} /> View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={Boolean(selected)}
        onClose={() => setDetailId(null)}
        title="Student record"
        description={selected ? `Admitted on ${formatDate(selected.admissionDate)}` : undefined}
        size="lg"
      >
        {selected && selectedCourse && selectedFinance && selectedAttendance && (
          <div className="student-detail">
            <div className="student-hero">
              <Avatar name={selected.name} size="lg" />
              <div>
                <h3>{selected.name}</h3>
                <p>{selected.phone}{selected.email ? ` · ${selected.email}` : ''}</p>
              </div>
              <Badge tone={statusTone[selected.status]} dot>
                {selected.status}
              </Badge>
            </div>

            <div className="detail-grid">
              <div>
                <span>Course</span>
                <strong>{selectedCourse.name}</strong>
              </div>
              <div>
                <span>Batch</span>
                <strong>{selectedBatch ? `${selectedBatch.name} · ${selectedBatch.time}` : 'Not assigned'}</strong>
              </div>
              <div>
                <span>Attendance</span>
                <strong>{selectedAttendance.rate}% · {selectedAttendance.present + selectedAttendance.late}/{selectedAttendance.total} sessions</strong>
              </div>
              <div>
                <span>Trainer</span>
                <strong>{selectedCourse.trainer}</strong>
              </div>
            </div>

            <div className="detail-finance">
              <div>
                <span>Total fee</span>
                <strong>{inr(selected.totalFee)}</strong>
              </div>
              <div>
                <span>Paid</span>
                <strong className="text-mint">{inr(selectedFinance.paid)}</strong>
              </div>
              <div>
                <span>Outstanding</span>
                <strong className={selectedFinance.due > 0 ? 'text-warm' : 'text-mint'}>{inr(selectedFinance.due)}</strong>
              </div>
            </div>

            <div className="detail-section">
              <div className="detail-section-head">
                <h4>Recent payments</h4>
                <span>{selectedFinance.payments.length} receipt{selectedFinance.payments.length === 1 ? '' : 's'}</span>
              </div>
              {selectedFinance.payments.length === 0 ? (
                <p className="muted-copy">No fee payment has been recorded yet.</p>
              ) : (
                <div className="receipt-list">
                  {selectedFinance.payments.slice(0, 4).map((payment) => (
                    <div className="receipt-row" key={payment.id}>
                      <span className="receipt-icon">
                        <Wallet size={15} />
                      </span>
                      <div>
                        <strong>{payment.receiptNo}</strong>
                        <span>{formatDate(payment.date)} · {payment.mode}{payment.note ? ` · ${payment.note}` : ''}</span>
                      </div>
                      <strong>{inr(payment.amount)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="student-detail-foot">
              <span className="student-detail-date">
                <CalendarDays size={14} /> Joined {formatDate(selected.admissionDate)}
              </span>
              <div className="modal-actions-inline">
                <button type="button" className="btn btn-ghost" onClick={() => setDetailId(null)}>
                  Close
                </button>
                <button type="button" className="btn btn-primary" disabled={selectedFinance.due <= 0} onClick={() => startPayment(selected)}>
                  <Wallet size={16} /> {selectedFinance.due > 0 ? `Collect ${inr(selectedFinance.due)}` : 'Fee paid in full'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <AddStudentModal open={modalOpen} onClose={() => setModalOpen(false)} />
      <RecordPaymentModal open={Boolean(paymentFor)} onClose={() => setPaymentFor(null)} initialStudentId={paymentFor ?? undefined} />
    </div>
  );
}
