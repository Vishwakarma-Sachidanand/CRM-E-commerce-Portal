import { useCallback, useEffect, useState } from 'react';
import { LoaderCircle, RefreshCw } from 'lucide-react';
import { cx } from './lib/utils';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CrmProvider, useCrm } from './context/CrmContext';
import { defaultPageForRole, isPageKey, pageLabelForRole, pagesForRole } from './navigation';
import type { PageKey } from './types';
import type { QuickModalType } from './components/modals';
import { QuickModals } from './components/modals';
import { CommandPalette } from './components/CommandPalette';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { ToastViewport } from './components/ui';
import { BootScreen, Login, SetupScreen } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Enquiries } from './pages/Enquiries';
import { Students } from './pages/Students';
import { Courses } from './pages/Courses';
import { Attendance } from './pages/Attendance';
import { Fees } from './pages/Fees';
import { Products } from './pages/Products';
import { Orders } from './pages/Orders';
import { Inventory } from './pages/Inventory';
import { Reports } from './pages/Reports';
import { Assistant } from './pages/Assistant';
import { Users } from './pages/Users';
import { Storefront } from './pages/Storefront';
import { Settings } from './pages/Settings';

function readHash(): PageKey | null {
  const key = window.location.hash.replace(/^#\/?/, '');
  return isPageKey(key) ? key : null;
}

function Shell() {
  const { user } = useAuth();
  const { toasts, dismissToast, loading, error, refresh } = useCrm();
  const role = user?.role ?? 'client';
  const allowed = pagesForRole(role);
  const [page, setPage] = useState<PageKey>(() => {
    const hash = readHash();
    return hash && allowed.includes(hash) ? hash : defaultPageForRole(role);
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickModal, setQuickModal] = useState<QuickModalType | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);

  const navigate = useCallback((next: PageKey) => {
    if (!allowed.includes(next)) return;
    if (window.location.hash !== `#/${next}`) window.location.hash = `/${next}`;
    setPage(next);
    setSidebarOpen(false);
  }, [allowed]);

  useEffect(() => {
    const onHashChange = () => {
      const hash = readHash();
      if (hash && allowed.includes(hash)) {
        setPage(hash);
      } else {
        navigate(defaultPageForRole(role));
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [allowed, navigate, role]);

  useEffect(() => {
    document.title = `${pageLabelForRole(page, role)} · STech AI CRM`;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [page, role]);

  const isStaff = role !== 'client';

  const renderPage = () => {
    switch (page) {
      case 'dashboard':
        return <Dashboard onNavigate={navigate} onQuickAction={(kind) => setQuickModal({ kind })} />;
      case 'enquiries':
        return <Enquiries onNavigate={navigate} />;
      case 'students':
        return <Students />;
      case 'courses':
        return <Courses />;
      case 'attendance':
        return <Attendance />;
      case 'fees':
        return <Fees />;
      case 'products':
        return <Products />;
      case 'orders':
        return <Orders />;
      case 'inventory':
        return <Inventory />;
      case 'reports':
        return <Reports onNavigate={navigate} />;
      case 'assistant':
        return <Assistant onNavigate={navigate} />;
      case 'users':
        return <Users />;
      case 'storefront':
        return <Storefront />;
      case 'settings':
        return <Settings />;
      default:
        return <Dashboard onNavigate={navigate} onQuickAction={(kind) => setQuickModal({ kind })} />;
    }
  };

  if (loading) {
    return (
      <div className="app-loading">
        <LoaderCircle size={20} className="spin" />
        <span>Loading your workspace…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app-loading">
        <div className="card app-loading-card">
          <h2>Could not load the workspace</h2>
          <p>{error}</p>
          <button type="button" className="btn btn-primary" onClick={() => void refresh()}>
            <RefreshCw size={15} /> Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={cx('app-shell', user?.preferences.sidebarCompact && 'sidebar-collapsed')}>
      <Sidebar page={page} onNavigate={navigate} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="app-main">
        <Topbar page={page} onMenu={() => setSidebarOpen(true)} onNavigate={navigate} onOpenCommand={() => setCommandOpen(true)} />
        <main className="app-content" key={page}>
          {renderPage()}
        </main>
      </div>

      {isStaff && <QuickModals modal={quickModal} onClose={() => setQuickModal(null)} />}
      {isStaff && (
        <CommandPalette
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          onNavigate={navigate}
          onQuickAction={(kind) => setQuickModal({ kind })}
        />
      )}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

function Root() {
  const { status } = useAuth();

  if (status === 'loading') return <BootScreen />;
  if (status === 'unconfigured') return <SetupScreen />;
  if (status === 'anonymous') return <Login />;
  return (
    <CrmProvider>
      <Shell />
    </CrmProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Root />
    </AuthProvider>
  );
}
