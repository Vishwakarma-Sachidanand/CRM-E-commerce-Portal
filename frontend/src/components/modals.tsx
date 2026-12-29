import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { GraduationCap, Inbox, Package, ReceiptIndianRupee, ShoppingBag } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { Accent, EnquirySource, EnquiryStatus, PaymentMode, Product, ProductCategory, StudentStatus } from '../types';
import { buildFinance, inr, localISO, nextFollowUpInput } from '../lib/utils';
import { Badge, Field, Modal } from './ui';

const sourceOptions: EnquirySource[] = ['Instagram', 'Referral', 'Website', 'Walk-in', 'WhatsApp', 'Google Ads'];
const enquiryTopics = ['Course details', 'Fee structure', 'Batch timing', 'Demo class', 'Admission process', 'Career guidance', 'Other'];
const enquiryStatusOptions: EnquiryStatus[] = ['New', 'Contacted', 'Follow-up'];
const studentStatusOptions: StudentStatus[] = ['Active', 'On Hold', 'Completed'];
const paymentModes: PaymentMode[] = ['UPI', 'Cash', 'Card', 'Bank Transfer'];
const productCategories: ProductCategory[] = ['Online Course', 'Recorded Course', 'Study Material', 'Books', 'Accessories', 'Digital Product'];

const categoryStyle: Record<ProductCategory, { accent: Accent; icon: string; prefix: string }> = {
  'Online Course': { accent: 'cyan', icon: 'table', prefix: 'DIG' },
  'Recorded Course': { accent: 'blue', icon: 'chart', prefix: 'REC' },
  'Study Material': { accent: 'violet', icon: 'book', prefix: 'NOTE' },
  Books: { accent: 'mint', icon: 'database', prefix: 'BOOK' },
  Accessories: { accent: 'rose', icon: 'laptop', prefix: 'KIT' },
  'Digital Product': { accent: 'amber', icon: 'file', prefix: 'DIG' },
};

export interface QuickModalType {
  kind: 'enquiry' | 'student' | 'payment' | 'product' | 'order';
  studentId?: string;
  productId?: string;
}

export function AddEnquiryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { courses, addEnquiry, notify } = useCrm();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [courseId, setCourseId] = useState('');
  const [source, setSource] = useState<EnquirySource>('Instagram');
  const [status, setStatus] = useState<EnquiryStatus>('New');
  const [followUpAt, setFollowUpAt] = useState(nextFollowUpInput(1));
  const [topic, setTopic] = useState('Course details');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    setName('');
    setPhone('');
    setCourseId(courses[0]?.id ?? '');
    setSource('Instagram');
    setStatus('New');
    setFollowUpAt(nextFollowUpInput(1));
    setTopic('Course details');
    setNotes('');
  }, [open, courses]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || phone.replace(/\D/g, '').length < 10 || !courseId) {
      notify('Add a name, a valid phone number and a course.', 'warning');
      return;
    }
    if (await addEnquiry({ name, phone, courseId, source, status, followUpAt: followUpAt || null, notes, topic })) {
      notify(`Enquiry added for ${name.trim()}.`);
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add an enquiry" description="Capture the lead while the conversation is still fresh." size="md">
      <form className="form-grid" onSubmit={submit}>
        <Field label="Full name">
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Ritu Bansal" autoFocus required />
        </Field>
        <Field label="Phone number">
          <input className="input" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91 98xxx xxxxx" inputMode="tel" required />
        </Field>
        <Field label="Interested in">
          <select className="input" value={courseId} onChange={(event) => setCourseId(event.target.value)} required>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Enquiry about">
          <select className="input" value={topic} onChange={(event) => setTopic(event.target.value)}>
            {enquiryTopics.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </Field>
        <Field label="Lead source">
          <select className="input" value={source} onChange={(event) => setSource(event.target.value as EnquirySource)}>
            {sourceOptions.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </Field>
        <Field label="Follow-up">
          <input className="input" type="date" value={followUpAt} onChange={(event) => setFollowUpAt(event.target.value)} />
        </Field>
        <Field label="Pipeline stage">
          <select className="input" value={status} onChange={(event) => setStatus(event.target.value as EnquiryStatus)}>
            {enquiryStatusOptions.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </Field>
        <Field label="Conversation notes" className="span-2" hint="Keep it short: what do they need, and what is the next step?">
          <textarea className="input textarea" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="e.g. Asked for weekend batch timings and fee breakup." />
        </Field>
        <div className="form-actions span-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            <Inbox size={16} /> Save enquiry
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function AddStudentModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { courses, batches, addStudent, notify } = useCrm();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [courseId, setCourseId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [admissionDate, setAdmissionDate] = useState(localISO());
  const [status, setStatus] = useState<StudentStatus>('Active');
  const [totalFee, setTotalFee] = useState('');

  useEffect(() => {
    if (!open) return;
    const firstCourse = courses[0];
    const firstBatch = batches.find((batch) => batch.courseId === firstCourse?.id);
    setName('');
    setPhone('');
    setEmail('');
    setCourseId(firstCourse?.id ?? '');
    setBatchId(firstBatch?.id ?? '');
    setAdmissionDate(localISO());
    setStatus('Active');
    setTotalFee(firstCourse ? String(firstCourse.fee) : '');
  }, [open, courses, batches]);

  const courseBatches = batches.filter((batch) => batch.courseId === courseId);

  const changeCourse = (nextCourseId: string) => {
    setCourseId(nextCourseId);
    const nextBatch = batches.find((batch) => batch.courseId === nextCourseId);
    setBatchId(nextBatch?.id ?? '');
    const course = courses.find((item) => item.id === nextCourseId);
    if (course) setTotalFee(String(course.fee));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const fee = Number(totalFee);
    if (!name.trim() || phone.replace(/\D/g, '').length < 10 || !courseId || !batchId || !Number.isFinite(fee) || fee < 0) {
      notify('Check the student details, batch and course fee.', 'warning');
      return;
    }
    if (await addStudent({ name, phone, email, courseId, batchId, admissionDate: admissionDate || localISO(), status, totalFee: fee })) {
      notify(`${name.trim()} added to the student register.`);
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="New admission" description="Create the student record. Fee payments can be recorded right after." size="lg">
      <form className="form-grid" onSubmit={submit}>
        <Field label="Full name">
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Ananya Iyer" autoFocus required />
        </Field>
        <Field label="Phone number">
          <input className="input" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91 98xxx xxxxx" inputMode="tel" required />
        </Field>
        <Field label="Email address" hint="Optional, used for receipts and updates.">
          <input className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@email.com" />
        </Field>
        <Field label="Admission date">
          <input className="input" type="date" value={admissionDate} onChange={(event) => setAdmissionDate(event.target.value)} required />
        </Field>
        <Field label="Course">
          <select className="input" value={courseId} onChange={(event) => changeCourse(event.target.value)} required>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Batch">
          <select className="input" value={batchId} onChange={(event) => setBatchId(event.target.value)} required>
            {courseBatches.length === 0 && <option value="">No batch available</option>}
            {courseBatches.map((batch) => (
              <option key={batch.id} value={batch.id}>
                {batch.name} · {batch.days}, {batch.time}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Agreed course fee (₹)">
          <input className="input" type="number" min={0} step={1} value={totalFee} onChange={(event) => setTotalFee(event.target.value)} required />
        </Field>
        <Field label="Enrolment status">
          <select className="input" value={status} onChange={(event) => setStatus(event.target.value as StudentStatus)}>
            {studentStatusOptions.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </Field>
        <div className="form-actions span-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            <GraduationCap size={16} /> Confirm admission
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function RecordPaymentModal({
  open,
  onClose,
  initialStudentId,
}: {
  open: boolean;
  onClose: () => void;
  initialStudentId?: string;
}) {
  const { students, payments, courses, recordPayment, notify } = useCrm();
  const finance = useMemo(() => buildFinance(students, payments), [students, payments]);
  const [studentId, setStudentId] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<PaymentMode>('UPI');
  const [date, setDate] = useState(localISO());
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    const dueStudent = students.find((student) => (finance.get(student.id)?.due ?? 0) > 0);
    const preferred =
      initialStudentId && students.some((student) => student.id === initialStudentId)
        ? initialStudentId
        : (dueStudent?.id ?? students[0]?.id ?? '');
    setStudentId(preferred);
    setAmount(String(finance.get(preferred)?.due ?? ''));
    setMode('UPI');
    setDate(localISO());
    setNote('');
  }, [open, initialStudentId, students, finance]);

  const selected = students.find((student) => student.id === studentId);
  const selectedFinance = studentId ? finance.get(studentId) : undefined;
  const due = selectedFinance?.due ?? 0;
  const course = courses.find((item) => item.id === selected?.courseId);

  const changeStudent = (nextId: string) => {
    setStudentId(nextId);
    setAmount(String(finance.get(nextId)?.due ?? ''));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const value = Number(amount);
    if (!studentId || !Number.isFinite(value) || value <= 0) {
      notify('Enter a valid payment amount.', 'warning');
      return;
    }
    if (value > due) {
      notify(`The amount cannot exceed the outstanding due of ${inr(due)}.`, 'warning');
      return;
    }
    if (await recordPayment({ studentId, amount: value, mode, date: date || localISO(), note })) {
      notify(`${inr(value)} received from ${selected?.name ?? 'student'}.`);
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Record a fee payment" description="The receipt is generated automatically and the student ledger updates instantly." size="md">
      {students.length === 0 ? (
        <p className="muted-copy">Add a student before recording a payment.</p>
      ) : (
        <form className="form-grid" onSubmit={submit}>
          <Field label="Student" className="span-2">
            <select className="input" value={studentId} onChange={(event) => changeStudent(event.target.value)} required>
              {students.map((student) => {
                const studentDue = finance.get(student.id)?.due ?? 0;
                return (
                  <option key={student.id} value={student.id}>
                    {student.name} · {studentDue > 0 ? `${inr(studentDue)} due` : 'Paid in full'}
                  </option>
                );
              })}
            </select>
          </Field>
          {selected && (
            <div className="payment-context span-2">
              <div>
                <span>Course</span>
                <strong>{course?.name ?? '—'}</strong>
              </div>
              <div>
                <span>Agreed fee</span>
                <strong>{inr(selected.totalFee)}</strong>
              </div>
              <div>
                <span>Paid so far</span>
                <strong>{inr(selectedFinance?.paid ?? 0)}</strong>
              </div>
              <div>
                <span>Outstanding</span>
                <strong className={due > 0 ? 'text-warm' : 'text-mint'}>{inr(due)}</strong>
              </div>
            </div>
          )}
          <Field label="Amount received (₹)" hint={due > 0 ? `${inr(due)} is currently outstanding.` : 'This student has no pending dues.'}>
            <input className="input" type="number" min={1} max={due} step={1} value={amount} onChange={(event) => setAmount(event.target.value)} required disabled={due <= 0} />
          </Field>
          <Field label="Payment mode">
            <select className="input" value={mode} onChange={(event) => setMode(event.target.value as PaymentMode)}>
              {paymentModes.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </Field>
          <Field label="Payment date">
            <input className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
          </Field>
          <Field label="Reference / note" hint="Optional">
            <input className="input" value={note} onChange={(event) => setNote(event.target.value)} placeholder="e.g. Second instalment" />
          </Field>
          <div className="form-actions span-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={due <= 0}>
              <ReceiptIndianRupee size={16} /> Record payment
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function ProductFormModal({
  open,
  onClose,
  product,
}: {
  open: boolean;
  onClose: () => void;
  product?: Product | null;
}) {
  const { products, addProduct, updateProduct, notify } = useCrm();
  const editing = Boolean(product);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Online Course');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [sku, setSku] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (!open) return;
    if (product) {
      setName(product.name);
      setCategory(product.category);
      setPrice(String(product.price));
      setStock(String(product.stock));
      setSku(product.sku);
      setDescription(product.description);
    } else {
      setName('');
      setCategory('Online Course');
      setPrice('');
      setStock('');
      setSku('');
      setDescription('');
    }
  }, [open, product]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const priceValue = Number(price);
    const stockValue = Number(stock);
    const style = categoryStyle[category];
    const finalSku = (sku.trim() || `ST-${style.prefix}-${1000 + products.length + 1}`).toUpperCase();
    if (!name.trim() || !Number.isFinite(priceValue) || priceValue <= 0 || !Number.isFinite(stockValue) || stockValue < 0) {
      notify('Add a product name, a valid price and an opening stock.', 'warning');
      return;
    }
    const duplicateSku = products.some((item) => item.sku.toUpperCase() === finalSku && item.id !== product?.id);
    if (duplicateSku) {
      notify(`SKU ${finalSku} is already in use. Choose a unique code.`, 'warning');
      return;
    }
    const payload = {
      name,
      category,
      price: priceValue,
      stock: stockValue,
      sku: finalSku,
      description,
      accent: product?.accent ?? style.accent,
      icon: product?.icon ?? style.icon,
    };
    if (product) {
      if (await updateProduct(product.id, payload)) {
        notify(`${name.trim()} updated in the catalogue.`);
        onClose();
      }
    } else if (await addProduct(payload)) {
      notify(`${name.trim()} added to the store catalogue.`);
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit product' : 'Add a product'}
      description={editing ? 'Update pricing, stock or the way this item appears in the catalogue.' : 'Publish a course, book or kit to your e-commerce catalogue.'}
      size="md"
    >
      <form className="form-grid" onSubmit={submit}>
        <Field label="Product name" className="span-2">
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. SQL Interview Question Bank" autoFocus required />
        </Field>
        <Field label="Category">
          <select className="input" value={category} onChange={(event) => setCategory(event.target.value as ProductCategory)}>
            {productCategories.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </Field>
        <Field label="SKU" hint="Leave blank to auto-generate.">
          <input className="input" value={sku} onChange={(event) => setSku(event.target.value)} placeholder="ST-BOOK-209" />
        </Field>
        <Field label="Price (₹)">
          <input className="input" type="number" min={1} step={1} value={price} onChange={(event) => setPrice(event.target.value)} placeholder="499" required />
        </Field>
        <Field label={editing ? 'Stock on hand' : 'Opening stock'}>
          <input className="input" type="number" min={0} step={1} value={stock} onChange={(event) => setStock(event.target.value)} placeholder="25" required />
        </Field>
        <Field label="Short description" className="span-2">
          <textarea className="input textarea" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="One clear line about what is inside." />
        </Field>
        <div className="form-actions span-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            <Package size={16} /> {editing ? 'Save changes' : 'Publish product'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function CreateOrderModal({
  open,
  onClose,
  initialProductId,
}: {
  open: boolean;
  onClose: () => void;
  initialProductId?: string;
}) {
  const { products, createOrder, notify } = useCrm();
  const available = products.filter((product) => product.stock > 0);
  const [productId, setProductId] = useState('');
  const [customer, setCustomer] = useState('');
  const [phone, setPhone] = useState('');
  const [qty, setQty] = useState('1');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');

  useEffect(() => {
    if (!open) return;
    const preferred = initialProductId && available.some((product) => product.id === initialProductId) ? initialProductId : (available[0]?.id ?? '');
    setProductId(preferred);
    setCustomer('');
    setPhone('');
    setQty('1');
    setPaymentMode('UPI');
  }, [open, initialProductId, products.length]);

  const selected = products.find((product) => product.id === productId);
  const quantity = Number(qty);
  const total = selected && Number.isFinite(quantity) ? selected.price * quantity : 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected || !customer.trim() || phone.replace(/\D/g, '').length < 10) {
      notify('Select a product and add the customer’s name and phone number.', 'warning');
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > selected.stock) {
      notify(`Quantity must be between 1 and ${selected.stock} for this product.`, 'warning');
      return;
    }
    const order = await createOrder({ customer, phone, productId: selected.id, qty: quantity, paymentMode });
    if (!order) return;
    notify(`Order ${order.id} created for ${inr(order.amount)}.`);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Create an order" description="A quick phone or walk-in sale. Stock is reserved as soon as the order is saved." size="md">
      {available.length === 0 ? (
        <p className="muted-copy">Every product is out of stock. Restock an item before creating an order.</p>
      ) : (
        <form className="form-grid" onSubmit={submit}>
          <Field label="Product" className="span-2">
            <select className="input" value={productId} onChange={(event) => setProductId(event.target.value)} required>
              {available.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} · {inr(product.price)} · {product.stock} in stock
                </option>
              ))}
            </select>
          </Field>
          <Field label="Customer name">
            <input className="input" value={customer} onChange={(event) => setCustomer(event.target.value)} placeholder="e.g. Meera Joshi" autoFocus required />
          </Field>
          <Field label="Phone number">
            <input className="input" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91 98xxx xxxxx" inputMode="tel" required />
          </Field>
          <Field label="Quantity" hint={selected ? `${selected.stock} units available.` : undefined}>
            <input className="input" type="number" min={1} max={selected?.stock ?? 1} step={1} value={qty} onChange={(event) => setQty(event.target.value)} required />
          </Field>
          <Field label="Payment mode">
            <select className="input" value={paymentMode} onChange={(event) => setPaymentMode(event.target.value as PaymentMode)}>
              {paymentModes.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </Field>
          {selected && (
            <div className="order-summary span-2">
              <div>
                <span>Order total</span>
                <strong>{inr(total)}</strong>
              </div>
              <Badge tone="success" dot>
                Paid on creation
              </Badge>
            </div>
          )}
          <div className="form-actions span-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              <ShoppingBag size={16} /> Create order
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function QuickModals({ modal, onClose }: { modal: QuickModalType | null; onClose: () => void }) {
  if (!modal) return null;
  if (modal.kind === 'enquiry') return <AddEnquiryModal open onClose={onClose} />;
  if (modal.kind === 'student') return <AddStudentModal open onClose={onClose} />;
  if (modal.kind === 'payment') return <RecordPaymentModal open onClose={onClose} initialStudentId={modal.studentId} />;
  if (modal.kind === 'order') return <CreateOrderModal open onClose={onClose} />;
  return <ProductFormModal open onClose={onClose} />;
}
