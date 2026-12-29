import { useState, type FormEvent } from 'react';
import { BookOpen, CalendarCheck, IndianRupee, PhoneCall, ShoppingBag, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCrm } from '../context/CrmContext';
import type { PaymentMode, Product } from '../types';
import { Badge, Field, Modal, PageHeader } from '../components/ui';
import { formatDate, inr } from '../lib/utils';

const paymentModes: PaymentMode[] = ['UPI', 'Card', 'Cash', 'Bank Transfer'];

export function Storefront() {
  const { user } = useAuth();
  const { products, courses, myStudent, createOrder, addEnquiry, notify } = useCrm();
  const [buyProduct, setBuyProduct] = useState<Product | null>(null);
  const [qty, setQty] = useState('1');
  const [mode, setMode] = useState<PaymentMode>('UPI');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [callback, setCallback] = useState({ name: user?.fullName ?? '', phone: user?.phone ?? '', courseId: courses[0]?.id ?? '', notes: '' });

  const firstName = (user?.fullName || user?.email || 'there').split(' ')[0];
  const quantity = Number(qty);
  const total = buyProduct && Number.isFinite(quantity) ? buyProduct.price * quantity : 0;

  const submitOrder = async (event: FormEvent) => {
    event.preventDefault();
    if (!buyProduct) return;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > buyProduct.stock) {
      notify(`Choose a quantity between 1 and ${buyProduct.stock}.`, 'warning');
      return;
    }
    if (!user?.phone && phone.replace(/\D/g, '').length < 10) {
      notify('Add a 10-digit phone number so the store can reach you.', 'warning');
      return;
    }
    setBusy(true);
    const order = await createOrder({ customer: '', phone: phone.trim(), productId: buyProduct.id, qty: quantity, paymentMode: mode });
    setBusy(false);
    if (order) {
      notify(`Order ${order.id} confirmed for ${inr(order.amount)}.`);
      setBuyProduct(null);
      setQty('1');
      setMode('UPI');
    }
  };

  const submitCallback = async (event: FormEvent) => {
    event.preventDefault();
    if (!callback.name.trim() || callback.phone.replace(/\D/g, '').length < 10) {
      notify('Enter your name and a 10-digit phone number.', 'warning');
      return;
    }
    setBusy(true);
    const saved = await addEnquiry({
      name: callback.name.trim(),
      phone: callback.phone.trim(),
      courseId: callback.courseId,
      source: 'Website',
      status: 'New',
      followUpAt: null,
      notes: callback.notes.trim(),
      topic: 'Course details',
    });
    setBusy(false);
    if (saved) {
      notify('Thanks! Our counsellor will call you shortly.');
      setCallbackOpen(false);
      setCallback((cur) => ({ ...cur, notes: '' }));
    }
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Client portal"
        title={`Welcome, ${firstName}`}
        subtitle="Browse courses and study material, place an order and track every purchase."
        actions={
          <button type="button" className="btn btn-secondary" onClick={() => setCallbackOpen(true)}>
            <PhoneCall size={16} /> Request a callback
          </button>
        }
      />

      {myStudent && (
        <section className="card storefront-course-card">
          <div className="card-head">
            <div>
              <span className="card-kicker">Your enrolment</span>
              <h2>{courses.find((course) => course.id === myStudent.courseId)?.name ?? 'Enrolled course'}</h2>
            </div>
            <Badge tone={myStudent.status === 'Active' ? 'success' : 'warning'} dot>{myStudent.status}</Badge>
          </div>
          <div className="storefront-facts">
            <div>
              <span><BookOpen size={15} /> Course fee</span>
              <strong>{inr(myStudent.totalFee)}</strong>
            </div>
            <div>
              <span><Wallet size={15} /> Paid</span>
              <strong>{inr(myStudent.paid)}</strong>
            </div>
            <div>
              <span><IndianRupee size={15} /> Balance</span>
              <strong>{inr(myStudent.due)}</strong>
            </div>
            <div>
              <span><CalendarCheck size={15} /> Attendance</span>
              <strong>{myStudent.attendanceRate === null ? '—' : `${myStudent.attendanceRate}%`}</strong>
            </div>
            <div>
              <span><CalendarCheck size={15} /> Admitted on</span>
              <strong>{formatDate(myStudent.admissionDate)}</strong>
            </div>
          </div>
        </section>
      )}

      <section className="storefront-section">
        <div className="section-head">
          <div>
            <span className="card-kicker">Courses</span>
            <h2>Upcoming batches</h2>
          </div>
        </div>
        <div className="storefront-course-grid">
          {courses.map((course) => (
            <article key={course.id} className="card storefront-course">
              <div className="storefront-course-top">
                <span className="course-code">{course.code}</span>
                <Badge tone="info">{course.duration}</Badge>
              </div>
              <h3>{course.name}</h3>
              <p>{course.description}</p>
              <div className="storefront-course-meta">
                <span>Trainer · {course.trainer}</span>
                <span>{course.schedule}</span>
              </div>
              <div className="storefront-course-foot">
                <strong>{inr(course.fee)}</strong>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setCallback((cur) => ({ ...cur, courseId: course.id }));
                    setCallbackOpen(true);
                  }}
                >
                  Enquire
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="storefront-section">
        <div className="section-head">
          <div>
            <span className="card-kicker">Store</span>
            <h2>Study material &amp; course kits</h2>
          </div>
        </div>
        <div className="storefront-product-grid">
          {products.map((product) => (
            <article key={product.id} className="card storefront-product">
              <div className="storefront-product-top">
                <span className={`product-chip tone-${product.accent}`}><ShoppingBag size={15} /></span>
                <Badge tone={product.stock > 0 ? 'success' : 'danger'}>{product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}</Badge>
              </div>
              <h3>{product.name}</h3>
              <p>{product.description}</p>
              <div className="storefront-product-foot">
                <strong>{inr(product.price)}</strong>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={product.stock < 1}
                  onClick={() => { setBuyProduct(product); setQty('1'); }}
                >
                  Buy now
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <Modal
        open={Boolean(buyProduct)}
        onClose={() => setBuyProduct(null)}
        title={buyProduct ? `Order ${buyProduct.name}` : ''}
        description="Stock is reserved as soon as your order is placed."
        size="sm"
      >
        <form className="form-grid" onSubmit={submitOrder}>
          <Field label="Quantity">
            <input
              className="input"
              type="number"
              min={1}
              max={buyProduct?.stock ?? 1}
              value={qty}
              onChange={(event) => setQty(event.target.value)}
              required
            />
          </Field>
          <Field label="Payment mode">
            <select className="input" value={mode} onChange={(event) => setMode(event.target.value as PaymentMode)}>
              {paymentModes.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
          {!user?.phone && (
            <Field label="Contact number" className="span-2">
              <input
                className="input"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                inputMode="tel"
                placeholder="+91 98765 43210"
                required
              />
            </Field>
          )}
          <div className="order-total-card span-2">
            <span>Payable amount</span>
            <strong>{inr(total)}</strong>
          </div>
          <div className="form-actions span-2">
            <button type="button" className="btn btn-ghost" onClick={() => setBuyProduct(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy || (buyProduct?.stock ?? 0) < 1}>
              Place order
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={callbackOpen}
        onClose={() => setCallbackOpen(false)}
        title="Request a callback"
        description="Share your details and the course you are interested in. A counsellor will call you."
        size="md"
      >
        <form className="form-grid" onSubmit={submitCallback}>
          <Field label="Full name">
            <input className="input" value={callback.name} onChange={(event) => setCallback((cur) => ({ ...cur, name: event.target.value }))} required />
          </Field>
          <Field label="Phone">
            <input className="input" value={callback.phone} onChange={(event) => setCallback((cur) => ({ ...cur, phone: event.target.value }))} inputMode="tel" required />
          </Field>
          <Field label="Course" className="span-2">
            <select className="input" value={callback.courseId} onChange={(event) => setCallback((cur) => ({ ...cur, courseId: event.target.value }))}>
              <option value="">General enquiry</option>
              {courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
            </select>
          </Field>
          <Field label="Anything we should know?" className="span-2">
            <textarea className="input" rows={3} value={callback.notes} onChange={(event) => setCallback((cur) => ({ ...cur, notes: event.target.value }))} placeholder="Preferred batch timing, fee structure, etc." />
          </Field>
          <div className="form-actions span-2">
            <button type="button" className="btn btn-ghost" onClick={() => setCallbackOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>Request callback</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
