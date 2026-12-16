import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeCollection } from './fake-collection';

let limits: FakeCollection<{ _id: string; count: number; expiresAt: Date }>;
let databaseDown = false;

vi.mock('@/lib/db', () => ({
  getDb: async () => {
    if (databaseDown) throw new Error('no database');
    return { collection: () => limits };
  },
}));

const { sharedRateLimit } = await import('../shared-rate-limit');

const WINDOW = 10 * 60 * 1000;
const START = 1_700_000_400_000; // a window boundary

beforeEach(() => {
  limits = new FakeCollection();
  databaseDown = false;
});

describe('sharedRateLimit', () => {
  it('allows up to the limit in a window, then blocks with a retry time', async () => {
    for (let i = 0; i < 5; i++)
      expect((await sharedRateLimit('order:ip', 5, WINDOW, START)).ok).toBe(true);
    const blocked = await sharedRateLimit('order:ip', 5, WINDOW, START + 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBe(9 * 60);
  });

  it('counts every server instance together (one shared document per window)', async () => {
    await sharedRateLimit('login:ip', 2, WINDOW, START);
    await sharedRateLimit('login:ip', 2, WINDOW, START + 1);
    expect(limits.docs.size).toBe(1);
    expect((await sharedRateLimit('login:ip', 2, WINDOW, START + 2)).ok).toBe(false);
  });

  it('starts fresh in the next window and keeps keys apart', async () => {
    await sharedRateLimit('a', 1, WINDOW, START);
    expect((await sharedRateLimit('a', 1, WINDOW, START)).ok).toBe(false);
    expect((await sharedRateLimit('b', 1, WINDOW, START)).ok).toBe(true);
    expect((await sharedRateLimit('a', 1, WINDOW, START + WINDOW)).ok).toBe(true);
  });

  it('sets each window to expire when it ends', async () => {
    await sharedRateLimit('a', 1, WINDOW, START + 5);
    expect([...limits.docs.values()][0].expiresAt.getTime()).toBe(START + WINDOW);
  });

  it('falls back to the in-memory limit when the database is down', async () => {
    databaseDown = true;
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const key = `fallback-${Math.random()}`;
    expect((await sharedRateLimit(key, 1, WINDOW)).ok).toBe(true);
    expect((await sharedRateLimit(key, 1, WINDOW)).ok).toBe(false);
  });
});
