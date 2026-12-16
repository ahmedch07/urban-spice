import { NextResponse } from 'next/server';
import { collection, fromDb, newDoc } from '@/lib/db';
import { verifyPassword, signJWT } from '@/lib/auth';
import { clientIp } from '@/lib/rate-limit';
import { sharedRateLimit } from '@/lib/shared-rate-limit';
import { z } from 'zod';
import { parseBody } from '@/lib/validation';
import { whenMissing } from '@/lib/schemas/fields';
import { logger } from '@/lib/logger';

const REQUIRED = 'Email and password are required';
const loginSchema = z.object({
  email: z.string(whenMissing(REQUIRED)).trim().min(1, REQUIRED).max(254),
  password: z.string(whenMissing(REQUIRED)).min(1, REQUIRED).max(200),
  // Absent (null) on plain /login, where staff land when their session ends.
  expectedRole: z.string().nullish(),
});

export const dynamic = 'force-dynamic';

const INVALID_CREDENTIALS = 'Invalid email or password.';

export async function POST(request: Request) {
  // 10 attempts per IP per 15 minutes slows password guessing.
  const limit = await sharedRateLimit(`login:${clientIp(request)}`, 10, 15 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many sign-in attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
    );
  }

  try {
    const parsed = await parseBody(request, loginSchema);
    if (!parsed.ok) return parsed.response;
    const { email, password, expectedRole } = parsed.data;

    const users = await collection('User');
    const found = await users.findOne({ email: email.toLowerCase().trim() });
    const user = found ? fromDb('User', found) : null;

    // Same answer for unknown email and wrong password, so accounts can't be enumerated.
    const isValid = user ? await verifyPassword(password, user.password) : false;
    if (!user || !isValid) {
      return NextResponse.json({ error: INVALID_CREDENTIALS }, { status: 401 });
    }

    if (!user.active) {
      return NextResponse.json(
        { error: 'This account has been deactivated. Please contact Admin.' },
        { status: 401 },
      );
    }

    if (expectedRole === 'ADMIN' && user.role !== 'ADMIN' && user.role !== 'MANAGER') {
      return NextResponse.json(
        { error: 'This sign-in is restricted to Admin accounts.' },
        { status: 403 },
      );
    }
    if (
      expectedRole === 'CASHIER' &&
      user.role !== 'CASHIER' &&
      user.role !== 'ADMIN' &&
      user.role !== 'MANAGER'
    ) {
      return NextResponse.json(
        { error: 'This sign-in is restricted to Cashier accounts.' },
        { status: 403 },
      );
    }

    const token = await signJWT({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role as 'ADMIN' | 'CASHIER' | 'MANAGER',
    });

    // Create Audit Log safely
    try {
      const auditLogs = await collection('AuditLog');
      await auditLogs.insertOne(
        newDoc('AuditLog', {
          userId: user.id,
          userName: user.name,
          action: 'USER_LOGIN',
          details: `User ${user.name} (${user.role}) logged in successfully.`,
        }),
      );
    } catch (auditError) {
      logger.warn('Audit log creation failed/skipped', auditError);
    }

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });

    response.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 86400, // 24 hours
      path: '/',
    });

    return response;
  } catch (error) {
    logger.error('Login error details', error);
    return NextResponse.json(
      { error: 'Internal server error during authentication' },
      { status: 500 },
    );
  }
}
