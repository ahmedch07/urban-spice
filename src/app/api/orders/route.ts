import { after, NextResponse } from 'next/server';
import type { Filter } from 'mongodb';
import {
  collection,
  containsInsensitive,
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
  insertOrderItems,
  loadOrder,
  loadOrders,
  ORDER_FIELD_KINDS,
  type NewOrderItem,
} from '@/lib/db/orders';
import { getCurrentUser } from '@/lib/auth';
import { generateInvoiceNumber, isValidObjectId } from '@/lib/utils';
import { getOrCreateActiveSalesDay } from '@/lib/sales-day';
import { errorMessage } from '@/lib/types';
import { parseBody } from '@/lib/validation';
import { createOrderSchema, type OrderItemInput } from './_lib/schemas';

export async function GET(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { searchParams } = new URL(request.url);
    const range = searchParams.get('range'); // today, all
    const status = searchParams.get('status');
    const paymentStatus = searchParams.get('paymentStatus');
    const orderType = searchParams.get('orderType');
    const source = searchParams.get('source');
    const tableId = searchParams.get('tableId');
    const riderId = searchParams.get('riderId');
    const search = searchParams.get('search');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');

    const whereClause: Filter<OrderDoc> = {};

    if (range === 'today') {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      whereClause.createdAt = { $gte: todayStart };
    }

    if (status && status !== 'ALL') {
      whereClause.status = status;
    }

    if (paymentStatus && paymentStatus !== 'ALL') {
      whereClause.paymentStatus = paymentStatus;
    }

    if (orderType && orderType !== 'ALL') {
      whereClause.orderType = orderType;
    }
    if (source && source !== 'ALL') whereClause.source = source;

    const tableObjectId = tableId && isValidObjectId(tableId) ? toObjectId(tableId) : null;
    if (tableObjectId) {
      whereClause.tableId = tableObjectId;
    }

    const riderObjectId = riderId && isValidObjectId(riderId) ? toObjectId(riderId) : null;
    if (riderObjectId) {
      whereClause.riderId = riderObjectId;
    }

    if (search && search.trim()) {
      const query = search.trim();
      whereClause.$or = [
        { invoiceNo: containsInsensitive(query) },
        { tableNo: containsInsensitive(query) },
        { riderName: containsInsensitive(query) },
      ];
    }

    // A non-integer limit/page or a negative skip is refused.
    const skip = (page - 1) * limit;
    if (!Number.isInteger(limit) || !Number.isInteger(skip) || skip < 0) {
      throw new Error('Invalid pagination');
    }

    const ordersCollection = await collection('Order');
    const totalCount = await ordersCollection.countDocuments(whereClause);
    // A negative `limit` returns the last |take| rows of the ordering
    // (after skipping from the end); take 0 returns nothing.
    const orderDocs =
      limit === 0
        ? []
        : limit > 0
          ? await ordersCollection
              .find(whereClause)
              .sort({ createdAt: -1 })
              .skip(skip)
              .limit(limit)
              .toArray()
          : (
              await ordersCollection
                .find(whereClause)
                .sort({ createdAt: 1 })
                .skip(skip)
                .limit(-limit)
                .toArray()
            ).reverse();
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
    console.error('Fetch orders error:', error);
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentUser();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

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
    const requestedProductIds = [
      ...new Set(
        items
          .map((item: OrderItemInput) => item.productId)
          .filter((id: unknown): id is string => typeof id === 'string' && isValidObjectId(id)),
      ),
    ];
    const requestedFlavorIds = [
      ...new Set(
        items
          .map((item: OrderItemInput) => item.flavorId)
          .filter((id: unknown): id is string => typeof id === 'string' && isValidObjectId(id)),
      ),
    ];
    const requestedSizeIds = [
      ...new Set(
        items
          .map((item: OrderItemInput) => item.sizeId)
          .filter((id: unknown): id is string => typeof id === 'string' && isValidObjectId(id)),
      ),
    ];
    const requestedCrustIds = [
      ...new Set(
        items
          .map((item: OrderItemInput) => item.crustId)
          .filter((id: unknown): id is string => typeof id === 'string' && isValidObjectId(id)),
      ),
    ];
    const requestedToppingIds = [
      ...new Set(
        items
          .flatMap((item: OrderItemInput) =>
            Array.isArray(item.toppings) ? item.toppings.map((topping) => topping.toppingId) : [],
          )
          .filter((id: unknown): id is string => typeof id === 'string' && isValidObjectId(id)),
      ),
    ];
    const needsPizzaFallbackProduct = items.some(
      (item: OrderItemInput) =>
        item.isPizza && (!item.productId || !isValidObjectId(item.productId)),
    );
    const [
      settings,
      ordersCollection,
      customers,
      riders,
      tables,
      users,
      products,
      flavors,
      sizes,
      crusts,
      toppings,
    ] = await Promise.all([
      collection('StoreSetting'),
      collection('Order'),
      collection('Customer'),
      collection('Rider'),
      collection('RestaurantTable'),
      collection('User'),
      collection('Product'),
      collection('PizzaFlavor'),
      collection('PizzaSize'),
      collection('Crust'),
      collection('Topping'),
    ]);

    const tableLookup = isValidObjectId(tableId)
      ? tables.findOne({ _id: toObjectId(tableId) ?? undefined })
      : requestedTableNo
        ? tables.findOne({
            $or: [
              {
                name: {
                  $regex: `^${containsInsensitive(requestedTableNo).$regex}$`,
                  $options: 'i',
                },
              },
              { number: Number(requestedTableNo.replace(/\D/g, '')) || -1 },
            ],
          })
        : Promise.resolve(null);
    const idsOnly = { projection: { _id: 1 } } as const;

    // All independent reads run together so checkout is not held up by round trips.
    const [
      prefixResult,
      orderCount,
      existingCustomer,
      existingRider,
      existingTable,
      sessionUser,
      fallbackUser,
      customPizzaProduct,
      productIds,
      flavorIds,
      sizeIds,
      crustIds,
      toppingIds,
      salesDay,
    ] = await Promise.all([
      settings.findOne({ key: 'invoicePrefix' }).catch(() => null),
      ordersCollection.countDocuments(),
      isValidObjectId(customerId)
        ? customers.findOne({ _id: toObjectId(customerId) ?? undefined })
        : Promise.resolve(null),
      isValidObjectId(riderId)
        ? riders.findOne({ _id: toObjectId(riderId) ?? undefined })
        : Promise.resolve(null),
      tableLookup,
      isValidObjectId(session.userId)
        ? users.findOne({ _id: toObjectId(session.userId) ?? undefined })
        : Promise.resolve(null),
      users.findOne({}),
      needsPizzaFallbackProduct ? products.findOne({ isPizza: true }) : Promise.resolve(null),
      requestedProductIds.length
        ? products.find({ _id: { $in: toObjectIds(requestedProductIds) } }, idsOnly).toArray()
        : Promise.resolve([]),
      requestedFlavorIds.length
        ? flavors.find({ _id: { $in: toObjectIds(requestedFlavorIds) } }, idsOnly).toArray()
        : Promise.resolve([]),
      requestedSizeIds.length
        ? sizes.find({ _id: { $in: toObjectIds(requestedSizeIds) } }, idsOnly).toArray()
        : Promise.resolve([]),
      requestedCrustIds.length
        ? crusts.find({ _id: { $in: toObjectIds(requestedCrustIds) } }, idsOnly).toArray()
        : Promise.resolve([]),
      requestedToppingIds.length
        ? toppings.find({ _id: { $in: toObjectIds(requestedToppingIds) } }, idsOnly).toArray()
        : Promise.resolve([]),
      getOrCreateActiveSalesDay(),
    ]);

    const invoiceNo = generateInvoiceNumber(prefixResult?.value || 'INV-2026', orderCount + 1);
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
    const validProductIds = new Set(productIds.map((p) => p._id.toHexString()));
    const validFlavorIds = new Set(flavorIds.map((f) => f._id.toHexString()));
    const validSizeIds = new Set(sizeIds.map((s) => s._id.toHexString()));
    const validCrustIds = new Set(crustIds.map((c) => c._id.toHexString()));
    const validToppingIds = new Set(toppingIds.map((t) => t._id.toHexString()));

    // Calculate Totals server-side
    let calculatedSubtotal = 0;
    for (const item of items) {
      let itemTotal = Number(item.unitPrice || 0) * Number(item.quantity || 1);
      if (item.toppings && Array.isArray(item.toppings)) {
        const toppingsCost = item.toppings.reduce(
          (sum: number, t) => sum + Number(t.price || 0),
          0,
        );
        itemTotal += toppingsCost * Number(item.quantity || 1);
      }
      calculatedSubtotal += itemTotal;
    }

    const discountAmount =
      discountType === 'PERCENTAGE' ? (calculatedSubtotal * (discount || 0)) / 100 : discount || 0;

    const afterDiscount = Math.max(0, calculatedSubtotal - discountAmount);
    const taxAmount = (afterDiscount * (tax || 0)) / 100;
    const finalDeliveryFee = orderType === 'DELIVERY' ? Number(deliveryFee || 0) : 0;
    const grandTotal = Math.round(afterDiscount + taxAmount + finalDeliveryFee);

    const isUnpaid =
      isPendingPayment ||
      explicitPaymentStatus === 'UNPAID' ||
      (amountPaid !== undefined && amountPaid < grandTotal);
    const finalPaymentStatus = isUnpaid ? 'UNPAID' : 'PAID';
    const orderStatus = isUnpaid ? 'PENDING' : 'COMPLETED';
    const finalAmountPaid = isUnpaid ? amountPaid || 0 : (amountPaid ?? grandTotal);
    const change = isUnpaid ? 0 : Math.max(0, finalAmountPaid - grandTotal);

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

    const orderItems: NewOrderItem[] = items.map((item: OrderItemInput) => {
      let pId =
        item.productId && isValidObjectId(item.productId) && validProductIds.has(item.productId)
          ? item.productId
          : null;
      if (!pId && item.isPizza && customPizzaProduct) {
        pId = customPizzaProduct._id.toHexString();
      }

      const fId =
        item.flavorId && isValidObjectId(item.flavorId) && validFlavorIds.has(item.flavorId)
          ? item.flavorId
          : null;
      const sId =
        item.sizeId && isValidObjectId(item.sizeId) && validSizeIds.has(item.sizeId)
          ? item.sizeId
          : null;
      const cId =
        item.crustId && isValidObjectId(item.crustId) && validCrustIds.has(item.crustId)
          ? item.crustId
          : null;

      const itemToppings = Array.isArray(item.toppings)
        ? item.toppings.map((t) => {
            const tId =
              t.toppingId && isValidObjectId(t.toppingId) && validToppingIds.has(t.toppingId)
                ? t.toppingId
                : null;
            return {
              toppingId: tId,
              toppingName: t.name || 'Extra Topping',
              price: Number(t.price || 0),
            };
          })
        : [];

      return {
        item: {
          productId: pId,
          flavorId: fId,
          sizeId: sId,
          crustId: cId,
          productName: item.productName || 'Menu Item',
          flavorName: item.flavorName || null,
          sizeName: item.sizeName || null,
          crustName: item.crustName || null,
          quantity: Number(item.quantity || 1),
          unitPrice: Number(item.unitPrice || 0),
          discount: Number(item.itemDiscount || 0),
          total: Number(item.totalPrice || 0),
          specialInstructions: item.specialInstructions || null,
        },
        toppings: itemToppings,
      };
    });

    // MongoDB stores any type, so refuse values of the wrong type here.
    assertFieldTypes('Order', orderData, ORDER_FIELD_KINDS);
    assertOrderItemTypes(orderItems);

    // Save the bill first (order, items and toppings together in one
    // transaction). Auxiliary updates run after the response, so they never
    // hold up the cashier's receipt screen.
    const orderDoc = newDoc('Order', orderData);
    await withTransaction(async (txn) => {
      await ordersCollection.insertOne(orderDoc, { session: txn });
      await insertOrderItems(orderDoc._id, orderItems, txn);
    });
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
        ...items
          .filter((item: OrderItemInput): item is OrderItemInput & { productId: string } =>
            Boolean(
              item.productId &&
              isValidObjectId(item.productId) &&
              validProductIds.has(item.productId),
            ),
          )
          .map((item) =>
            products.updateOne(
              { _id: toObjectId(item.productId) ?? undefined },
              // stock is a whole number: a fractional quantity counts as its integer part.
              {
                $inc: { stock: -Math.trunc(Number(item.quantity || 1)) },
                $set: touched('Product'),
              },
            ),
          ),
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
    console.error('Order creation error:', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Failed to create order') },
      { status: 500 },
    );
  }
}
