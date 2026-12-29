import { useMemo, useState, type FormEvent } from 'react';
import { KeyRound, Plus, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCrm, type UserInput } from '../context/CrmContext';
import { ROLE_LABELS } from '../navigation';
import type { AppUser, UserRole } from '../types';
import { Avatar, Badge, Field, Modal, PageHeader } from '../components/ui';
import { cx, formatDate } from '../lib/utils';

const roles: UserRole[] = ['admin', 'counsellor', 'accounts', 'client'];

const roleDescriptions: Record<UserRole, string> = {
  admin: 'Full access, including users, settings and backups',
  counsellor: 'Enquiries, students, batches, attendance and fees',
  accounts: 'Fees, products, inventory, orders and reports',
  client: 'Storefront purchases and their own orders',
};

const emptyForm: UserInput = { fullName: '', email: '', password: '', role: 'counsellor', phone: '' };

export function Users() {
  const { user: currentUser, refreshUser } = useAuth();
  const { users, createUser, updateUser, deleteUser, notify } = useCrm();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState<UserInput>(emptyForm);
  const [busy, setBusy] = useState(false);
  const [passwordFor, setPasswordFor] = useState<AppUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [deleteFor, setDeleteFor] = useState<AppUser | null>(null);

  const summary = useMemo(() => ({
    total: users.length,
    active: users.filter((item) => item.isActive).length,
    staff: users.filter((item) => item.role !== 'client').length,
    clients: users.filter((item) => item.role === 'client').length,
  }), [users]);

  const submitNewUser = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.fullName.trim() || !form.email.trim() || form.password.length < 8) {
      notify('Enter a name, email and a password of at least 8 characters.', 'warning');
      return;
    }
    setBusy(true);
    const created = await createUser({
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      password: form.password,
      role: form.role,
      phone: form.phone.trim(),
    });
    setBusy(false);
    if (created) {
      notify(`${form.role === 'client' ? 'Client' : ROLE_LABELS[form.role]} account created for ${form.email.trim()}.`);
      setForm(emptyForm);
      setAddOpen(false);
    }
  };

  const changeRole = async (target: AppUser, role: UserRole) => {
    if (target.id === currentUser?.id) {
      notify('You cannot change your own role.', 'warning');
      return;
    }
    const updated = await updateUser(target.id, { role });
    if (updated) notify(`${target.fullName} is now ${ROLE_LABELS[role]}.`, 'info');
  };

  const toggleActive = async (target: AppUser) => {
    if (target.id === currentUser?.id) {
      notify('You cannot deactivate your own account.', 'warning');
      return;
    }
    const updated = await updateUser(target.id, { isActive: !target.isActive });
    if (updated) notify(`${target.fullName} has been ${target.isActive ? 'deactivated' : 'reactivated'}.`, 'info');
  };

  const submitPassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!passwordFor) return;
    if (newPassword.length < 8) {
      notify('Password must be at least 8 characters.', 'warning');
      return;
    }
    setBusy(true);
    const updated = await updateUser(passwordFor.id, { password: newPassword });
    setBusy(false);
    if (updated) {
      if (passwordFor.id === currentUser?.id) void refreshUser();
      notify(`Password updated for ${passwordFor.fullName}.`);
      setPasswordFor(null);
      setNewPassword('');
    }
  };

  const confirmDelete = async () => {
    if (!deleteFor) return;
    const removed = await deleteUser(deleteFor.id);
    if (removed) notify(`${deleteFor.fullName}'s account was removed.`, 'info');
    setDeleteFor(null);
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Administration"
        title="Users & roles"
        subtitle="Create accounts for your team and clients, and control what each role can open."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setAddOpen(true)}>
            <UserPlus size={17} /> Add user
          </button>
        }
      />

      <div className="user-summary">
        <div className="card user-stat">
          <span className="user-stat-label">Total accounts</span>
          <strong>{summary.total}</strong>
          <span className="user-stat-meta">{summary.active} active</span>
        </div>
        <div className="card user-stat">
          <span className="user-stat-label">Staff accounts</span>
          <strong>{summary.staff}</strong>
          <span className="user-stat-meta">Admins, counsellors, accounts</span>
        </div>
        <div className="card user-stat">
          <span className="user-stat-label">Client accounts</span>
          <strong>{summary.clients}</strong>
          <span className="user-stat-meta">Storefront access</span>
        </div>
      </div>

      <section className="card users-card">
        <div className="card-head">
          <div>
            <span className="card-kicker">Access control</span>
            <h2>Accounts</h2>
          </div>
          <Badge tone="info"><ShieldCheck size={13} /> Role-based access</Badge>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Role</th>
                <th>Status</th>
                <th>Added</th>
                <th className="align-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((member) => {
                const isSelf = member.id === currentUser?.id;
                return (
                  <tr key={member.id}>
                    <td>
                      <div className="user-cell">
                        <Avatar name={member.fullName || member.email} size="sm" />
                        <div>
                          <strong>{member.fullName || 'Unnamed account'}{isSelf && <span className="you-tag">You</span>}</strong>
                          <span>{member.email}{member.phone ? ` · ${member.phone}` : ''}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <select
                        className="input input-sm"
                        value={member.role}
                        onChange={(event) => void changeRole(member, event.target.value as UserRole)}
                        disabled={isSelf}
                        aria-label={`Role for ${member.fullName}`}
                      >
                        {roles.map((role) => (
                          <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={cx('status-toggle', member.isActive && 'on')}
                        onClick={() => void toggleActive(member)}
                        disabled={isSelf}
                      >
                        {member.isActive ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td className="muted-cell">{formatDate(member.createdAt)}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          title="Reset password"
                          aria-label={`Reset password for ${member.fullName}`}
                          onClick={() => { setPasswordFor(member); setNewPassword(''); }}
                        >
                          <KeyRound size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-danger"
                          title="Delete account"
                          aria-label={`Delete ${member.fullName}`}
                          disabled={isSelf}
                          onClick={() => setDeleteFor(member)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="role-legend">
          {roles.map((role) => (
            <div key={role} className="role-legend-item">
              <strong>{ROLE_LABELS[role]}</strong>
              <span>{roleDescriptions[role]}</span>
            </div>
          ))}
        </div>
      </section>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add a user"
        description="The person can sign in immediately with this email and password."
        size="md"
      >
        <form className="form-grid" onSubmit={submitNewUser}>
          <Field label="Full name">
            <input className="input" value={form.fullName} onChange={(event) => setForm((cur) => ({ ...cur, fullName: event.target.value }))} required />
          </Field>
          <Field label="Phone">
            <input className="input" value={form.phone} onChange={(event) => setForm((cur) => ({ ...cur, phone: event.target.value }))} inputMode="tel" placeholder="+91 …" />
          </Field>
          <Field label="Email">
            <input className="input" type="email" value={form.email} onChange={(event) => setForm((cur) => ({ ...cur, email: event.target.value }))} required />
          </Field>
          <Field label="Temporary password">
            <input className="input" type="text" value={form.password} onChange={(event) => setForm((cur) => ({ ...cur, password: event.target.value }))} placeholder="At least 8 characters" minLength={8} required />
          </Field>
          <Field label="Role" className="span-2">
            <select className="input" value={form.role} onChange={(event) => setForm((cur) => ({ ...cur, role: event.target.value as UserRole }))}>
              {roles.map((role) => (
                <option key={role} value={role}>{ROLE_LABELS[role]} — {roleDescriptions[role]}</option>
              ))}
            </select>
          </Field>
          <div className="form-actions span-2">
            <button type="button" className="btn btn-ghost" onClick={() => setAddOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Plus size={16} /> Create account
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(passwordFor)}
        onClose={() => setPasswordFor(null)}
        title="Reset password"
        description={passwordFor ? `Set a new password for ${passwordFor.fullName || passwordFor.email}.` : ''}
        size="sm"
      >
        <form onSubmit={submitPassword}>
          <Field label="New password">
            <input
              className="input"
              type="text"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="At least 8 characters"
              minLength={8}
              required
            />
          </Field>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setPasswordFor(null)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>Update password</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteFor)}
        onClose={() => setDeleteFor(null)}
        title="Delete this account?"
        description={deleteFor ? `${deleteFor.fullName || deleteFor.email} will lose access immediately. This cannot be undone.` : ''}
        size="sm"
      >
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setDeleteFor(null)}>Keep account</button>
          <button type="button" className="btn btn-danger" onClick={() => void confirmDelete()}>
            <Trash2 size={15} /> Delete account
          </button>
        </div>
      </Modal>
    </div>
  );
}
