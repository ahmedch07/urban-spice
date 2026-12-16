import { NextResponse } from 'next/server';
import { collection } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { todayOrdersFilter } from '@/lib/sales-day';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

/**
 * A cheap "has anything changed?" check for today's orders: how many there are
 * and when one was last written. Staff screens poll this and fetch the full
 * order list only when the version changes.
 */
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const orders = await collection('Order');
    const filter = await todayOrdersFilter();
    const [count, latest] = await Promise.all([
      orders.countDocuments(filter),
      orders.findOne(filter, { sort: { updatedAt: -1 }, projection: { updatedAt: 1 } }),
    ]);
    return NextResponse.json(
      { version: `${count}:${latest?.updatedAt ? new Date(latest.updatedAt).getTime() : 0}` },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    logger.error('Order changes error', error);
    return NextResponse.json({ error: 'Failed to check orders' }, { status: 500 });
  }
}
