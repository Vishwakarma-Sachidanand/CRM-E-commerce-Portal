import { useMemo, useState } from 'react';
import { CalendarDays, Clock, Copy, Download, IndianRupee, MessageCircle, Percent, Plus, Printer, Search, Wallet } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { PaymentMode } from '../types';
import { RecordPaymentModal } from '../components/modals';
import { Avatar, Badge, BrandMark, EmptyState, MetricCard, Modal, PageHeader } from '../components/ui';
import { buildFinance, cx, downloadCSV, formatDate, inr } from '../lib/utils';

const modeTone: Record<PaymentMode, 'info' | 'warning' | 'violet' | 'success'> = {
  UPI: 'info',
  Cash: 'warning',
  Card: 'violet',
  'Bank Transfer': 'success',
};

export function Fees() {
  const { students, courses, payments, settings, notify } = useCrm();
  const [paymentModal, setPaymentModal] = useState(false);
  const [paymentFor, setPaymentFor] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'All' | PaymentMode>('All');
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [reminderId, setReminderId] = useState<string | null>(null);

  const finance = useMemo(() => buildFinance(students, payments), [students, payments]);
  const currentMonth = new Date().toISOString().slice(0, 7);

  const summary = useMemo(() => {
    const collected = payments.reduce((total, payment) => total + payment.amount, 0);
    const totalBilled = students.reduce((total, student) => total + student.totalFee, 0);
    const outstanding = students.reduce((total, student) => total + (finance.get(student.id)?.due ?? 0), 0);
    const monthPayments = payments.filter((payment) => payment.date.startsWith(currentMonth));
    const monthCollected = monthPayments.reduce((total, payment) => total + payment.amount, 0);
    const dueStudents = students
      .map((student) => ({ student, due: finance.get(student.id)?.due ?? 0 }))
      .filter((item) => item.due > 0)
      .sort((a, b) => b.due - a.due);
    return {
      collected,
      totalBilled,
      outstanding,
      monthCollected,
      monthCount: monthPayments.length,
      receiptCount: payments.length,
      dueStudents,
      rate: totalBilled ? Math.round((collected / totalBilled) * 100) : 0,
    };
  }, [payments, students, finance, currentMonth]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments
      .filter((payment) => modeFilter === 'All' || payment.mode === modeFilter)
      .filter((payment) => {
        if (!q) return true;
        const student = students.find((item) => item.id === payment.studentId);
        return (
          payment.receiptNo.toLowerCase().includes(q) ||
          payment.mode.toLowerCase().includes(q) ||
          (student?.name.toLowerCase().includes(q) ?? false) ||
          (payment.note?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [payments, students, search, modeFilter]);

  const openPayment = (studentId?: string) => {
    setPaymentFor(studentId);
    setPaymentModal(true);
  };

  const receipt = receiptId ? payments.find((payment) => payment.id === receiptId) ?? null : null;
  const receiptStudent = receipt ? students.find((student) => student.id === receipt.studentId) ?? null : null;
  const receiptCourse = receiptStudent ? courses.find((course) => course.id === receiptStudent.courseId) ?? null : null;

  const reminderStudent = reminderId ? students.find((student) => student.id === reminderId) ?? null : null;
  const reminderDue = reminderStudent ? finance.get(reminderStudent.id)?.due ?? 0 : 0;
  const reminderCourse = reminderStudent ? courses.find((course) => course.id === reminderStudent.courseId) ?? null : null;
  const reminderMessage = reminderStudent
    ? `Hello ${reminderStudent.name}, this is a friendly fee reminder from ${settings.instituteName}. Your ${reminderCourse?.name ?? 'course'} balance of ${inr(reminderDue)} is still pending. You can pay at the campus front desk or via UPI. For any questions, call ${settings.phone}.`
    : '';
  const whatsappHref = reminderStudent
    ? `https://wa.me/${reminderStudent.phone.replace(/\D/g, '')}?text=${encodeURIComponent(reminderMessage)}`
    : '#';

  const copyReminder = async () => {
    if (!reminderMessage) return;
    try {
      await navigator.clipboard.writeText(reminderMessage);
      notify('Reminder message copied to the clipboard.');
    } catch {
      notify('Clipboard access is unavailable. Select and copy the message manually.', 'warning');
    }
  };

  const exportCsv = () => {
    const rows: Array<Array<string | number>> = [
      ['Receipt', 'Student', 'Course', 'Amount', 'Mode', 'Date', 'Note'],
      ...filteredPayments.map((payment) => {
        const student = students.find((item) => item.id === payment.studentId);
        return [
          payment.receiptNo,
          student?.name ?? '',
          courses.find((course) => course.id === student?.courseId)?.name ?? '',
          payment.amount,
          payment.mode,
          payment.date,
          payment.note ?? '',
        ];
      }),
    ];
    downloadCSV('stech-fee-payments.csv', rows);
    notify('Fee ledger exported as CSV.');
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Fee ledger"
        title="Fees & payments"
        subtitle="Fee receipts, collection totals and outstanding balances."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={exportCsv}>
              <Download size={16} /> Export
            </button>
            <button type="button" className="btn btn-primary" onClick={() => openPayment()}>
              <Plus size={17} /> Record payment
            </button>
          </>
        }
      />

      <section className="stat-grid" aria-label="Fee summary">
        <MetricCard
          label="Total collected"
          value={summary.collected}
          icon={<Wallet size={19} />}
          hint={`${summary.receiptCount} receipts issued`}
          accent="mint"
          format={(value) => inr(value)}
        />
        <MetricCard
          label="Outstanding"
          value={summary.outstanding}
          icon={<Clock size={19} />}
          hint={`${summary.dueStudents.length} students with a balance`}
          accent="amber"
          format={(value) => inr(value)}
        />
        <MetricCard
          label="This month"
          value={summary.monthCollected}
          icon={<CalendarDays size={19} />}
          hint={`${summary.monthCount} payment${summary.monthCount === 1 ? '' : 's'} received`}
          accent="cyan"
          format={(value) => inr(value)}
        />
        <MetricCard
          label="Collection rate"
          value={summary.rate}
          icon={<Percent size={19} />}
          hint={`Of ${inr(summary.totalBilled)} billed`}
          accent="violet"
          format={(value) => `${value}%`}
        />
      </section>

      <div className="fees-layout">
        <section className="card card-flush fees-ledger">
          <div className="card-head list-head">
            <div>
              <span className="card-kicker">Payment history</span>
              <h2>
                Recent receipts <span className="count-chip">{filteredPayments.length}</span>
              </h2>
            </div>
            <div className="list-tools">
              <div className="filter-input">
                <Search size={15} />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search student or receipt" aria-label="Search payments" />
              </div>
              <select
                className="input compact-select"
                value={modeFilter}
                onChange={(event) => setModeFilter(event.target.value as 'All' | PaymentMode)}
                aria-label="Filter by payment mode"
              >
                <option value="All">All modes</option>
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
          </div>

          {filteredPayments.length === 0 ? (
            <EmptyState
              icon={<IndianRupee size={22} />}
              title="No receipts found"
              description="Clear the search or mode filter, or record a new fee payment."
              action={
                <button type="button" className="btn btn-primary" onClick={() => openPayment()}>
                  <Plus size={16} /> Record payment
                </button>
              }
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Receipt</th>
                    <th>Student</th>
                    <th>Mode</th>
                    <th>Date</th>
                    <th className="align-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map((payment) => {
                    const student = students.find((item) => item.id === payment.studentId);
                    const course = courses.find((item) => item.id === student?.courseId);
                    return (
                      <tr key={payment.id}>
                        <td>
                          <button type="button" className="receipt-code receipt-code-btn" onClick={() => setReceiptId(payment.id)} title="Open receipt">
                            {payment.receiptNo}
                          </button>
                          {payment.note && <span className="cell-sub">{payment.note}</span>}
                        </td>
                        <td>
                          <div className="person-cell">
                            <Avatar name={student?.name ?? 'Unknown'} size="sm" />
                            <div>
                              <strong>{student?.name ?? 'Student removed'}</strong>
                              <span>{course?.name ?? '—'}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <Badge tone={modeTone[payment.mode]}>{payment.mode}</Badge>
                        </td>
                        <td>
                          <span className="cell-main">{formatDate(payment.date)}</span>
                        </td>
                        <td className="align-right">
                          <strong className="amount-cell">{inr(payment.amount)}</strong>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="card dues-card">
          <div className="card-head">
            <div>
              <span className="card-kicker">Follow-up list</span>
              <h2>Open balances</h2>
            </div>
            <Badge tone={summary.dueStudents.length ? 'warning' : 'success'} dot>
              {summary.dueStudents.length ? `${summary.dueStudents.length} pending` : 'All clear'}
            </Badge>
          </div>
          <div className="dues-total">
            <span>Still to collect</span>
            <strong>{inr(summary.outstanding)}</strong>
          </div>
          {summary.dueStudents.length === 0 ? (
            <div className="dues-empty">
              <span className="dues-empty-icon">
                <Wallet size={20} />
              </span>
              <strong>Every ledger is settled.</strong>
              <p>New balances will appear here as soon as they open up.</p>
            </div>
          ) : (
            <div className="dues-list">
              {summary.dueStudents.slice(0, 7).map(({ student, due }) => {
                const course = courses.find((item) => item.id === student.courseId);
                const paid = finance.get(student.id)?.paid ?? 0;
                const pct = student.totalFee ? Math.min(Math.round((paid / student.totalFee) * 100), 100) : 0;
                return (
                  <div className="due-row" key={student.id}>
                    <Avatar name={student.name} size="sm" />
                    <div className="due-copy">
                      <strong>{student.name}</strong>
                      <span>{course?.name ?? 'Course'} · {pct}% paid</span>
                    </div>
                    <div className="due-action">
                      <strong>{inr(due)}</strong>
                      <div className="due-action-btns">
                        <button
                          type="button"
                          className="btn btn-small btn-ghost due-remind"
                          onClick={() => setReminderId(student.id)}
                          aria-label={`Create a fee reminder for ${student.name}`}
                          title="Fee reminder"
                        >
                          <MessageCircle size={14} />
                        </button>
                        <button type="button" className={cx('btn btn-small btn-tonal')} onClick={() => openPayment(student.id)}>
                          Collect
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>

      <RecordPaymentModal open={paymentModal} onClose={() => setPaymentModal(false)} initialStudentId={paymentFor} />

      <Modal
        open={Boolean(receipt)}
        onClose={() => setReceiptId(null)}
        title="Payment receipt"
        description={receiptStudent ? `Issued to ${receiptStudent.name} against their fee ledger.` : undefined}
        size="sm"
      >
        {receipt && receiptStudent && (
          <div className="receipt-sheet">
            <div className="receipt-brand">
              <BrandMark size={36} />
              <div>
                <strong>{settings.instituteName}</strong>
                <span>{settings.address}</span>
              </div>
              <Badge tone="success" dot>
                Paid
              </Badge>
            </div>
            <div className="receipt-meta-row">
              <div>
                <span>Receipt number</span>
                <strong>{receipt.receiptNo}</strong>
              </div>
              <div>
                <span>Payment date</span>
                <strong>{formatDate(receipt.date)}</strong>
              </div>
            </div>
            <div className="receipt-lines">
              <div>
                <span>Received from</span>
                <strong>{receiptStudent.name}</strong>
              </div>
              <div>
                <span>Course</span>
                <strong>{receiptCourse?.name ?? '—'}</strong>
              </div>
              <div>
                <span>Payment mode</span>
                <strong>{receipt.mode}</strong>
              </div>
              {receipt.note && (
                <div>
                  <span>Reference</span>
                  <strong>{receipt.note}</strong>
                </div>
              )}
            </div>
            <div className="receipt-total">
              <span>Amount received</span>
              <strong>{inr(receipt.amount)}</strong>
            </div>
            <div className="receipt-barcode" aria-hidden="true">
              {Array.from({ length: 46 }).map((_, index) => (
                <i key={index} style={{ width: `${(index * 5) % 3 + 1}px` }} />
              ))}
            </div>
            <p className="receipt-footnote">
              Computer-generated receipt · {settings.instituteName} · {settings.phone}
            </p>
            <div className="form-actions receipt-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setReceiptId(null)}>
                Close
              </button>
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                <Printer size={15} /> Print receipt
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(reminderStudent)}
        onClose={() => setReminderId(null)}
        title="Fee reminder"
        description="Share a ready-made payment nudge on WhatsApp or copy it into your own message."
        size="md"
      >
        {reminderStudent && (
          <div className="reminder-body">
            <div className="reminder-student">
              <Avatar name={reminderStudent.name} size="sm" />
              <div>
                <strong>{reminderStudent.name}</strong>
                <span>{reminderCourse?.name ?? 'Course'} · {reminderStudent.phone}</span>
              </div>
              <Badge tone="warning">{inr(reminderDue)} due</Badge>
            </div>
            <div className="reminder-preview">{reminderMessage}</div>
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setReminderId(null)}>
                Close
              </button>
              <button type="button" className="btn btn-secondary" onClick={copyReminder}>
                <Copy size={15} /> Copy message
              </button>
              <a className="btn btn-primary" href={whatsappHref} target="_blank" rel="noreferrer">
                <MessageCircle size={15} /> Open WhatsApp
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
