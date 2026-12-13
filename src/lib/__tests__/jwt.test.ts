import { afterEach, describe, expect, it, vi } from 'vitest';
import { signJWT, verifyJWT, type JWTPayload } from '@/lib/jwt';

const payload: JWTPayload = { userId: 'u1', name: 'Ali', email: 'ali@x.com', role: 'MANAGER' };

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('jwt', () => {
  it('round-trips a signed token', async () => {
    vi.stubEnv('JWT_SECRET', 'test-secret');
    const token = await signJWT(payload);
    expect(await verifyJWT(token)).toMatchObject(payload);
  });

  it('rejects a token signed with another secret', async () => {
    vi.stubEnv('JWT_SECRET', 'secret-a');
    const token = await signJWT(payload);
    vi.stubEnv('JWT_SECRET', 'secret-b');
    expect(await verifyJWT(token)).toBeNull();
  });

  it('rejects garbage', async () => {
    expect(await verifyJWT('not-a-token')).toBeNull();
  });

  it('refuses to sign in production without a secret', async () => {
    vi.stubEnv('JWT_SECRET', '');
    vi.stubEnv('NODE_ENV', 'production');
    await expect(signJWT(payload)).rejects.toThrow(/JWT_SECRET/);
  });
});
