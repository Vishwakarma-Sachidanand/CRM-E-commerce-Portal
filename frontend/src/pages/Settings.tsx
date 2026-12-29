import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import {
  Bell,
  Building2,
  Database,
  Download,
  HardDrive,
  LogOut,
  MapPin,
  PanelLeft,
  Phone,
  RotateCcw,
  Save,
  ShieldCheck,
  Upload,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCrm } from '../context/CrmContext';
import { navGroupsForRole, ROLE_LABELS } from '../navigation';
import type { CrmState, PageKey, Settings as SettingsType } from '../types';
import { Avatar, Badge, Field, Modal, PageHeader } from '../components/ui';
import { cx } from '../lib/utils';

function SettingToggle({
  checked,
  onChange,
  label,
  description,
  icon,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description: string;
  icon: ReactNode;
}) {
  return (
    <div className="setting-row">
      <span className="setting-icon">{icon}</span>
      <div className="setting-copy">
        <strong>{label}</strong>
        <p>{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={cx('switch', checked && 'on')}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}

export function Settings() {
  const crm = useCrm();
  const { user, signOut } = useAuth();
  const { settings, updateSettings, resetData, importData, notify } = crm;
  const [form, setForm] = useState<SettingsType>(settings);
  const [resetOpen, setResetOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);
  const role = user?.role ?? 'client';
  const isAdmin = role === 'admin';
  const isClient = role === 'client';
  const hiddenTabs = settings.hiddenTabs ?? [];
  const visibleTabs = useMemo(
    () => navGroupsForRole(role).flatMap((group) => group.items.map((item) => ({ ...item, group: group.label }))).filter((item) => !hiddenTabs.includes(item.key)),
    [role, hiddenTabs],
  );
  const availableTabs = useMemo(
    () => navGroupsForRole(role).flatMap((group) => group.items.map((item) => ({ ...item, group: group.label }))),
    [role],
  );

  const toggleNavTab = async (key: PageKey) => {
    const isHidden = hiddenTabs.includes(key);
    if (!isHidden && visibleTabs.length <= 1) {
      notify('Keep at least one sidebar tab visible.', 'warning');
      return;
    }
    const next = isHidden ? hiddenTabs.filter((item) => item !== key) : [...hiddenTabs, key];
    await updateSettings({ hiddenTabs: next });
  };

  const showAllTabs = async () => {
    if (await updateSettings({ hiddenTabs: [] })) {
      notify('All sidebar tabs are visible again.', 'info');
    }
  };

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const counts = useMemo(() => ({
    students: crm.students.length,
    courses: crm.courses.length,
    enquiries: crm.enquiries.length,
    payments: crm.payments.length,
    products: crm.products.length,
    orders: crm.orders.length,
  }), [crm.students, crm.courses, crm.enquiries, crm.payments, crm.products, crm.orders]);

  const dirty = useMemo(
    () =>
      form.instituteName !== settings.instituteName ||
      form.adminName !== settings.adminName ||
      form.adminRole !== settings.adminRole ||
      form.phone !== settings.phone ||
      form.address !== settings.address,
    [form, settings],
  );

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.instituteName.trim() || !form.adminName.trim() || !form.phone.trim() || !form.address.trim()) {
      notify('Institute name, admin name, phone and address are required.', 'warning');
      return;
    }
    setBusy(true);
    const saved = await updateSettings({
      instituteName: form.instituteName.trim(),
      adminName: form.adminName.trim(),
      adminRole: form.adminRole.trim() || 'Administrator',
      phone: form.phone.trim(),
      address: form.address.trim(),
    });
    setBusy(false);
    if (saved) notify('Institute profile saved.');
  };

  const exportData = () => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      students: crm.students,
      courses: crm.courses,
      batches: crm.batches,
      enquiries: crm.enquiries,
      attendance: crm.attendance,
      payments: crm.payments,
      products: crm.products,
      orders: crm.orders,
      activities: crm.activities,
      settings: crm.settings,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stech-crm-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('CRM data exported as a JSON backup.');
  };

  const confirmReset = async () => {
    setBusy(true);
    const done = await resetData();
    setBusy(false);
    setResetOpen(false);
    if (done) notify('Workspace restored to the original demo data.', 'info');
  };

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 4_000_000) {
      notify('That backup is over 4 MB. Choose a smaller STech AI JSON export.', 'warning');
      return;
    }
    try {
      const parsed = JSON.parse(await file.text()) as Partial<CrmState>;
      const valid =
        parsed &&
        Array.isArray(parsed.courses) &&
        Array.isArray(parsed.products) &&
        Array.isArray(parsed.students) &&
        Array.isArray(parsed.orders);
      if (!valid) throw new Error('Invalid backup structure');
      setBusy(true);
      const done = await importData({
        students: parsed.students ?? [],
        courses: parsed.courses ?? [],
        batches: parsed.batches ?? [],
        enquiries: parsed.enquiries ?? [],
        attendance: parsed.attendance ?? {},
        payments: parsed.payments ?? [],
        products: parsed.products ?? [],
        orders: parsed.orders ?? [],
        activities: parsed.activities ?? [],
        users: [],
        myStudent: null,
        settings,
      });
      setBusy(false);
      if (done) notify('Backup restored. Your workspace has been updated.');
    } catch {
      notify('That file could not be imported. Choose a valid STech AI JSON backup.', 'warning');
    }
  };

  if (isClient) {
    return (
      <div className="page">
        <PageHeader
          eyebrow="Client portal"
          title="My account"
          subtitle="Your sign-in details and the institute's contact information."
        />
        <div className="settings-grid">
          <div className="settings-main">
            <section className="card">
              <div className="card-head">
                <div>
                  <span className="card-kicker">Profile</span>
                  <h2>Account details</h2>
                </div>
                <Badge tone="info">{ROLE_LABELS[role]}</Badge>
              </div>
              <div className="profile-preview">
                <Avatar name={user?.fullName || user?.email || 'Client'} size="lg" />
                <div>
                  <strong>{user?.fullName || 'Client account'}</strong>
                  <span>{user?.email}</span>
                </div>
                {user?.phone && (
                  <span className="profile-preview-meta">
                    <Phone size={14} /> {user.phone}
                  </span>
                )}
              </div>
              <p className="data-copy">Need a change to your name, phone or password? Contact the institute office and they can update it from Users &amp; Roles.</p>
              <div className="data-actions">
                <button type="button" className="btn btn-secondary" onClick={() => void signOut()}>
                  <LogOut size={16} /> Sign out
                </button>
              </div>
            </section>
          </div>

          <aside className="settings-side">
            <section className="card about-card">
              <span className="card-kicker">Institute</span>
              <h2>{settings.instituteName}</h2>
              <div className="about-contact">
                <span><Phone size={14} /> {settings.phone}</span>
                <span><MapPin size={14} /> {settings.address}</span>
              </div>
            </section>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Workspace preferences"
        title="Settings"
        subtitle="Institute profile, sidebar tabs, notifications and workspace data."
      />

      <div className="settings-grid">
        <div className="settings-main">
          <section className="card">
            <div className="card-head">
              <div>
                <span className="card-kicker">Identity</span>
                <h2>Institute &amp; admin profile</h2>
              </div>
              <Badge tone="success" dot>
                Connected workspace
              </Badge>
            </div>

            <div className="profile-preview">
              <Avatar name={form.adminName || settings.adminName} size="lg" />
              <div>
                <strong>{form.adminName || 'Admin name'}</strong>
                <span>{form.adminRole || 'Administrator'} · {form.instituteName || 'STech AI Coaching Centre'}</span>
              </div>
              <span className="profile-preview-meta">
                <MapPin size={14} /> {form.address || 'Add campus address'}
              </span>
            </div>

            <form className="form-grid settings-form" onSubmit={saveProfile}>
              <Field label="Institute name">
                <input
                  className="input"
                  value={form.instituteName}
                  onChange={(event) => setForm((current) => ({ ...current, instituteName: event.target.value }))}
                  disabled={!isAdmin}
                  required
                />
              </Field>
              <Field label="Admin name">
                <input
                  className="input"
                  value={form.adminName}
                  onChange={(event) => setForm((current) => ({ ...current, adminName: event.target.value }))}
                  disabled={!isAdmin}
                  required
                />
              </Field>
              <Field label="Role">
                <input
                  className="input"
                  value={form.adminRole}
                  onChange={(event) => setForm((current) => ({ ...current, adminRole: event.target.value }))}
                  placeholder="Administrator"
                  disabled={!isAdmin}
                />
              </Field>
              <Field label="Contact number">
                <input
                  className="input"
                  value={form.phone}
                  onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                  inputMode="tel"
                  disabled={!isAdmin}
                  required
                />
              </Field>
              <Field label="Campus address" className="span-2">
                <input
                  className="input"
                  value={form.address}
                  onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                  disabled={!isAdmin}
                  required
                />
              </Field>
              <div className="form-actions span-2">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setForm(settings)}
                  disabled={!dirty || busy}
                >
                  Discard
                </button>
                <button type="submit" className="btn btn-primary" disabled={!dirty || !isAdmin || busy}>
                  <Save size={16} /> Save profile
                </button>
              </div>
            </form>
            {!isAdmin && <p className="settings-note">Institute details are managed by an administrator.</p>}
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <span className="card-kicker">Navigation</span>
                <h2>Sidebar tabs</h2>
              </div>
              <div className="sidebar-layout-actions">
                <Badge tone="info">{visibleTabs.length} of {availableTabs.length} visible</Badge>
                <button type="button" className="link-btn" onClick={() => void showAllTabs()} disabled={hiddenTabs.length === 0}>
                  Show all
                </button>
              </div>
            </div>
            <p className="sidebar-tabs-intro">Choose which tabs appear in your sidebar. This preference is saved to your account and follows you across devices.</p>
            <div className="sidebar-tab-grid">
              {availableTabs.map((item) => {
                const Icon = item.icon;
                const visible = !hiddenTabs.includes(item.key);
                return (
                  <button
                    type="button"
                    key={item.key}
                    className={cx('sidebar-tab-toggle', visible && 'on')}
                    role="switch"
                    aria-checked={visible}
                    aria-label={`${visible ? 'Hide' : 'Show'} ${item.label} tab`}
                    onClick={() => void toggleNavTab(item.key)}
                  >
                    <span className="sidebar-tab-icon">
                      <Icon size={16} />
                    </span>
                    <span className="sidebar-tab-copy">
                      <strong>{item.label}</strong>
                      <small>{item.group}</small>
                    </span>
                    <span className="switch-mini" aria-hidden="true">
                      <span />
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="sidebar-compact-row">
              <SettingToggle
                checked={settings.sidebarCompact}
                onChange={(checked) => void updateSettings({ sidebarCompact: checked })}
                label="Compact sidebar on desktop"
                description="Collapse the sidebar to icons for more room. You can also switch this from the top bar."
                icon={<PanelLeft size={17} />}
              />
            </div>
          </section>

          {isAdmin && (
            <section className="card">
              <div className="card-head">
                <div>
                  <span className="card-kicker">Alerts</span>
                  <h2>Notification preferences</h2>
                </div>
                <Badge tone="info">Saved to workspace</Badge>
              </div>
              <div className="settings-list">
                <SettingToggle
                  checked={form.emailNotifications}
                  onChange={(checked) => void updateSettings({ emailNotifications: checked })}
                  label="Admission updates"
                  description="A heads-up whenever a new enquiry or admission needs attention."
                  icon={<Bell size={17} />}
                />
                <SettingToggle
                  checked={form.paymentAlerts}
                  onChange={(checked) => void updateSettings({ paymentAlerts: checked })}
                  label="Payment alerts"
                  description="Flag fee collections and large outstanding balances in the signal panel."
                  icon={<ShieldCheck size={17} />}
                />
                <SettingToggle
                  checked={form.lowStockAlerts}
                  onChange={(checked) => void updateSettings({ lowStockAlerts: checked })}
                  label="Low-stock alerts"
                  description={`Surface products at or below ${settings.lowStockThreshold ?? 15} units before they sell out.`}
                  icon={<Database size={17} />}
                />
                <SettingToggle
                  checked={form.weeklyDigest}
                  onChange={(checked) => void updateSettings({ weeklyDigest: checked })}
                  label="Weekly digest"
                  description="Keep a weekly summary preference ready for when backend email is connected."
                  icon={<UserRound size={17} />}
                />
              </div>
              <p className="settings-note">These switches are stored with the institute settings row in Supabase. Email delivery is not wired to a provider yet.</p>
            </section>
          )}
        </div>

        <aside className="settings-side">
          <section className="card data-card">
            <div className="card-head">
              <div>
                <span className="card-kicker">Database</span>
                <h2>Workspace data</h2>
              </div>
            </div>
            <div className="storage-meter">
              <span className="storage-icon">
                <HardDrive size={20} />
              </span>
              <div>
                <strong>{counts.students + counts.enquiries + counts.orders} records</strong>
                <span>Stored in Supabase Postgres</span>
              </div>
            </div>
            <p className="data-copy">
              Students, fees, inventory and orders are persisted in the database and secured with row level security. Export a snapshot any time or restore from a previous file.
            </p>
            <div className="data-actions">
              <button type="button" className="btn btn-secondary" onClick={exportData}>
                <Download size={16} /> Export backup
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => importInputRef.current?.click()} disabled={busy}>
                <Upload size={16} /> Restore backup
              </button>
              <input ref={importInputRef} type="file" accept=".json,application/json" className="visually-hidden" onChange={handleImport} aria-label="Import CRM backup JSON" />
              {isAdmin && (
                <button type="button" className="btn btn-danger-ghost" onClick={() => setResetOpen(true)}>
                  <RotateCcw size={15} /> Reset workspace
                </button>
              )}
            </div>
            <p className="data-hint">
              <ShieldCheck size={14} /> Signed in as {user?.fullName || user?.email} · {ROLE_LABELS[role]}
            </p>
            <div className="data-actions">
              <button type="button" className="btn btn-ghost" onClick={() => void signOut()}>
                <LogOut size={15} /> Sign out
              </button>
            </div>
          </section>

          <section className="card about-card">
            <span className="card-kicker">About this build</span>
            <h2>STech AI CRM · 2.0</h2>
            <div className="about-rows">
              <div>
                <span>Product</span>
                <strong>STech AI · Coaching Centre CRM</strong>
              </div>
              <div>
                <span>Frontend</span>
                <strong>React · TypeScript · Vite</strong>
              </div>
              <div>
                <span>Backend</span>
                <strong>Node.js · Express · TypeScript</strong>
              </div>
              <div>
                <span>Database</span>
                <strong>Supabase Postgres · Auth · RLS</strong>
              </div>
              <div>
                <span>Records</span>
                <strong>{counts.students} students · {counts.payments} receipts · {counts.orders} orders</strong>
              </div>
            </div>
            <div className="about-mark">
              <Building2 size={16} />
              <span>Coaching centre CRM · connected workspace</span>
            </div>
            <div className="about-contact">
              <span><Phone size={14} /> {settings.phone}</span>
              <span><MapPin size={14} /> {settings.address}</span>
            </div>
          </section>
        </aside>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset the workspace?"
        description="This replaces every student, payment, product and order with the original demo data. It cannot be undone."
        size="sm"
      >
        <div className="reset-confirm">
          <div className="reset-warning">
            <RotateCcw size={17} />
            <p>Export a backup first if you want to keep your current records.</p>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setResetOpen(false)}>
              Keep my data
            </button>
            <button type="button" className="btn btn-danger" onClick={() => void confirmReset()} disabled={busy}>
              <RotateCcw size={15} /> Reset workspace
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
