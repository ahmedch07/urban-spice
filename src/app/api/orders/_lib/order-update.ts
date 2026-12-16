import type { ObjectId } from 'mongodb';
import { collection, toObjectId, type OrderDoc, type Plain } from '@/lib/db';
import type { NewOrderItem } from '@/lib/db/orders';
import { loadPricingCatalog, toNewOrderItem } from '@/lib/db/order-catalog';
import { itemLabel, priceOrderItems, type PricingItemInput } from '@/lib/order-pricing';
import { isValidObjectId } from '@/lib/utils';

/* PUT /api/orders/[id]: the parts of an order edit, each turned into the fields it sets. */

/** Fields this route may set; plain values so they can be read back below. */
export interface OrderUpdateData {
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  notes?: string | null;
  orderType?: string;
  deliveryFee?: number;
  riderId?: string | null;
  riderName?: string | null;
  riderPhone?: string | null;
  tableId?: string | null;
  tableNo?: string | null;
  subtotal?: number;
  tax?: number;
  grandTotal?: number;
  amountPaid?: number;
  change?: number;
}

type SavedOrder = Plain<OrderDoc>;

/** A rider picked from the list (name and phone copied from it), cleared, or typed in. */
export async function riderChanges(input: {
  riderId?: string | null;
  riderName?: string | null;
  riderPhone?: string | null;
}): Promise<OrderUpdateData> {
  const { riderId, riderName, riderPhone } = input;
  const updateData: OrderUpdateData = {};
  if (riderId !== undefined) {
    if (riderId && isValidObjectId(riderId)) {
      const riderObj = await (
        await collection('Rider')
      ).findOne({ _id: toObjectId(riderId) ?? undefined });
      if (riderObj) {
        updateData.riderId = riderObj._id.toHexString();
        updateData.riderName = riderObj.name;
        updateData.riderPhone = riderObj.phone;
      }
    } else if (!riderId) {
      updateData.riderId = null;
      updateData.riderName = null;
      updateData.riderPhone = null;
    }
  }
  if (riderName !== undefined && updateData.riderName === undefined) {
    updateData.riderName = riderName ? riderName.trim() : null;
  }
  if (riderPhone !== undefined && updateData.riderPhone === undefined) {
    updateData.riderPhone = riderPhone ? riderPhone.trim() : null;
  }
  return updateData;
}

/**
 * A table picked from the list, cleared, or typed in. targetTableId is the
 * table whose status should follow the order: undefined when it stays the same.
 */
export async function tableChanges(input: { tableId?: string | null; tableNo?: string | null }) {
  const { tableId, tableNo } = input;
  const fields: OrderUpdateData = {};
  let targetTableId: string | null | undefined;
  if (tableId !== undefined) {
    if (tableId && isValidObjectId(tableId)) {
      const tableObj = await (
        await collection('RestaurantTable')
      ).findOne({ _id: toObjectId(tableId) ?? undefined });
      if (tableObj) {
        fields.tableId = tableObj._id.toHexString();
        fields.tableNo = tableObj.name;
        targetTableId = tableObj._id.toHexString();
      }
    } else if (!tableId) {
      fields.tableId = null;
      targetTableId = null;
    }
  }
  if (tableNo !== undefined && fields.tableNo === undefined) {
    fields.tableNo = tableNo ? tableNo.trim() : null;
  }
  return { fields, targetTableId };
}

/**
 * New lines priced from the menu, and the totals they give. The order keeps
 * its discount and tax rate. Throws PricingError for a line it cannot price.
 */
export async function repriceOrder(
  orderId: ObjectId,
  items: PricingItemInput[],
  existing: SavedOrder,
  newDeliveryFee: number | undefined,
): Promise<{ subtotal: number; tax: number; grandTotal: number; items: NewOrderItem[] }> {
  // Lines already on this order may keep their saved price if the menu no longer has them.
  const savedItems = await (await collection('OrderItem')).find({ orderId }).toArray();
  const previousUnitPrices = new Map(
    savedItems.map((saved) => [
      itemLabel(saved),
      saved.quantity > 0 ? saved.total / saved.quantity : saved.unitPrice,
    ]),
  );
  const pricedItems = priceOrderItems(items, await loadPricingCatalog(items, previousUnitPrices));

  const subtotal = pricedItems.reduce((sum, item) => sum + item.total, 0);
  const previousTaxableAmount = Math.max(0, existing.subtotal - existing.discount);
  const taxRate = previousTaxableAmount > 0 ? existing.tax / previousTaxableAmount : 0;
  const taxableAmount = Math.max(0, subtotal - existing.discount);
  const tax = Math.round(taxableAmount * taxRate);
  const deliveryFee = newDeliveryFee !== undefined ? newDeliveryFee : existing.deliveryFee;
  const grandTotal = Math.round(taxableAmount + tax + deliveryFee);
  return { subtotal, tax, grandTotal, items: pricedItems.map(toNewOrderItem) };
}

/**
 * Settling the bill: paying (or completing) marks it PAID and COMPLETED and
 * never records less than the total; otherwise a new amount paid is just saved.
 */
export function paymentChanges(
  input: { status?: string; paymentStatus?: string; amountPaid?: number },
  existing: SavedOrder,
  newGrandTotal: number | undefined,
): OrderUpdateData {
  const { status, paymentStatus, amountPaid } = input;
  const currentGrandTotal = newGrandTotal !== undefined ? newGrandTotal : existing.grandTotal;
  if (paymentStatus === 'PAID' || status === 'COMPLETED') {
    const paid =
      amountPaid !== undefined ? Number(amountPaid) : existing.amountPaid || currentGrandTotal;
    const recorded = paid >= currentGrandTotal ? paid : currentGrandTotal;
    return {
      paymentStatus: 'PAID',
      status: 'COMPLETED',
      amountPaid: recorded,
      change: Math.max(0, recorded - currentGrandTotal),
    };
  }
  if (amountPaid !== undefined) {
    return {
      amountPaid: Number(amountPaid),
      change: Math.max(0, Number(amountPaid) - currentGrandTotal),
    };
  }
  return {};
}
