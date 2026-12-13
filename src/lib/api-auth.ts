import { NextResponse } from 'next/server';
import { getCurrentUser, type JWTPayload } from './auth';

export type Role = JWTPayload['role'];

/** Roles allowed into back-office pages (mirrors adminOnlyRoutes in the proxy). */
export const MANAGEMENT_ROLES: Role[] = ['ADMIN', 'MANAGER'];

type AuthResult = { ok: true; user: JWTPayload } | { ok: false; response: NextResponse };

/**
 * Guard for API route handlers.
 *
 *   const auth = await requireUser(MANAGEMENT_ROLES);
 *   if (!auth.ok) return auth.response;
 *
 * No roles = any signed-in staff member.
 */
export async function requireUser(roles?: Role[]): Promise<AuthResult> {
  const user = await getCurrentUser().catch(() => null);
  if (!user) {
    return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  if (roles && !roles.includes(user.role)) {
    return { ok: false, response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }
  return { ok: true, user };
}
