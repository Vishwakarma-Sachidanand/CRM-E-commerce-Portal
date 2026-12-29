import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../lib/http.js';
import { mapUser, type ProfileRow, type Role } from '../lib/mappers.js';
import { db, run, verifyAccessToken } from '../lib/supabase.js';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
  isActive: boolean;
  preferences: { hiddenTabs: string[]; sidebarCompact: boolean };
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization ?? '';
    if (!header.toLowerCase().startsWith('bearer ')) {
      throw new ApiError(401, 'Authentication required');
    }
    const token = header.slice(7).trim();
    if (!token) throw new ApiError(401, 'Authentication required');

    const authUser = await verifyAccessToken(token);
    if (!authUser) throw new ApiError(401, 'Your session is invalid or has expired. Please sign in again.');

    const rows = await run<ProfileRow[]>(
      db.from('profiles').select('*').eq('id', authUser.id).limit(1),
      'Load profile',
    );
    const profile = rows[0];
    if (!profile) throw new ApiError(403, 'No profile is linked to this account. Contact an administrator.');
    if (!profile.is_active) throw new ApiError(403, 'This account has been disabled. Contact an administrator.');

    const mapped = mapUser(profile);
    req.user = {
      id: mapped.id,
      email: mapped.email,
      fullName: mapped.fullName,
      phone: mapped.phone,
      role: mapped.role,
      isActive: mapped.isActive,
      preferences: mapped.preferences,
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action'));
    }
    return next();
  };
}

export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new ApiError(401, 'Authentication required');
  return req.user;
}
