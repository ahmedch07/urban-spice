import { NextResponse } from 'next/server';
import { collection, fromDb, newDoc, withTransaction } from '@/lib/db';
import {
  decrementStock,
  loadPricingCatalog,
  OutOfStockError,
  toNewOrderItem,
} from '@/lib/db/order-catalog';
import { insertOrderItems } from '@/lib/db/orders';
import { nextInvoiceNumber } from '@/lib/invoice';
import {
  posExtraTopping,
  priceOrderItems,
  PricingError,
  stockedQuantities,
  stockShortage,
  type PricedItem,
  type PricingCatalog,
  type PricingItemInput,
} from '@/lib/order-pricing';
import { findActiveSalesDay, STORE_CLOSED_PUBLIC_MESSAGE } from '@/lib/sales-day';
import { clientIp } from '@/lib/rate-limit';
import { sharedRateLimit } from '@/lib/shared-rate-limit';
import { badRequest, parseBody } from '@/lib/validation';
import { publicOrderSchema, type PublicOrderItem } from './_lib/schema';
import { findStaffUser, upsertCustomer } from './_lib/queries';
import { logger } from '@/lib/logger';

const clean = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/**
 * A website cart line in the shape the shared price rules read. The add-on of
 * pasta, sandwiches, burgers and loaded fries is sent as `extraTopping: true`;
 * it is priced by the product it is on, exactly as at the counter.
 */
function toPricingInput(item: PublicOrderItem, catalog: PricingCatalog): PricingItemInput {
  const product = catalog.products.get(item.productId);
  const extra = item.extraTopping && product && !product.isPizza ? posExtraTopping(product) : null;
  return {
    productId: item.productId,
    flavorId: item.flavorId,
    sizeId: item.sizeId,
    crustId: item.crustId,
    quantity: item.quantity,
    specialInstructions: clean(item.specialInstructions).slice(0, 300) || null,
    toppings: extra
      ? [{ name: extra.name }]
      : product?.isPizza
        ? [...new Set(item.toppingIds)].map((toppingId) => ({ toppingId }))
        : [],
  };
}

export async function POST(request: Request) {
  // 5 orders per IP per 10 minutes keeps spam orders off the kitchen screen.
  const limit = await sharedRateLimit(`public-order:${clientIp(request)}`, 5, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many orders from this device. Please wait a few minutes and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
    );
  }

  try {
    // Checked first: nothing (not even the customer record) is written while the store is closed.
    const salesDay = await findActiveSalesDay();
    if (!salesDay) {
      return NextResponse.json(
        { error: STORE_CLOSED_PUBLIC_MESSAGE, code: 'STORE_CLOSED' },
        { status: 409 },
      );
    }

    const parsed = await parseBody(request, publicOrderSchema, { showPath: false });
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;
    const { name, phone, address } = body.customer;
    const { orderType, paymentMethod, items } = body;

    if (orderType === 'DELIVERY' && address.length < 5)
      return badRequest('A delivery address is required for delivery orders.');

    const settings = await collection('StoreSetting');
    const [staffUser, catalog, feeSetting, prefixSetting] = await Promise.all([
      findStaffUser(),
      loadPricingCatalog(items),
      settings.findOne({ key: 'defaultDeliveryFee' }),
      settings.findOne({ key: 'invoicePrefix' }),
    ]);
    if (!staffUser)
      return NextResponse.json(
        { error: 'Online ordering is not configured with a staff account yet.' },
        { status: 503 },
      );

    // Same price rules as the POS; the website may only sell what is switched on.
    const pricingInput = items.map((item) => toPricingInput(item, catalog));
    let pricedItems: PricedItem[];
    try {
      pricedItems = priceOrderItems(pricingInput, catalog, { onlyAvailable: true });
    } catch (error) {
      if (error instanceof PricingError) return badRequest(error.message);
      throw error;
    }
    const stockToTake = stockedQuantities(pricedItems);
    const shortage = stockShortage(stockToTake, catalog);
    if (shortage) return badRequest(shortage);

    const subtotal = pricedItems.reduce((sum, item) => sum + item.total, 0);
    const deliveryFee =
      orderType === 'DELIVERY' ? Math.max(0, Number(feeSetting?.value || 0) || 0) : 0;
    const grandTotal = Math.round(subtotal + deliveryFee);
    const ordersCollection = await collection('Order');
    const [invoiceNo, customer] = await Promise.all([
      nextInvoiceNumber(prefixSetting?.value || 'INV-2026'),
      upsertCustomer(name, phone, address),
    ]);
    const orderDoc = newDoc('Order', {
      invoiceNo,
      customerId: customer._id,
      userId: staffUser.id,
      salesDayId: salesDay.id,
      orderType,
      source: 'ONLINE',
      status: 'PENDING',
      paymentStatus: 'UNPAID',
      subtotal,
      deliveryFee,
      grandTotal,
      paymentMethod,
      notes: clean(body.notes).slice(0, 300) || null,
    });
    // Order, items, toppings and the stock they use are written together in one transaction.
    try {
      await withTransaction(async (txn) => {
        await ordersCollection.insertOne(orderDoc, { session: txn });
        await insertOrderItems(orderDoc._id, pricedItems.map(toNewOrderItem), txn);
        await decrementStock(stockToTake, catalog, txn);
      });
    } catch (error) {
      if (error instanceof OutOfStockError) return badRequest(error.message);
      throw error;
    }
    const order = fromDb('Order', orderDoc);
    return NextResponse.json(
      {
        success: true,
        order: {
          id: order.id,
          invoiceNo: order.invoiceNo,
          status: order.status,
          grandTotal: order.grandTotal,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    logger.error('Online order error', error);
    return NextResponse.json({ error: 'Unable to place your order.' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const invoiceNo = clean(searchParams.get('invoiceNo'));
  const phone = clean(searchParams.get('phone'));
  const scope = clean(searchParams.get('scope'));
  if (!phone) return NextResponse.json({ error: 'Phone number is required.' }, { status: 400 });
  // `customer: { is: { phone } }`: phone is unique, so this is one customer (or none).
  const customer = await (
    await collection('Customer')
  ).findOne({ phone }, { projection: { _id: 1 } });
  const ordersCollection = await collection('Order');
  if (!invoiceNo) {
    const completedStatuses = ['COMPLETED', 'CANCELLED', 'REFUNDED'];
    const docs = customer
      ? await ordersCollection
          .find({
            source: 'ONLINE',
            customerId: customer._id,
            status: scope === 'history' ? { $in: completedStatuses } : { $nin: completedStatuses },
          })
          .sort({ createdAt: -1 })
          .toArray()
      : [];
    const items = docs.length
      ? await (
          await collection('OrderItem')
        )
          .find({ orderId: { $in: docs.map((doc) => doc._id) } })
          .toArray()
      : [];
    const orders = docs.map((doc) => {
      const order = fromDb('Order', doc);
      return {
        invoiceNo: order.invoiceNo,
        status: order.status,
        orderType: order.orderType,
        grandTotal: order.grandTotal,
        createdAt: order.createdAt,
        items: items
          .filter((item) => item.orderId.equals(doc._id))
          .map((item) => ({ productName: item.productName, quantity: item.quantity })),
      };
    });
    return NextResponse.json({ orders });
  }
  const doc = customer
    ? await ordersCollection.findOne({ invoiceNo, source: 'ONLINE', customerId: customer._id })
    : null;
  if (!doc) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  const found = fromDb('Order', doc);
  const order = {
    invoiceNo: found.invoiceNo,
    status: found.status,
    paymentStatus: found.paymentStatus,
    orderType: found.orderType,
    grandTotal: found.grandTotal,
    createdAt: found.createdAt,
  };
  return NextResponse.json({ order });
}
