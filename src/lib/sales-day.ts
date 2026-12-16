import type { Filter } from 'mongodb';
import { collection, fromDb, type OrderDoc } from '@/lib/db';

/**
 * The shop's own clock. Servers (e.g. Vercel) run in UTC, so the calendar date
 * of a sales day is always read in this time zone.
 */
export const BUSINESS_TIME_ZONE = process.env.BUSINESS_TIME_ZONE || 'Asia/Karachi';

export const STORE_CLOSED_STAFF_MESSAGE =
  'Store is closed. An Admin or Manager must open the store before taking orders.';
export const STORE_CLOSED_PUBLIC_MESSAGE =
  'Sorry, we are closed right now and not taking orders. Please try again when we are open.';

/** Calendar date (YYYY-MM-DD) of `date` in the shop's time zone. */
export function getBusinessDateKey(date: Date = new Date(), timeZone = BUSINESS_TIME_ZONE) {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Shifts a YYYY-MM-DD key by whole days (calendar arithmetic, no time zone involved). */
export function addDaysToDateKey(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

/**
 * First date key of a report period, counted in sales days.
 * Weeks start on Sunday.
 */
export function getPeriodStartKey(period: 'week' | 'month' | 'year', todayKey: string) {
  if (period === 'year') return `${todayKey.slice(0, 4)}-01-01`;
  if (period === 'month') return `${todayKey.slice(0, 7)}-01`;
  const [year, month, day] = todayKey.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return addDaysToDateKey(todayKey, -weekday);
}

/** The instant a YYYY-MM-DD date starts in the shop's time zone. */
export function startOfDateKey(dateKey: string, timeZone = BUSINESS_TIME_ZONE): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  const utcMidnight = Date.UTC(year, month - 1, day);
  // How far the zone's wall clock is ahead of UTC at that moment.
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(new Date(utcMidnight));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wallClock = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
  return new Date(utcMidnight - (wallClock - utcMidnight));
}

/** The sales day the store is open for right now, or null when the store is closed. */
export async function findActiveSalesDay() {
  const salesDays = await collection('SalesDay');
  const salesDay = await salesDays.findOne({ status: 'OPEN' }, { sort: { createdAt: -1 } });
  return salesDay ? fromDb('SalesDay', salesDay) : null;
}

/** The open sales day, or else the one closed most recently. */
export async function findCurrentOrLastSalesDay() {
  const active = await findActiveSalesDay();
  if (active) return active;
  const salesDays = await collection('SalesDay');
  const last = await salesDays.findOne({}, { sort: { closedAt: -1, createdAt: -1 } });
  return last ? fromDb('SalesDay', last) : null;
}

/**
 * Orders of one sales date. Every sales day with that date counts: a day
 * closed by mistake and opened again is still one day.
 */
export async function salesDateOrdersFilter(dateKey: string | null): Promise<Filter<OrderDoc>> {
  if (!dateKey) return { salesDayId: { $in: [] } };
  const days = await (
    await collection('SalesDay')
  )
    .find({ dateKey }, { projection: { _id: 1 } })
    .toArray();
  return { salesDayId: { $in: days.map((day) => day._id) } };
}

/**
 * What every staff screen calls "today" (Orders, Kitchen, the Today report):
 * the open sales day or, while the store is closed, the day just closed. Not
 * midnight to midnight, so a 1 AM order stays on screen until closing.
 */
export async function todayOrdersFilter(): Promise<Filter<OrderDoc>> {
  const day = await findCurrentOrLastSalesDay();
  return salesDateOrdersFilter(day?.dateKey ?? null);
}

/**
 * Opens the store. The sales day takes the calendar date of the moment it is
 * opened, and keeps it until it is closed, however late that is: opened on the
 * 16th and closed at 3 AM on the 17th, every sale belongs to the 16th.
 *
 * Opening again on a date whose day was already closed (closed by mistake)
 * reopens that same day instead of starting a second one.
 */
export async function openSalesDay() {
  const active = await findActiveSalesDay();
  if (active) return { salesDay: active, alreadyOpen: true };

  const now = new Date();
  const salesDays = await collection('SalesDay');
  const doc = await salesDays.findOneAndUpdate(
    { dateKey: getBusinessDateKey(now) },
    {
      $set: { status: 'OPEN', closedAt: null },
      $setOnInsert: { openedAt: now, createdAt: now },
    },
    { upsert: true, sort: { createdAt: -1 }, returnDocument: 'after' },
  );
  if (!doc) throw new Error('Could not open the sales day.');
  return { salesDay: fromDb('SalesDay', doc), alreadyOpen: false };
}

/** Closes the store. Returns the sales day that was closed, or null if it was already closed. */
export async function closeSalesDay() {
  const active = await findActiveSalesDay();
  if (!active) return null;

  const closedAt = new Date();
  // Close every open day, so no older day can stay open behind the newest one.
  await (
    await collection('SalesDay')
  ).updateMany({ status: 'OPEN' }, { $set: { status: 'CLOSED', closedAt } });
  return { ...active, status: 'CLOSED', closedAt };
}

/** What the staff screens show about the store and its sales day. */
export function toStoreStatus(salesDay: Awaited<ReturnType<typeof findActiveSalesDay>>) {
  return {
    isOpen: salesDay?.status === 'OPEN',
    salesDay: salesDay
      ? {
          id: salesDay.id,
          dateKey: salesDay.dateKey,
          status: salesDay.status,
          openedAt: salesDay.openedAt || salesDay.createdAt,
          closedAt: salesDay.closedAt,
        }
      : null,
  };
}
