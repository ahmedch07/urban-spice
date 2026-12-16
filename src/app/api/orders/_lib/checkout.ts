import { collection, containsInsensitive, toObjectId } from '@/lib/db';
import { isValidObjectId } from '@/lib/utils';

/* POST /api/orders (POS checkout): the table and the payment of a new order. */

/** The table picked in the POS: by id, or else by the name or number typed in. */
export async function findOrderTable(tableId: string | null | undefined, tableNo: string | null) {
  const tables = await collection('RestaurantTable');
  if (isValidObjectId(tableId)) return tables.findOne({ _id: toObjectId(tableId) ?? undefined });
  if (!tableNo) return null;
  return tables.findOne({
    $or: [
      { name: { $regex: `^${containsInsensitive(tableNo).$regex}$`, $options: 'i' } },
      { number: Number(tableNo.replace(/\D/g, '')) || -1 },
    ],
  });
}

/**
 * Whether a new order is paid now or left open (a dine-in tab, or less paid
 * than the total), and what is recorded as paid and as change.
 */
export function paymentOutcome(input: {
  isPendingPayment?: boolean;
  explicitPaymentStatus?: string;
  amountPaid?: number;
  grandTotal: number;
}) {
  const { amountPaid, grandTotal } = input;
  const isUnpaid =
    Boolean(input.isPendingPayment) ||
    input.explicitPaymentStatus === 'UNPAID' ||
    (amountPaid !== undefined && amountPaid < grandTotal);
  const paid = isUnpaid ? amountPaid || 0 : (amountPaid ?? grandTotal);
  return {
    isUnpaid,
    paymentStatus: isUnpaid ? 'UNPAID' : 'PAID',
    status: isUnpaid ? 'PENDING' : 'COMPLETED',
    amountPaid: paid,
    change: isUnpaid ? 0 : Math.max(0, paid - grandTotal),
  };
}
