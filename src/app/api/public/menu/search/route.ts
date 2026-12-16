import { NextResponse } from 'next/server';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { searchPublicMenu } from '@/lib/public-menu-search';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

/** GET /api/public/menu/search?q=chicken — customer menu search. */
export async function GET(request: Request) {
  // Search runs as the customer types, so the limit is generous.
  const limit = rateLimit(`menu-search:${clientIp(request)}`, 120, 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many searches. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
    );
  }

  try {
    const query = new URL(request.url).searchParams.get('q');
    return NextResponse.json(await searchPublicMenu(query), {
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
  } catch (error) {
    logger.error('Menu search error', error);
    return NextResponse.json({ error: 'Search is unavailable right now' }, { status: 500 });
  }
}
