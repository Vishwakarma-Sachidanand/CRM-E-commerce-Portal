import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  CalendarDays,
  Clock,
  Cloud,
  Code2,
  Database,
  DraftingCompass,
  GraduationCap,
  HardHat,
  Languages,
  Laptop,
  Layers,
  Megaphone,
  Palette,
  Plus,
  Sparkles,
  Table2,
  UserRound,
  Users,
  Wifi,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { Accent, Course } from '../types';
import { Badge, Field, Modal, PageHeader, ProgressBar } from '../components/ui';
import { cx, inr } from '../lib/utils';

const accentCycle: Accent[] = ['cyan', 'amber', 'violet', 'mint', 'blue', 'rose'];

function iconForCourse(name: string): ReactNode {
  const key = name.toLowerCase();
  if (key.includes('excel')) return <Table2 size={21} />;
  if (key.includes('python')) return <Code2 size={21} />;
  if (key.includes('power') || key.includes('analytics')) return <BarChart3 size={21} />;
  if (key.includes('sql')) return <Database size={21} />;
  if (key.includes('computer') || key.includes('fundamental')) return <Laptop size={21} />;
  if (key.includes('artificial') || key.includes('machine learning')) return <Sparkles size={21} />;
  if (key.includes('web') || key.includes('java') || key.includes('testing')) return <Code2 size={21} />;
  if (key.includes('cloud') || key.includes('devops')) return <Cloud size={21} />;
  if (key.includes('hardware') || key.includes('networking')) return <Wifi size={21} />;
  if (key.includes('autocad')) return <DraftingCompass size={21} />;
  if (key.includes('civil') || key.includes('estimation')) return <HardHat size={21} />;
  if (key.includes('tally')) return <Calculator size={21} />;
  if (key.includes('marketing')) return <Megaphone size={21} />;
  if (key.includes('graphic') || key.includes('design')) return <Palette size={21} />;
  if (key.includes('ccc') || key.includes('o level')) return <GraduationCap size={21} />;
  if (key.includes('english') || key.includes('interview')) return <Languages size={21} />;
  return <BookOpen size={21} />;
}

function AddCourseModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { courses, addCourse, notify } = useCrm();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [category, setCategory] = useState('Online Course');
  const [duration, setDuration] = useState('8 weeks');
  const [fee, setFee] = useState('');
  const [seats, setSeats] = useState('30');
  const [trainer, setTrainer] = useState('');
  const [schedule, setSchedule] = useState('Mon · Wed · Fri, 7:00 PM');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (!open) return;
    setName('');
    setCode('');
    setCategory('Online Course');
    setDuration('8 weeks');
    setFee('');
    setSeats('30');
    setTrainer('');
    setSchedule('Mon · Wed · Fri, 7:00 PM');
    setDescription('');
  }, [open]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const feeValue = Number(fee);
    const seatValue = Number(seats);
    if (!name.trim() || !code.trim() || !trainer.trim() || !Number.isFinite(feeValue) || feeValue <= 0 || seatValue < 1) {
      notify('Complete the course name, code, trainer, fee and seats.', 'warning');
      return;
    }
    if (courses.some((course) => course.code.toLowerCase() === code.trim().toLowerCase())) {
      notify(`Course code ${code.trim().toUpperCase()} is already in use.`, 'warning');
      return;
    }
    const created = await addCourse({
      name,
      code,
      category,
      duration: duration.trim() || '6 weeks',
      fee: feeValue,
      seats: seatValue,
      trainer,
      schedule: schedule.trim() || 'Mon · Wed · Fri, 7:00 PM',
      description: description.trim() || 'A practical, cohort-based course designed for real outcomes.',
      accent: accentCycle[courses.length % accentCycle.length],
    });
    if (created) {
      notify(`${name.trim()} is live with its first batch.`);
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add a course" description="A starter batch is created automatically so you can admit students right away." size="lg">
      <form className="form-grid" onSubmit={submit}>
        <Field label="Course name">
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Data Storytelling with Charts" autoFocus required />
        </Field>
        <Field label="Course code">
          <input className="input" value={code} onChange={(event) => setCode(event.target.value)} placeholder="DSC-06" required />
        </Field>
        <Field label="Category">
          <select className="input" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option>Online Course</option>
            <option>IT &amp; Software</option>
            <option>AI &amp; Data Science</option>
            <option>Engineering</option>
            <option>Accounting &amp; Finance</option>
            <option>Design &amp; Marketing</option>
            <option>Foundation</option>
            <option>Workshop</option>
            <option>Recorded Course</option>
          </select>
        </Field>
        <Field label="Duration">
          <input className="input" value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="8 weeks" required />
        </Field>
        <Field label="Course fee (₹)">
          <input className="input" type="number" min={1} step={1} value={fee} onChange={(event) => setFee(event.target.value)} placeholder="4999" required />
        </Field>
        <Field label="Total seats">
          <input className="input" type="number" min={1} step={1} value={seats} onChange={(event) => setSeats(event.target.value)} required />
        </Field>
        <Field label="Lead trainer">
          <input className="input" value={trainer} onChange={(event) => setTrainer(event.target.value)} placeholder="e.g. Ankit Verma" required />
        </Field>
        <Field label="Schedule">
          <input className="input" value={schedule} onChange={(event) => setSchedule(event.target.value)} placeholder="Mon · Wed · Fri, 7:00 PM" />
        </Field>
        <Field label="What students will learn" className="span-2">
          <textarea className="input textarea" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="One honest paragraph about the outcome of this course." />
        </Field>
        <div className="form-actions span-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            <BookOpen size={16} /> Publish course
          </button>
        </div>
      </form>
    </Modal>
  );
}

function AddBatchModal({
  open,
  onClose,
  initialCourseId,
}: {
  open: boolean;
  onClose: () => void;
  initialCourseId?: string;
}) {
  const { courses, addBatch, notify } = useCrm();
  const [courseId, setCourseId] = useState('');
  const [name, setName] = useState('');
  const [days, setDays] = useState('Mon · Wed · Fri');
  const [time, setTime] = useState('7:00 PM');
  const [trainer, setTrainer] = useState('');
  const [capacity, setCapacity] = useState('20');

  useEffect(() => {
    if (!open) return;
    const preferred = initialCourseId && courses.some((course) => course.id === initialCourseId) ? initialCourseId : (courses[0]?.id ?? '');
    const course = courses.find((item) => item.id === preferred);
    setCourseId(preferred);
    setName('');
    setDays('Mon · Wed · Fri');
    setTime('7:00 PM');
    setTrainer(course?.trainer ?? '');
    setCapacity('20');
  }, [open, initialCourseId, courses]);

  const changeCourse = (nextId: string) => {
    setCourseId(nextId);
    const course = courses.find((item) => item.id === nextId);
    if (course) setTrainer(course.trainer);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const seatValue = Number(capacity);
    if (!courseId || !name.trim() || !days.trim() || !time.trim() || !trainer.trim() || seatValue < 1) {
      notify('Add a batch name, schedule, trainer and capacity.', 'warning');
      return;
    }
    if (await addBatch({ courseId, name, days, time, trainer, capacity: seatValue })) {
      notify(`${name.trim()} opened for new admissions.`);
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Open a new batch" description="Add another time slot for an existing course. Students can be admitted to it immediately." size="md">
      <form className="form-grid" onSubmit={submit}>
        <Field label="Course" className="span-2">
          <select className="input" value={courseId} onChange={(event) => changeCourse(event.target.value)} required>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Batch name">
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Excel Weekend B" autoFocus required />
        </Field>
        <Field label="Lead trainer">
          <input className="input" value={trainer} onChange={(event) => setTrainer(event.target.value)} required />
        </Field>
        <Field label="Days">
          <input className="input" value={days} onChange={(event) => setDays(event.target.value)} placeholder="Sat · Sun" required />
        </Field>
        <Field label="Time">
          <input className="input" value={time} onChange={(event) => setTime(event.target.value)} placeholder="11:00 AM" required />
        </Field>
        <Field label="Seat capacity">
          <input className="input" type="number" min={1} step={1} value={capacity} onChange={(event) => setCapacity(event.target.value)} required />
        </Field>
        <div className="form-actions span-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            <Layers size={16} /> Open batch
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function Courses() {
  const { courses, batches, students } = useCrm();
  const [courseModal, setCourseModal] = useState(false);
  const [batchModal, setBatchModal] = useState<{ open: boolean; courseId?: string }>({ open: false });

  const summary = useMemo(() => {
    const activeEnrolments = students.filter((student) => student.status !== 'Completed').length;
    const totalSeats = courses.reduce((total, course) => total + course.seats, 0);
    return {
      courseCount: courses.length,
      batchCount: batches.length,
      totalSeats,
      activeEnrolments,
      fill: totalSeats ? Math.round((activeEnrolments / totalSeats) * 100) : 0,
    };
  }, [courses, batches, students]);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Academy catalogue"
        title="Courses & batches"
        subtitle="Course catalogue, schedules and enrolment levels."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setBatchModal({ open: true })}>
              <Layers size={16} /> New batch
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setCourseModal(true)}>
              <Plus size={17} /> Add course
            </button>
          </>
        }
      />

      <section className="card mini-strip" aria-label="Catalogue summary">
        <div className="mini-strip-item">
          <span className="mini-strip-label">Live courses</span>
          <strong>{summary.courseCount}</strong>
        </div>
        <div className="mini-strip-item">
          <span className="mini-strip-label">Running batches</span>
          <strong>{summary.batchCount}</strong>
        </div>
        <div className="mini-strip-item">
          <span className="mini-strip-label">Seats across courses</span>
          <strong>{summary.totalSeats}</strong>
        </div>
        <div className="mini-strip-item">
          <span className="mini-strip-label">Cohort fill rate</span>
          <strong>{summary.fill}%</strong>
          <span className="mini-strip-sub">{summary.activeEnrolments} active enrolments</span>
        </div>
      </section>

      <section className="course-grid">
        {courses.map((course: Course) => {
          const courseBatches = batches.filter((batch) => batch.courseId === course.id);
          const enrolled = students.filter((student) => student.courseId === course.id && student.status !== 'Completed').length;
          const fill = Math.round((enrolled / Math.max(course.seats, 1)) * 100);
          return (
            <article className={cx('card course-card', `tone-${course.accent}`)} key={course.id}>
              <div className="course-card-top">
                <span className={cx('course-glyph course-glyph-lg', `tone-${course.accent}`)}>{iconForCourse(course.name)}</span>
                <div className="course-card-tags">
                  <span className="code-chip">{course.code}</span>
                  <Badge tone={course.status === 'Active' ? 'success' : 'neutral'} dot>
                    {course.status}
                  </Badge>
                </div>
              </div>
              <div className="course-card-title">
                <span>{course.category}</span>
                <h3>{course.name}</h3>
                <p>{course.description}</p>
              </div>
              <div className="course-meta-grid">
                <span>
                  <Clock size={14} /> {course.duration}
                </span>
                <span>
                  <Users size={14} /> {enrolled} of {course.seats} seats
                </span>
                <span>
                  <UserRound size={14} /> {course.trainer}
                </span>
                <span>
                  <CalendarDays size={14} /> {course.schedule}
                </span>
              </div>
              <div className="course-progress">
                <div className="course-progress-head">
                  <span>Enrolment pace</span>
                  <strong>{fill}%</strong>
                </div>
                <ProgressBar value={fill} tone={course.accent} />
              </div>
              <div className="batch-row">
                {courseBatches.length === 0 ? (
                  <span className="batch-chip muted">No batches yet</span>
                ) : (
                  <>
                    {courseBatches.slice(0, 3).map((batch) => (
                      <span className="batch-chip" key={batch.id} title={`${batch.days}, ${batch.time} · ${batch.trainer}`}>
                        {batch.name}
                      </span>
                    ))}
                    {courseBatches.length > 3 && <span className="batch-chip">+{courseBatches.length - 3}</span>}
                  </>
                )}
              </div>
              <div className="course-card-foot">
                <div>
                  <span>Course fee</span>
                  <strong>{inr(course.fee)}</strong>
                </div>
                <button type="button" className="btn btn-tonal btn-small" onClick={() => setBatchModal({ open: true, courseId: course.id })}>
                  <Plus size={14} /> Add batch
                </button>
              </div>
            </article>
          );
        })}
      </section>

      <AddCourseModal open={courseModal} onClose={() => setCourseModal(false)} />
      <AddBatchModal open={batchModal.open} onClose={() => setBatchModal({ open: false })} initialCourseId={batchModal.courseId} />
    </div>
  );
}
