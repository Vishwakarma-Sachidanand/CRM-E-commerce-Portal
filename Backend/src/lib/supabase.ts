import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';
import { ApiError } from './http.js';

/** Service-role client: bypasses RLS. Only the backend holds this key. */
export const db = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const authClient = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export async function verifyAccessToken(token: string) {
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

interface DbError {
  message: string;
  code?: string;
  details?: string | null;
}

const CHECK_VIOLATION = '23514';
const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';
const NO_DATA = 'P0002';
const RAISE_EXCEPTION = 'P0001';

export function mapDbError(error: DbError, context: string): ApiError {
  const code = error.code ?? '';
  const message = error.message ?? 'Database error';

  if (code === NO_DATA) return new ApiError(404, message || `${context}: record not found`);
  if (code === CHECK_VIOLATION || code === RAISE_EXCEPTION) {
    return new ApiError(422, cleanPgMessage(message));
  }
  if (code === UNIQUE_VIOLATION) {
    return new ApiError(409, `${context}: a record with these details already exists`, error.details);
  }
  if (code === FOREIGN_KEY_VIOLATION) {
    return new ApiError(409, `${context}: this record is referenced by other data`, error.details);
  }
  return new ApiError(500, `${context} failed`, env.isProduction ? undefined : message);
}

function cleanPgMessage(message: string) {
  return message.replace(/^ERROR:\s*/i, '').replace(/\s*\(SQLSTATE.*$/i, '').trim();
}

type QueryResult<T> = PromiseLike<{ data: T | null; error: DbError | null }>;

/** Await a Supabase query and translate any database error into an ApiError. */
export async function run<T>(query: QueryResult<T>, context: string): Promise<T> {
  const { data, error } = await query;
  if (error) throw mapDbError(error, context);
  return data as T;
}
