import { SignJWT, jwtVerify } from 'jose';

const DEV_FALLBACK_SECRET = 'dev-only-insecure-jwt-secret';

/**
 * Resolved lazily so `next build` can run without the secret, while a
 * production server refuses to sign or trust tokens with a public default.
 */
function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET environment variable is required in production');
    }
    return new TextEncoder().encode(DEV_FALLBACK_SECRET);
  }
  return new TextEncoder().encode(secret);
}

export interface JWTPayload {
  userId: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'CASHIER' | 'MANAGER';
}

export async function signJWT(payload: JWTPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(getSecretKey());
}

export async function verifyJWT(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload as unknown as JWTPayload;
  } catch {
    return null;
  }
}
