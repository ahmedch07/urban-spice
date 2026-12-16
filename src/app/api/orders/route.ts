import { after, NextResponse } from 'next/server';
import { collection, newDoc, toObjectId, touched, withTransaction } from '@/lib/db';
import {
  assertFieldTypes,
  assertOrderItemTypes,
  insertOrderItems,
  loadOrder,
  loadOrders,
  ORDER_FIELD_KINDS,
  type NewOrderItem,
} from '@/lib/db/orders';
import { requireUser } from '@/lib/api-auth';
import { isValidObjectId } from '@/lib/utils';
import { nextInvoiceNumber } from '@/lib/invoice';
import {
  orderTotals,
  priceOrderItems,
  PricingError,
  stockedQuantities,
  stockShortage,
  type PricedItem,
} from '@/lib/order-pricing';
import {
  decrementStock,
  loadPricingCatalog,
  OutOfStockError,
  toNewOrderItem,
} from '@/lib/db/order-catalog';
import { findActiveSalesDay, STORE_CLOSED_STAFF_MESSAGE } from '@/lib/sales-day';
import { errorMessage } from '@/lib/types';
import { badRequest, parseBody } from '@/lib/validation';
import { createOrderSchema } from './_lib/schemas';
import { findOrderTable, paymentOutcome } from './_lib/checkout';
import { findOrderPage, orderListFilter } from './_lib/list-query';
import { logger } from '@/lib/logger';

export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const whereClause = await orderListFilter(searchParams);
    const { orderDocs, totalCount } = await findOrderPage(whereClause, page, limit);
    const orders = await loadOrders(orderDocs, {
      table: true,
      rider: true,
      customer: ['name', 'phone', 'address'],
      user: ['name', 'email'],
      items: { toppings: true },
    });

    return NextResponse.json({
      orders,
      totalCount,
      page,
      totalPages: Math.ceil(totalCount / limit),
    });
  } catch (error) {
    logger.error('Fetch orders error', error);
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const session = auth.user;

  try {
    const parsed = await parseBody(request, createOrderSchema);
    if (!parsed.ok) return parsed.response;
    const {
      customerId,
      riderId,
      tableId,
      tableNo,
      orderType,
      items,
      discount,
      discountType,
      tax,
      deliveryFee,
      paymentMethod,
      amountPaid,
      notes,
      isPendingPayment,
      paymentStatus: explicitPaymentStatus,
    } = parsed.data;

    const requestedTableNo = tableNo || null;
    const [settings, ordersCollection, customers, riders, tables, users] = await Promise.all([
      collection('StoreSetting'),
      collection('Order'),
      collection('Customer'),
      collection('Rider'),
      collection('RestaurantTable'),
      collection('User'),
    ]);

    // All independent reads run together so checkout is not held up by round trips.
    const [
      prefixResult,
      existingCustomer,
      existingRider,
      existingTable,
      sessionUser,
      fallbackUser,
      catalog,
      salesDay,
    ] = await Promise.all([
      settings.findOne({ key: 'invoicePrefix' }).catch(() => null),
      isValidObjectId(customerId)
        ? customers.findOne({ _id: toObjectId(customerId) ?? undefined })
        : Promise.resolve(null),
      isValidObjectId(riderId)
        ? riders.findOne({ _id: toObjectId(riderId) ?? undefined })
        : Promise.resolve(null),
      findOrderTable(tableId, requestedTableNo),
      isValidObjectId(session.userId)
        ? users.findOne({ _id: toObjectId(session.userId) ?? undefined })
        : Promise.resolve(null),
      users.findOne({}),
      loadPricingCatalog(items),
      findActiveSalesDay(),
    ]);

    // Orders are taken only while the store is open; they belong to its sales day.
    if (!salesDay) {
      return NextResponse.json(
        { error: STORE_CLOSED_STAFF_MESSAGE, code: 'STORE_CLOSED' },
        { status: 409 },
      );
    }

    // Prices come from the menu, never from the request.
    let pricedItems: PricedItem[];
    try {
      pricedItems = priceOrderItems(items, catalog);
    } catch (error) {
      if (error instanceof PricingError) return badRequest(error.message);
      throw error;
    }

    const stockToTake = stockedQuantities(pricedItems);
    const shortage = stockShortage(stockToTake, catalog);
    if (shortage)
      return NextResponse.json({ error: shortage, code: 'OUT_OF_STOCK' }, { status: 409 });

    const validCustomerId: string | null = existingCustomer?._id.toHexString() ?? null;
    const validRiderId: string | null = existingRider?._id.toHexString() || null;
    const finalRiderName: string | null = existingRider?.name || null;
    const finalRiderPhone: string | null = existingRider?.phone || null;
    const validTableId: string | null = existingTable?._id.toHexString() || null;
    const finalTableNo: string | null = existingTable?.name || requestedTableNo;

    // Check if table already has an active unpaid tab (prevent duplicate active tabs)
    if (validTableId && (isPendingPayment || explicitPaymentStatus === 'UNPAID')) {
      const existingActiveOrder = await ordersCollection.findOne({
        tableId: existingTable?._id,
        paymentStatus: 'UNPAID',
        status: { $nin: ['CANCELLED', 'REFUNDED'] },
      });

      if (existingActiveOrder) {
        return NextResponse.json(
          {
            error: `Table ${finalTableNo} already has an active open tab (${existingActiveOrder.invoiceNo}). Please reopen that table in POS to append items.`,
          },
          { status: 400 },
        );
      }
    }

    // Validate User ID
    const validUserId: string =
      sessionUser?._id.toHexString() || fallbackUser?._id.toHexString() || session.userId;

    const calculatedSubtotal = pricedItems.reduce((sum, item) => sum + item.total, 0);
    const {
      discountAmount,
      taxAmount,
      deliveryFee: finalDeliveryFee,
      grandTotal,
    } = orderTotals({
      subtotal: calculatedSubtotal,
      discount,
      discountType,
      taxRate: tax,
      deliveryFee,
      orderType,
    });

    const {
      isUnpaid,
      paymentStatus: finalPaymentStatus,
      status: orderStatus,
      amountPaid: finalAmountPaid,
      change,
    } = paymentOutcome({ isPendingPayment, explicitPaymentStatus, amountPaid, grandTotal });

    const invoiceNo = await nextInvoiceNumber(prefixResult?.value || 'INV-2026');
    const finalOrderType = orderType || (validTableId ? 'DINE_IN' : 'TAKEAWAY');
    const orderData = {
      invoiceNo,
      customerId: validCustomerId,
      riderId: validRiderId,
      riderName: finalRiderName,
      riderPhone: finalRiderPhone,
      tableId: validTableId,
      tableNo: finalTableNo,
      userId: validUserId,
      salesDayId: salesDay.id,
      orderType: finalOrderType,
      source: 'POS',
      status: orderStatus,
      paymentStatus: finalPaymentStatus,
      subtotal: calculatedSubtotal,
      discount: discountAmount,
      discountType: discountType || 'FIXED',
      tax: taxAmount,
      deliveryFee: finalDeliveryFee,
      grandTotal,
      paymentMethod: paymentMethod || 'CASH',
      amountPaid: finalAmountPaid,
      change,
      notes: notes || null,
    };

    const orderItems: NewOrderItem[] = pricedItems.map(toNewOrderItem);

    // MongoDB stores any type, so refuse values of the wrong type here.
    assertFieldTypes('Order', orderData, ORDER_FIELD_KINDS);
    assertOrderItemTypes(orderItems);

    // The order, its items and toppings, and the stock it uses are saved
    // together in one transaction. Table status and the audit log run after the
    // response, so they never hold up the cashier's receipt screen.
    const orderDoc = newDoc('Order', orderData);
    try {
      await withTransaction(async (txn) => {
        await ordersCollection.insertOne(orderDoc, { session: txn });
        await insertOrderItems(orderDoc._id, orderItems, txn);
        await decrementStock(stockToTake, catalog, txn);
      });
    } catch (error) {
      if (error instanceof OutOfStockError)
        return NextResponse.json({ error: error.message, code: 'OUT_OF_STOCK' }, { status: 409 });
      throw error;
    }
    const newOrder = await loadOrder(orderDoc, {
      table: true,
      rider: true,
      customer: true,
      items: { toppings: true },
    });

    after(async () => {
      const auditLogs = await collection('AuditLog');
      await Promise.allSettled([
        ...(existingTable && validTableId
          ? [
              tables.updateOne(
                { _id: existingTable._id },
                {
                  $set: {
                    status: isUnpaid ? 'OCCUPIED' : 'AVAILABLE',
                    ...touched('RestaurantTable'),
                  },
                },
              ),
            ]
          : []),
        auditLogs.insertOne(
          newDoc('AuditLog', {
            userId: validUserId,
            userName: session.name || 'Staff User',
            action: 'CREATE_ORDER',
            details: `Created order ${invoiceNo} (${finalOrderType}) for Rs. ${grandTotal} (${finalPaymentStatus})`,
          }),
        ),
      ]);
    });

    return NextResponse.json({ success: true, order: newOrder }, { status: 201 });
  } catch (error) {
    logger.error('Order creation error', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to create order') },
      { status: 500 },
    );
  }
}
