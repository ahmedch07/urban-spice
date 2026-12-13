import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { JWTPayload } from '@/lib/jwt';

// Plain swappable stub (not vi.fn): vi.fn tracks settled results on a derived
// promise, which surfaces a rejected lookup as an unhandled rejection.
let session: () => Promise<JWTPayload | null> = async () => null;
vi.mock('@/lib/auth', () => ({ getCurrentUser: () => session() }));

const { requireUser, MANAGEMENT_ROLES } = await import('@/lib/api-auth');

const cashier: JWTPayload = { userId: '1', name: 'C', email: 'c@x.com', role: 'CASHIER' };
const admin: JWTPayload = { ...cashier, role: 'ADMIN' };

describe('requireUser', () => {
  beforeEach(() => {
    session = async () => null;
  });

  it('returns 401 when nobody is signed in', async () => {
    session = async () => null;
    const result = await requireUser();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(401);
  });

  it('treats a failing session lookup as signed out', async () => {
    session = () => Promise.reject(new Error('bad cookie'));
    const result = await requireUser();
    expect(result.ok).toBe(false);
  });

  it('lets any staff member through when no roles are given', async () => {
    session = async () => cashier;
    const result = await requireUser();
    expect(result).toEqual({ ok: true, user: cashier });
  });

  it('returns 403 when the role is not allowed', async () => {
    session = async () => cashier;
    const result = await requireUser(MANAGEMENT_ROLES);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(403);
  });

  it('allows management roles', async () => {
    session = async () => admin;
    expect((await requireUser(MANAGEMENT_ROLES)).ok).toBe(true);
  });
});
