import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser, MANAGEMENT_ROLES } from '@/lib/api-auth';
import { parseBody } from '@/lib/validation';
import { closeSalesDay, findActiveSalesDay, openSalesDay, toStoreStatus } from '@/lib/sales-day';
import { createSafeAuditLog } from '@/app/api/products/_lib/audit';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

const storeActionSchema = z.object({ action: z.enum(['open', 'close']) });

/** Is the store open, and for which sales day. Any signed-in staff member may ask. */
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    return NextResponse.json(toStoreStatus(await findActiveSalesDay()), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    logger.error('Store status error', error);
    return NextResponse.json({ error: 'Failed to load store status' }, { status: 500 });
  }
}

/** Opens or closes the store (Admin / Manager only). */
export async function POST(request: Request) {
  const auth = await requireUser(MANAGEMENT_ROLES);
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(request, storeActionSchema);
  if (!parsed.ok) return parsed.response;

  try {
    if (parsed.data.action === 'open') {
      const { salesDay, alreadyOpen } = await openSalesDay();
      if (!alreadyOpen) {
        await createSafeAuditLog(
          auth.user.userId,
          auth.user.name,
          'STORE_OPEN',
          `Opened the store for sales day ${salesDay.dateKey}`,
        );
      }
      return NextResponse.json({
        ...toStoreStatus(salesDay),
        message: alreadyOpen
          ? `Store is already open for ${salesDay.dateKey}.`
          : `Store opened. Sales now go to ${salesDay.dateKey}.`,
      });
    }

    const closed = await closeSalesDay();
    if (!closed) {
      return NextResponse.json({ ...toStoreStatus(null), message: 'Store is already closed.' });
    }
    await createSafeAuditLog(
      auth.user.userId,
      auth.user.name,
      'STORE_CLOSE',
      `Closed the store, ending sales day ${closed.dateKey}`,
    );
    return NextResponse.json({
      ...toStoreStatus(null),
      closedSalesDay: toStoreStatus(closed).salesDay,
      message: `Store closed. All sales were saved to ${closed.dateKey}.`,
    });
  } catch (error) {
    logger.error('Store open/close error', error);
    return NextResponse.json({ error: 'Failed to update store status' }, { status: 500 });
  }
}
