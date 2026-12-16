import type { ObjectId } from 'mongodb';
import { collection, touched } from '@/lib/db';

/* Keeps a dine-in table's status in step with the orders on it. */

/** A table is OCCUPIED while any other unpaid, live order is on it; otherwise AVAILABLE. */
export async function settleTableStatus(tableId: ObjectId, exceptOrderId: ObjectId) {
  const otherActive = await (
    await collection('Order')
  ).findOne({
    tableId,
    _id: { $ne: exceptOrderId },
    paymentStatus: 'UNPAID',
    status: { $nin: ['CANCELLED', 'REFUNDED'] },
  });
  const result = await (
    await collection('RestaurantTable')
  ).updateOne(
    { _id: tableId },
    { $set: { status: otherActive ? 'OCCUPIED' : 'AVAILABLE', ...touched('RestaurantTable') } },
  );
  // Fail if the table no longer exists.
  if (result.matchedCount === 0) throw new Error('Record to update not found.');
}

/** An open bill is on the table. */
export async function markTableOccupied(tableId: ObjectId) {
  const result = await (
    await collection('RestaurantTable')
  ).updateOne({ _id: tableId }, { $set: { status: 'OCCUPIED', ...touched('RestaurantTable') } });
  // Fail if the table no longer exists.
  if (result.matchedCount === 0) throw new Error('Record to update not found.');
}
