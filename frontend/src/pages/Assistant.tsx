import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, CalendarCheck, MessageSquareText, RotateCcw, Send, TriangleAlert, Users, Wallet } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { AttendanceMap, Batch, Course, Enquiry, Order, PageKey, Payment, Product, Student } from '../types';
import { Avatar, PageHeader } from '../components/ui';
import { attendanceStats, buildFinance, formatFollowUp, inr, uid } from '../lib/utils';

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  time: string;
}

interface AssistantData {
  students: Student[];
  courses: Course[];
  batches: Batch[];
  enquiries: Enquiry[];
  payments: Payment[];
  products: Product[];
  orders: Order[];
  attendance: AttendanceMap;
}

const quickPrompts = [
  "Give me today's business summary",
  'Who owes fees right now?',
  'Which products need restocking?',
  'How is attendance looking?',
  'What are the best-selling products?',
];

function includesAny(text: string, words: string[]) {
  return words.some((word) => text.includes(word));
}

function buildReply(question: string, data: AssistantData): string {
  const q = question.toLowerCase();
  const { students, courses, batches, enquiries, payments, products, orders, attendance } = data;
  const finance = buildFinance(students, payments);
  const courseName = (id: string) => courses.find((course) => course.id === id)?.name ?? 'General';
  const validOrders = orders.filter((order) => order.status !== 'Cancelled');
  const storeRevenue = validOrders.reduce((total, order) => total + order.amount, 0);
  const outstandingRows = students
    .map((student) => ({ student, due: finance.get(student.id)?.due ?? 0 }))
    .filter((item) => item.due > 0)
    .sort((a, b) => b.due - a.due);
  const outstanding = outstandingRows.reduce((total, item) => total + item.due, 0);
  const collected = payments.reduce((total, payment) => total + payment.amount, 0);
  const currentMonth = new Date().toISOString().slice(0, 7);
  const lowStock = products.filter((product) => product.stock <= 15).sort((a, b) => a.stock - b.stock);
  const liveEnquiries = enquiries.filter((enquiry) => !['Converted', 'Lost'].includes(enquiry.status));

  if (/^(hi|hello|hey|namaste)\b/.test(q.trim())) {
    return 'Hello! I can read your live CRM records and turn them into a straight answer. Ask me about fees, admissions, attendance, stock or store sales.';
  }

  if (includesAny(q, ['summary', 'overview', 'snapshot', 'business today', 'how are we doing', "today's business", 'today business'])) {
    return [
      'Here is the current STech AI snapshot:',
      `• Students: ${students.length} on the register, ${students.filter((student) => student.status === 'Active').length} active.`,
      `• Fees: ${inr(collected)} collected and ${inr(outstanding)} still open across ${outstandingRows.length} students.`,
      `• Store: ${validOrders.length} orders worth ${inr(storeRevenue)}.`,
      `• Admissions: ${liveEnquiries.length} live enquiries in the pipeline.`,
      lowStock.length
        ? `• Stock: ${lowStock.length} product${lowStock.length === 1 ? '' : 's'} at or below 15 units.`
        : '• Stock: every product is above the low-stock line.',
    ].join('\n');
  }

  if (includesAny(q, ['fee', 'fees', 'payment', 'payments', 'outstanding', 'due', 'owes', 'owed', 'collection', 'collected'])) {
    const thisMonth = payments.filter((payment) => payment.date.startsWith(currentMonth)).reduce((total, payment) => total + payment.amount, 0);
    const lines = [
      'Here is the fee position right now:',
      `• Collected so far: ${inr(collected)} across ${payments.length} receipts.`,
      `• Still outstanding: ${inr(outstanding)} across ${outstandingRows.length} students.`,
      `• Collected this month: ${inr(thisMonth)}.`,
    ];
    if (outstandingRows.length) {
      lines.push('', 'Largest open balances:');
      outstandingRows.slice(0, 3).forEach(({ student, due }) => {
        lines.push(`• ${student.name} — ${inr(due)} due (${courseName(student.courseId)})`);
      });
      lines.push('', 'Open Fees & Payments to record a receipt against any of these balances.');
    } else {
      lines.push('', 'Every student ledger is fully settled.');
    }
    return lines.join('\n');
  }

  if (includesAny(q, ['stock', 'inventory', 'restock', 'reorder', 'low on'])) {
    if (!lowStock.length) {
      return `Stock looks healthy: all ${products.length} products are above the low-stock line of 15 units. Total units on hand: ${products.reduce((total, product) => total + product.stock, 0)}.`;
    }
    return [
      `${lowStock.length} product${lowStock.length === 1 ? ' is' : 's are'} at or below 15 units:`,
      ...lowStock.slice(0, 5).map((product) => `• ${product.name} — ${product.stock} units left (${product.category})`),
      '',
      `Total units across the catalogue: ${products.reduce((total, product) => total + product.stock, 0)}. Adjust stock from the Inventory page.`,
    ].join('\n');
  }

  if (includesAny(q, ['order', 'orders', 'sale', 'sales', 'best-selling', 'best selling', 'best seller', 'revenue', 'store', 'product'])) {
    const productSales = products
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
    if (!validOrders.length) return 'There are no store orders on record yet. Create one from Products to start tracking sales.';
    const lines = [
      `Store performance: ${validOrders.length} orders worth ${inr(storeRevenue)}, averaging ${inr(storeRevenue / validOrders.length)} per order.`,
      '',
    ];
    if (productSales.length) {
      lines.push('Best-selling products by revenue:');
      productSales.slice(0, 3).forEach((item, index) => {
        lines.push(`${index + 1}. ${item.product.name} — ${item.units} unit${item.units === 1 ? '' : 's'}, ${inr(item.revenue)}`);
      });
    }
    return lines.join('\n');
  }

  if (includesAny(q, ['attendance', 'present', 'absent', 'late', 'roll call'])) {
    let present = 0;
    let late = 0;
    let absent = 0;
    Object.values(attendance).forEach((records) => {
      Object.values(records).forEach((status) => {
        if (status === 'Present') present += 1;
        else if (status === 'Late') late += 1;
        else if (status === 'Absent') absent += 1;
      });
    });
    const total = present + late + absent;
    if (!total) return 'Attendance has not been marked yet. Open Attendance, pick a batch and save the first roll call.';
    const rate = Math.round(((present + late) / total) * 100);
    const learners = students
      .map((student) => ({ student, stats: attendanceStats(student.id, student.batchId, attendance) }))
      .filter((item) => item.stats.total > 0)
      .sort((a, b) => a.stats.rate - b.stats.rate);
    const lines = [
      `Attendance across all marked sessions is ${rate}%.`,
      `• Present: ${present} marks`,
      `• Late: ${late} marks`,
      `• Absent: ${absent} marks`,
      `• Recorded session entries: ${total}`,
    ];
    if (learners[0]) {
      lines.push('', `Lowest attendance: ${learners[0].student.name} at ${learners[0].stats.rate}% (${learners[0].stats.total} sessions).`);
    }
    return lines.join('\n');
  }

  if (includesAny(q, ['student', 'students', 'admission', 'admissions', 'enrol', 'enroll', 'learner'])) {
    const admittedThisMonth = students.filter((student) => student.admissionDate.startsWith(currentMonth));
    const latest = [...students].sort((a, b) => b.admissionDate.localeCompare(a.admissionDate))[0];
    const load = courses
      .map((course) => ({
        course,
        enrolled: students.filter((student) => student.courseId === course.id && student.status !== 'Completed').length,
      }))
      .sort((a, b) => b.enrolled - a.enrolled)[0];
    return [
      `Student register: ${students.length} total, ${students.filter((student) => student.status === 'Active').length} active.`,
      `• New admissions this month: ${admittedThisMonth.length}`,
      `• Admission statuses: ${['Active', 'On Hold', 'Completed'].map((status) => `${students.filter((student) => student.status === status).length} ${status.toLowerCase()}`).join(' · ')}`,
      latest ? `• Most recent admission: ${latest.name} on ${latest.admissionDate} (${courseName(latest.courseId)})` : '',
      load ? `• Most subscribed course: ${load.course.name} with ${load.enrolled} active students.` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (includesAny(q, ['course', 'courses', 'batch', 'batches', 'class', 'classes'])) {
    if (!courses.length) return 'No courses are published yet. Add one from Courses & Batches.';
    const lines = [`Catalogue: ${courses.length} courses across ${batches.length} batches.`];
    courses.slice(0, 5).forEach((course) => {
      const enrolled = students.filter((student) => student.courseId === course.id && student.status !== 'Completed').length;
      const batchCount = batches.filter((batch) => batch.courseId === course.id).length;
      lines.push(`• ${course.name} — ${enrolled}/${course.seats} seats, ${batchCount} batch${batchCount === 1 ? '' : 'es'}, ${inr(course.fee)}`);
    });
    return lines.join('\n');
  }

  if (includesAny(q, ['enquir', 'lead', 'leads', 'follow', 'pipeline', 'conversion'])) {
    const stages = ['New', 'Contacted', 'Follow-up', 'Converted', 'Lost'];
    const lines = [
      `Enquiry pipeline: ${enquiries.length} leads in total.`,
      ...stages.map((stage) => `• ${stage}: ${enquiries.filter((enquiry) => enquiry.status === stage).length}`),
    ];
    const next = liveEnquiries
      .filter((enquiry) => enquiry.followUpAt)
      .sort((a, b) => (a.followUpAt ?? '').localeCompare(b.followUpAt ?? ''))[0];
    if (next) {
      lines.push('', `Next scheduled follow-up: ${next.name} at ${formatFollowUp(next.followUpAt)} (${courseName(next.courseId)}).`);
    }
    return lines.join('\n');
  }

  return [
    'I can only answer from your CRM records, and I did not spot a topic I can map this question to.',
    '',
    'Try asking:',
    '• “Who owes fees right now?”',
    '• “Which products need restocking?”',
    '• “Give me today’s business summary”',
    '• “How is attendance looking?”',
  ].join('\n');
}

export function Assistant({ onNavigate }: { onNavigate: (page: PageKey) => void }) {
  const crm = useCrm();
  const { students, courses, batches, enquiries, payments, products, orders, attendance, settings, notify } = crm;
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: uid('msg'),
      role: 'assistant',
      content: `Hello ${settings.adminName.split(' ')[0]}. Ask about fees, admissions, attendance, courses, stock or store sales.\n\nAnswers are calculated from the records stored in your workspace.`,
      time: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, thinking]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const signals = useMemo(() => {
    const finance = buildFinance(students, payments);
    const outstanding = students.reduce((total, student) => total + (finance.get(student.id)?.due ?? 0), 0);
    const dueCount = students.filter((student) => (finance.get(student.id)?.due ?? 0) > 0).length;
    const lowStock = products.filter((product) => product.stock <= 15);
    const liveEnquiries = enquiries.filter((enquiry) => !['Converted', 'Lost'].includes(enquiry.status)).length;
    let present = 0;
    let totalMarks = 0;
    Object.values(attendance).forEach((records) => {
      Object.values(records).forEach((status) => {
        totalMarks += 1;
        if (status === 'Present' || status === 'Late') present += 1;
      });
    });
    return [
      {
        id: 'fees',
        title: `${inr(outstanding)} fee balance open`,
        meta: `${dueCount} students need a nudge`,
        page: 'fees' as PageKey,
        tone: 'amber',
        icon: <Wallet size={17} />,
      },
      {
        id: 'stock',
        title: `${lowStock.length} product${lowStock.length === 1 ? '' : 's'} low on stock`,
        meta: lowStock.length ? `${lowStock[0].name} has ${lowStock[0].stock} units left` : 'Stock levels are healthy',
        page: 'inventory' as PageKey,
        tone: 'rose',
        icon: <TriangleAlert size={17} />,
      },
      {
        id: 'enquiries',
        title: `${liveEnquiries} live enquiry${liveEnquiries === 1 ? '' : 'ies'}`,
        meta: 'Follow up while interest is warm',
        page: 'enquiries' as PageKey,
        tone: 'cyan',
        icon: <Users size={17} />,
      },
      {
        id: 'attendance',
        title: `${totalMarks ? Math.round((present / totalMarks) * 100) : 0}% attendance rate`,
        meta: `${totalMarks} session entries recorded`,
        page: 'attendance' as PageKey,
        tone: 'mint',
        icon: <CalendarCheck size={17} />,
      },
    ];
  }, [students, payments, products, enquiries, attendance]);

  const send = (raw: string) => {
    const question = raw.trim();
    if (!question || thinking) return;
    const userMessage: ChatMessage = { id: uid('msg'), role: 'user', content: question, time: new Date().toISOString() };
    setMessages((current) => [...current, userMessage]);
    setInput('');
    setThinking(true);
    timerRef.current = window.setTimeout(() => {
      const reply = buildReply(question, { students, courses, batches, enquiries, payments, products, orders, attendance });
      setMessages((current) => [
        ...current,
        { id: uid('msg'), role: 'assistant', content: reply, time: new Date().toISOString() },
      ]);
      setThinking(false);
    }, 620);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    send(input);
  };

  const resetChat = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setThinking(false);
    setInput('');
    setMessages([
      {
        id: uid('msg'),
        role: 'assistant',
        content: `Conversation cleared. Ask about fees, admissions, attendance, stock or store sales.`,
        time: new Date().toISOString(),
      },
    ]);
    notify('Conversation cleared.', 'info');
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Workspace queries"
        title="Assistant"
        subtitle="Ask about fees, admissions, attendance, stock or sales. Answers are calculated from the records stored in your workspace."
        actions={
          <button type="button" className="btn btn-secondary" onClick={resetChat}>
            <RotateCcw size={15} /> New chat
          </button>
        }
      />

      <div className="assistant-layout">
        <section className="card chat-card">
          <div className="chat-head">
            <div className="chat-identity">
              <span className="assistant-avatar">
                <MessageSquareText size={18} />
              </span>
              <div>
                <strong>STech AI Assistant</strong>
                <span>
                  <i className="online-dot" /> Online · local data
                </span>
              </div>
            </div>
            <span className="local-chip">Local data only</span>
          </div>

          <div className="chat-stream" aria-live="polite">
            {messages.map((message) =>
              message.role === 'user' ? (
                <div className="chat-row chat-row-user" key={message.id}>
                  <div className="chat-bubble chat-bubble-user">
                    <p>{message.content}</p>
                    <time dateTime={message.time}>
                      {new Date(message.time).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                    </time>
                  </div>
                  <Avatar name={settings.adminName} size="sm" />
                </div>
              ) : (
                <div className="chat-row" key={message.id}>
                  <span className="assistant-avatar assistant-avatar-sm">
                    <MessageSquareText size={15} />
                  </span>
                  <div className="chat-bubble chat-bubble-assistant">
                    <p>{message.content}</p>
                    <time dateTime={message.time}>
                      Assistant · {new Date(message.time).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                    </time>
                  </div>
                </div>
              ),
            )}
            {thinking && (
              <div className="chat-row">
                <span className="assistant-avatar assistant-avatar-sm">
                  <MessageSquareText size={15} />
                </span>
                <div className="chat-bubble chat-bubble-assistant chat-typing" aria-live="polite">
                  Reading records…
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="chat-quick-prompts">
            {quickPrompts.map((prompt) => (
              <button type="button" key={prompt} onClick={() => send(prompt)} disabled={thinking}>
                {prompt}
              </button>
            ))}
          </div>

          <form className="chat-composer" onSubmit={submit}>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about fees, admissions, stock or sales…"
              aria-label="Message assistant"
              disabled={thinking}
            />
            <button type="submit" className="btn btn-primary chat-send" disabled={!input.trim() || thinking} aria-label="Send message">
              <Send size={16} />
              <span>Send</span>
            </button>
          </form>
          <p className="chat-disclaimer">
            Answers are generated locally from your workspace records. Nothing is sent to an external service.
          </p>
        </section>

        <aside className="assistant-side">
          <section className="card side-signals">
            <div className="card-head">
              <div>
                <span className="card-kicker">Snapshot</span>
                <h2>Current status</h2>
              </div>
            </div>
            <div className="assistant-signals">
              {signals.map((signal) => (
                <button type="button" className="assistant-signal" key={signal.id} onClick={() => onNavigate(signal.page)}>
                  <span className={`signal-icon tone-${signal.tone}`}>{signal.icon}</span>
                  <span>
                    <strong>{signal.title}</strong>
                    <small>{signal.meta}</small>
                  </span>
                  <ArrowUpRight size={15} />
                </button>
              ))}
            </div>
          </section>

          <section className="card assistant-context">
            <span className="card-kicker">Data access</span>
            <h2>Local data only</h2>
            <p>Answers come from your workspace records, matched to your question with keyword rules. No external service is called.</p>
            <div className="context-chips">
              <span>{students.length} students</span>
              <span>{payments.length} receipts</span>
              <span>{products.length} products</span>
              <span>{orders.length} orders</span>
              <span>{enquiries.length} enquiries</span>
            </div>
            <p className="context-note">No API key, model or network request is used.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
