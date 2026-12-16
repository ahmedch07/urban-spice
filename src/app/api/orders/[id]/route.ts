import { after, NextResponse } from 'next/server';
import {
  collection,
  fromDb,
  newDoc,
  toObjectId,
  touched,
  withTransaction,
  type OrderDoc,
} from '@/lib/db';
import {
  assertFieldTypes,
  assertOrderItemTypes,
  deleteOrderItems,
  insertOrderItems,
  loadOrder,
  ORDER_FIELD_KINDS,
  type NewOrderItem,
} from '@/lib/db/orders';
import { isValidObjectId } from '@/lib/utils';
import { MANAGEMENT_ROLES, requireUser } from '@/lib/api-auth';
import { errorMessage } from '@/lib/types';
import { badRequest, parseBody } from '@/lib/validation';
import { PricingError } from '@/lib/order-pricing';
import { updateOrderSchema } from '../_lib/schemas';
import {
  paymentChanges,
  repriceOrder,
  riderChanges,
  tableChanges,
  type OrderUpdateData,
} from '../_lib/order-update';
import { markTableOccupied, settleTableStatus } from '../_lib/table-status';
import { logger } from '@/lib/logger';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    const orderDoc = await (
      await collection('Order')
    ).findOne({ _id: toObjectId(id) ?? undefined });

    if (!orderDoc) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    const order = await loadOrder(orderDoc, {
      table: true,
      rider: true,
      customer: true,
      user: ['id', 'name', 'email'],
      items: { toppings: true },
    });

    return NextResponse.json({ order });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch order' }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const session = auth.user;

  try {
    const { id } = await params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    const parsed = await parseBody(request, updateOrderSchema);
    if (!parsed.ok) return parsed.response;
    const {
      status,
      paymentStatus,
      orderType,
      tableId,
      tableNo,
      riderId,
      riderName,
      riderPhone,
      deliveryFee,
      paymentMethod,
      amountPaid,
      items,
      notes,
    } = parsed.data;

    const orderId = toObjectId(id);
    const ordersCollection = await collection('Order');
    const existingDoc = orderId ? await ordersCollection.findOne({ _id: orderId }) : null;
    if (!orderId || !existingDoc) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    const existing = fromDb('Order', existingDoc);

    // Cashier cannot cancel or refund order unless Admin / Manager
    if (
      status &&
      (status === 'CANCELLED' || status === 'REFUNDED') &&
      session.role !== 'ADMIN' &&
      session.role !== 'MANAGER'
    ) {
      return NextResponse.json(
        { error: 'Only Admin or Manager can cancel or refund orders' },
        { status: 403 },
      );
    }

    const updateData: OrderUpdateData = {};
    if (status !== undefined) updateData.status = status;
    if (paymentStatus !== undefined) updateData.paymentStatus = paymentStatus;
    if (paymentMethod !== undefined) updateData.paymentMethod = paymentMethod;
    if (notes !== undefined) updateData.notes = notes;
    if (orderType !== undefined) updateData.orderType = orderType;
    if (deliveryFee !== undefined) updateData.deliveryFee = Number(deliveryFee);

    Object.assign(updateData, await riderChanges({ riderId, riderName, riderPhone }));

    const tableChange = await tableChanges({ tableId, tableNo });
    Object.assign(updateData, tableChange.fields);
    const targetTableId =
      tableChange.targetTableId === undefined ? existing.tableId : tableChange.targetTableId;

    // If items are modified, re-price them from the menu and recalculate totals.
    let replacementItems: NewOrderItem[] | null = null;
    if (items !== undefined) {
      try {
        const repriced = await repriceOrder(orderId, items, existing, updateData.deliveryFee);
        updateData.subtotal = repriced.subtotal;
        updateData.tax = repriced.tax;
        updateData.grandTotal = repriced.grandTotal;
        replacementItems = repriced.items;
      } catch (error) {
        if (error instanceof PricingError) return badRequest(error.message);
        throw error;
      }
    }

    Object.assign(
      updateData,
      paymentChanges({ status, paymentStatus, amountPaid }, existing, updateData.grandTotal),
    );

    // MongoDB stores any type, so refuse values of the wrong type here.
    assertFieldTypes('Order', updateData, ORDER_FIELD_KINDS);
    if (replacementItems) assertOrderItemTypes(replacementItems);

    const { riderId: newRiderId, tableId: newTableId, ...plainFields } = updateData;
    const $set: Partial<OrderDoc> = { ...plainFields, ...touched('Order') };
    if (newRiderId !== undefined)
      $set.riderId = newRiderId === null ? null : toObjectId(newRiderId);
    if (newTableId !== undefined)
      $set.tableId = newTableId === null ? null : toObjectId(newTableId);

    // The order and its replaced items are written together in one transaction.
    const updatedDoc = await withTransaction(async (txn) => {
      const doc = await ordersCollection.findOneAndUpdate(
        { _id: orderId },
        { $set },
        { returnDocument: 'after', session: txn },
      );
      if (!doc) throw new Error('Record to update not found.');
      if (replacementItems) {
        await deleteOrderItems(orderId, txn);
        await insertOrderItems(orderId, replacementItems, txn);
      }
      return doc;
    });
    const updated = await loadOrder(updatedDoc, {
      table: true,
      rider: true,
      customer: true,
      user: ['name'],
      items: { toppings: true },
    });

    after(async () => {
      // Table state and audit history must be kept, but should not delay bill display.
      const targetObjectId = toObjectId(targetTableId);
      if (targetTableId && targetObjectId) {
        try {
          const finished =
            updated.paymentStatus === 'PAID' ||
            updated.status === 'COMPLETED' ||
            updated.status === 'CANCELLED' ||
            updated.status === 'REFUNDED';
          if (finished) {
            await settleTableStatus(targetObjectId, updatedDoc._id);
          } else {
            await markTableOccupied(targetObjectId);
          }
        } catch (tblErr) {
          logger.warn('Table update error', tblErr);
        }
      }

      try {
        const userExists = isValidObjectId(session.userId)
          ? await (
              await collection('User')
            ).findOne({ _id: toObjectId(session.userId) ?? undefined })
          : null;
        await (
          await collection('AuditLog')
        ).insertOne(
          newDoc('AuditLog', {
            userId: userExists ? userExists._id : null,
            userName: session.name || 'Staff User',
            action: 'UPDATE_ORDER',
            details: `Updated order ${existing.invoiceNo} (Status: ${updated.status}, Payment: ${updated.paymentStatus})`,
          }),
        );
      } catch (auditErr) {
        logger.warn('Audit log write skipped (UPDATE_ORDER)', auditErr);
      }
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (error) {
    logger.error('Update order error', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to update order') },
      { status: 500 },
    );
  }
}

/**
 * Deletes an order with its items and toppings (Admin or Manager). It drops
 * out of every report. Stock is not put back, as with a cancelled order.
 */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(MANAGEMENT_ROLES, 'Only Admin or Manager can delete orders');
  if (!auth.ok) return auth.response;
  const session = auth.user;

  try {
    const { id } = await params;
    const orderId = isValidObjectId(id) ? toObjectId(id) : null;
    const ordersCollection = await collection('Order');
    const existing = orderId ? await ordersCollection.findOne({ _id: orderId }) : null;
    if (!orderId || !existing) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    await withTransaction(async (txn) => {
      await deleteOrderItems(orderId, txn);
      await ordersCollection.deleteOne({ _id: orderId }, { session: txn });
    });

    after(async () => {
      const tableId = existing.tableId;
      await Promise.allSettled([
        tableId ? settleTableStatus(tableId, orderId) : Promise.resolve(),
        collection('AuditLog').then((auditLogs) =>
          auditLogs.insertOne(
            newDoc('AuditLog', {
              userId: isValidObjectId(session.userId) ? session.userId : null,
              userName: session.name || 'Staff User',
              action: 'DELETE_ORDER',
              details: `Deleted order ${existing.invoiceNo} (Rs. ${existing.grandTotal}, ${existing.paymentStatus})`,
            }),
          ),
        ),
      ]);
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error('Delete order error', error);
    return NextResponse.json({ error: 'Failed to delete order' }, { status: 500 });
  }
}
