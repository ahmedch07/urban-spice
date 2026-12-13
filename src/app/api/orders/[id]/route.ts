import { after, NextResponse } from 'next/server';
import {
  collection,
  fromDb,
  newDoc,
  toObjectId,
  toObjectIds,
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
import { getCurrentUser } from '@/lib/auth';
import { isValidObjectId } from '@/lib/utils';
import { requireUser } from '@/lib/api-auth';
import { errorMessage } from '@/lib/types';
import { parseBody } from '@/lib/validation';
import {
  updateOrderSchema,
  type OrderItemInput,
  type OrderItemToppingInput,
} from '../_lib/schemas';

/** Fields this route may set; plain values so they can be read back below. */
interface OrderUpdateData {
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
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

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

    // Handle Rider updates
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

    // Handle table updates
    let targetTableId = existing.tableId;
    if (tableId !== undefined) {
      if (tableId && isValidObjectId(tableId)) {
        const tableObj = await (
          await collection('RestaurantTable')
        ).findOne({ _id: toObjectId(tableId) ?? undefined });
        if (tableObj) {
          updateData.tableId = tableObj._id.toHexString();
          updateData.tableNo = tableObj.name;
          targetTableId = tableObj._id.toHexString();
        }
      } else if (!tableId) {
        updateData.tableId = null;
        targetTableId = null;
      }
    }
    if (tableNo !== undefined && updateData.tableNo === undefined) {
      updateData.tableNo = tableNo ? tableNo.trim() : null;
    }

    // If items are modified, recalculate totals
    let replacementItems: NewOrderItem[] | null = null;
    if (items !== undefined) {
      const requestedProductIds = [
        ...new Set(
          items
            .map((item: OrderItemInput) => item.productId)
            .filter(
              (productId: unknown): productId is string =>
                typeof productId === 'string' && isValidObjectId(productId),
            ),
        ),
      ];
      const validProductIds = new Set(
        requestedProductIds.length
          ? (
              await (
                await collection('Product')
              )
                .find(
                  { _id: { $in: toObjectIds(requestedProductIds) } },
                  { projection: { _id: 1 } },
                )
                .toArray()
            ).map((product) => product._id.toHexString())
          : [],
      );

      const normalizedItems = items.map((item: OrderItemInput) => {
        const quantity = Math.max(1, Number(item.quantity) || 1);
        const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
        const toppings: OrderItemToppingInput[] = Array.isArray(item.toppings) ? item.toppings : [];
        const toppingsTotal = toppings.reduce(
          (sum: number, topping) => sum + (Number(topping.price) || 0),
          0,
        );
        return {
          productId:
            item.productId && isValidObjectId(item.productId) && validProductIds.has(item.productId)
              ? item.productId
              : null,
          flavorId: isValidObjectId(item.flavorId) ? item.flavorId : null,
          sizeId: isValidObjectId(item.sizeId) ? item.sizeId : null,
          crustId: isValidObjectId(item.crustId) ? item.crustId : null,
          productName: item.productName || 'Item',
          flavorName: item.flavorName || null,
          sizeName: item.sizeName || null,
          crustName: item.crustName || null,
          specialInstructions: item.specialInstructions || null,
          quantity,
          unitPrice,
          total: (unitPrice + toppingsTotal) * quantity,
          toppings,
        };
      });

      const subtotal = normalizedItems.reduce((sum, item) => sum + item.total, 0);
      const previousTaxableAmount = Math.max(0, existing.subtotal - existing.discount);
      const taxRate = previousTaxableAmount > 0 ? existing.tax / previousTaxableAmount : 0;
      const taxableAmount = Math.max(0, subtotal - existing.discount);
      const tax = Math.round(taxableAmount * taxRate);
      const effDeliveryFee =
        updateData.deliveryFee !== undefined ? updateData.deliveryFee : existing.deliveryFee;
      const grandTotal = Math.round(taxableAmount + tax + effDeliveryFee);

      updateData.subtotal = subtotal;
      updateData.tax = tax;
      updateData.grandTotal = grandTotal;

      replacementItems = normalizedItems.map((item) => ({
        item: {
          productId: item.productId,
          flavorId: item.flavorId,
          sizeId: item.sizeId,
          crustId: item.crustId,
          productName: item.productName,
          flavorName: item.flavorName,
          sizeName: item.sizeName,
          crustName: item.crustName,
          specialInstructions: item.specialInstructions,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          total: item.total,
        },
        toppings: item.toppings.map((topping) => ({
          toppingName: topping.toppingName || topping.name || 'Extra Topping',
          price: Number(topping.price) || 0,
        })),
      }));
    }

    const currentGrandTotal =
      updateData.grandTotal !== undefined ? updateData.grandTotal : existing.grandTotal;

    // Handle payment settlement
    if (paymentStatus === 'PAID' || status === 'COMPLETED') {
      updateData.paymentStatus = 'PAID';
      updateData.status = 'COMPLETED';
      const paid =
        amountPaid !== undefined ? Number(amountPaid) : existing.amountPaid || currentGrandTotal;
      updateData.amountPaid = paid >= currentGrandTotal ? paid : currentGrandTotal;
      updateData.change = Math.max(0, updateData.amountPaid - currentGrandTotal);
    } else if (amountPaid !== undefined) {
      updateData.amountPaid = Number(amountPaid);
      updateData.change = Math.max(0, Number(amountPaid) - currentGrandTotal);
    }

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
        // Fail if the table no longer exists.
        const updateTableStatus = async (tableStatus: string) => {
          const result = await (
            await collection('RestaurantTable')
          ).updateOne(
            { _id: targetObjectId },
            { $set: { status: tableStatus, ...touched('RestaurantTable') } },
          );
          if (result.matchedCount === 0) throw new Error('Record to update not found.');
        };
        try {
          if (
            updated.paymentStatus === 'PAID' ||
            updated.status === 'COMPLETED' ||
            updated.status === 'CANCELLED' ||
            updated.status === 'REFUNDED'
          ) {
            const otherActive = await ordersCollection.findOne({
              tableId: targetObjectId,
              _id: { $ne: updatedDoc._id },
              paymentStatus: 'UNPAID',
              status: { $nin: ['CANCELLED', 'REFUNDED'] },
            });
            await updateTableStatus(otherActive ? 'OCCUPIED' : 'AVAILABLE');
          } else {
            await updateTableStatus('OCCUPIED');
          }
        } catch (tblErr) {
          console.warn('Table update error:', tblErr);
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
        console.warn('Audit log write skipped (UPDATE_ORDER):', auditErr);
      }
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (error) {
    console.error('Update order error:', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to update order') },
      { status: 500 },
    );
  }
}
