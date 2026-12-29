import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const SESSION_KEY = 'stech-crm-auth';

if (typeof window !== 'undefined') {
  window.localStorage.removeItem(SESSION_KEY);
}

export const isAuthConfigured = Boolean(url && anonKey);

export const supabase = isAuthConfigured
  ? createClient(url as string, anonKey as string, {
      auth: { persistSession: false, autoRefreshToken: true, storageKey: SESSION_KEY },
    })
  : null;
