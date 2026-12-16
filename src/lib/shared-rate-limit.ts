import { getDb } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';

interface RateLimitDoc {
  _id: string;
  count: number;
  /** MongoDB deletes the window's document after this time (TTL index). */
  expiresAt: Date;
}

const COLLECTION = 'RateLimit';
let ttlIndex: Promise<unknown> | null = null;

/**
 * Fixed-window rate limit kept in MongoDB, so every server instance counts
 * together (the in-memory `rateLimit` only counts per instance on Vercel).
 * One small write per call: use it where abuse matters (orders, login), not
 * on per-keystroke endpoints.
 *
 * If the database cannot be reached it falls back to the in-memory limiter
 * rather than letting every request through or blocking them all.
 */
export async function sharedRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): Promise<{ ok: boolean; retryAfterSec: number }> {
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const resetAt = windowStart + windowMs;
  try {
    const db = await getDb();
    const limits = db.collection<RateLimitDoc>(COLLECTION);
    ttlIndex ??= limits
      .createIndex({ expiresAt: 1 }, { name: 'RateLimit_expiresAt_ttl', expireAfterSeconds: 0 })
      .catch((error) => {
        ttlIndex = null;
        logger.warn('Rate limit TTL index not created', error);
      });

    const hit = () =>
      limits.findOneAndUpdate(
        { _id: `${key}:${windowStart}` },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(resetAt) } },
        { upsert: true, returnDocument: 'after' },
      );
    // Two first hits at once can race on the upsert; the loser simply retries.
    const doc = await hit().catch((error) => {
      if (error?.code === 11000) return hit();
      throw error;
    });
    const count = doc?.count ?? 1;
    return count > limit
      ? { ok: false, retryAfterSec: Math.max(1, Math.ceil((resetAt - now) / 1000)) }
      : { ok: true, retryAfterSec: 0 };
  } catch (error) {
    logger.warn('Shared rate limit unavailable, using in-memory limit', error);
    return rateLimit(key, limit, windowMs);
  }
}
