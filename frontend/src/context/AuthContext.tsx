import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { apiFetch, errorMessage } from '../lib/api';
import { isAuthConfigured, supabase } from '../lib/supabase';
import type { AppUser } from '../types';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous' | 'unconfigured';

interface AuthContextValue {
  status: AuthStatus;
  user: AppUser | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  reload: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(isAuthConfigured ? 'loading' : 'unconfigured');
  const [user, setUser] = useState<AppUser | null>(null);

  const loadUser = useCallback(async () => {
    try {
      const { user: profile } = await apiFetch<{ user: AppUser }>('/auth/me');
      setUser(profile);
      setStatus('authenticated');
    } catch (error) {
      setUser(null);
      setStatus('anonymous');
      if (supabase) await supabase.auth.signOut().catch(() => undefined);
      throw error;
    }
  }, []);

  const bootstrap = useCallback(async () => {
    if (!supabase) {
      setStatus('unconfigured');
      return;
    }
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        setUser(null);
        setStatus('anonymous');
        return;
      }
      await loadUser();
    } catch {
      setUser(null);
      setStatus('anonymous');
    }
  }, [loadUser]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (!supabase) return undefined;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setStatus('anonymous');
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) {
      throw new Error(error.message.toLowerCase().includes('invalid')
        ? 'Email or password is incorrect.'
        : error.message);
    }
    await loadUser();
  }, [loadUser]);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setUser(null);
    setStatus('anonymous');
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    status,
    user,
    signIn,
    signOut,
    refreshUser: loadUser,
    reload: bootstrap,
  }), [status, user, signIn, signOut, loadUser, bootstrap]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

export { errorMessage };
