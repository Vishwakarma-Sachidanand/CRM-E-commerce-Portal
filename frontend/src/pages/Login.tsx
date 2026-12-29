import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  Lock,
  Mail,
  ServerCrash,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark, Field } from '../components/ui';

export function BootScreen() {
  return (
    <div className="auth-boot">
      <LoaderCircle size={22} className="spin" />
      <span>Checking your session…</span>
    </div>
  );
}

export function SetupScreen() {
  return (
    <div className="auth-boot">
      <div className="auth-card card">
        <span className="auth-icon"><ServerCrash size={22} /></span>
        <h2>Connect Supabase to continue</h2>
        <p>
          Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to{' '}
          <code>frontend/.env</code>, then reload this page. The API base URL is read from{' '}
          <code>VITE_API_URL</code> and defaults to <code>/api</code>.
        </p>
      </div>
    </div>
  );
}

export function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setCapsOn(false);
    setError(null);
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email and password to continue.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not sign in. Please try again.');
      setBusy(false);
    }
  };

  const trackCaps = (event: KeyboardEvent<HTMLInputElement>) => {
    setCapsOn(event.getModifierState('CapsLock'));
  };

  return (
    <div className="auth-page">
      <section className="auth-panel">
        <div className="auth-brand">
          <BrandMark size={42} />
          <div>
            <strong>STech AI Coaching Centre</strong>
            <span>Yamuna Vihar, Delhi - 110053 · 9968399778</span>
          </div>
        </div>

        <div className="auth-panel-body">
          <div className="auth-art">
            <span className="auth-art-ring" aria-hidden="true" />
            <span className="auth-art-halo" aria-hidden="true" />
            <img
              className="auth-art-logo"
              src="/stech-hero.png"
              alt="STech AI — Learn Today, Lead Tomorrow"
              width={384}
              height={384}
            />
          </div>
        </div>

        <div className="auth-panel-foot">
          <span>© 2026 STech AI Coaching Centre</span>
          <span className="auth-panel-secure"><Lock size={12} /> Secure sign-in powered by Supabase Auth</span>
        </div>
      </section>

      <section className="auth-form-side">
        <form className="card auth-card" onSubmit={submit} noValidate autoComplete="off">
          <span className="auth-kicker">Welcome back</span>
          <h2>Sign in to your workspace</h2>
          <p className="auth-sub">Use the account your administrator created for you.</p>

          <div className="auth-fields">
            <Field label="Work email">
              <div className="input-with-icon">
                <Mail size={16} />
                <input
                  className="input"
                  type="email"
                  name="stech-signin-email"
                  autoComplete="off"
                  placeholder="you@stechcoaching.in"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={busy}
                  required
                />
              </div>
            </Field>
            <Field
              label="Password"
              hint={capsOn ? 'Caps Lock is on — passwords are case sensitive.' : undefined}
            >
              <div className="input-with-icon">
                <Lock size={16} />
                <input
                  className="input input-has-action"
                  type={showPassword ? 'text' : 'password'}
                  name="stech-signin-password"
                  autoComplete="new-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  onKeyUp={trackCaps}
                  onBlur={() => setCapsOn(false)}
                  disabled={busy}
                  required
                />
                <button
                  type="button"
                  className="input-action"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </Field>
          </div>

          {error && (
            <div className="form-error" role="alert">
              <ShieldCheck size={15} /> {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block auth-submit" disabled={busy}>
            {busy ? (<><LoaderCircle size={16} className="spin" /> Signing in…</>) : (<>Sign in <ArrowRight size={16} /></>)}
          </button>

          <div className="auth-note">
            <ShieldCheck size={16} />
            <span>
              Accounts are issued by the institute office. Forgot your password? Ask an administrator to reset it from
              Users &amp; Roles.
            </span>
          </div>
        </form>
        <p className="auth-foot">STech AI Coaching Centre · Yamuna Vihar, Delhi - 110053</p>
      </section>
    </div>
  );
}
