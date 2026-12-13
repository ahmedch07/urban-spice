import { collection, fromDb, newDoc } from '@/lib/db';
import { getLocalDateKey } from '@/lib/utils';

/** Returns the manually-opened sales day, without opening a new one. */
export async function findActiveSalesDay() {
  const salesDays = await collection('SalesDay');
  const salesDay = await salesDays.findOne({ status: 'OPEN' }, { sort: { createdAt: -1 } });
  return salesDay ? fromDb('SalesDay', salesDay) : null;
}

/** Opens a new sales day only when an order is placed after Close Day. */
export async function getOrCreateActiveSalesDay() {
  const activeSalesDay = await findActiveSalesDay();
  if (activeSalesDay) return activeSalesDay;

  const salesDays = await collection('SalesDay');
  const doc = newDoc('SalesDay', {
    dateKey: getLocalDateKey(),
    status: 'OPEN',
    openedAt: new Date(),
  });
  await salesDays.insertOne(doc);
  return fromDb('SalesDay', doc);
}
