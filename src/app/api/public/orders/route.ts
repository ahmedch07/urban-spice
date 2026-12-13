import { NextResponse } from 'next/server';
import {
  collection,
  fromDb,
  newDoc,
  toObjectIds,
  touched,
  withTransaction,
  type CustomerDoc,
} from '@/lib/db';
import { insertOrderItems } from '@/lib/db/orders';
import { generateInvoiceNumber, isValidObjectId } from '@/lib/utils';
import { getOrCreateActiveSalesDay } from '@/lib/sales-day';
import { rateLimit, clientIp } from '@/lib/rate-limit';
import { z } from 'zod';
import { badRequest, parseBody } from '@/lib/validation';

const clean = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** '' and null from the cart mean "not chosen". */
const optionalId = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  z.string().refine(isValidObjectId, 'Invalid id').optional(),
);

const publicOrderItemSchema = z.object({
  productId: z
    .string({ required_error: 'One or more menu items are no longer available.' })
    .refine(isValidObjectId, 'One or more menu items are no longer available.'),
  flavorId: optionalId,
  sizeId: optionalId,
  crustId: optionalId,
  quantity: z.coerce
    .number()
    .int()
    .min(1, 'Quantity must be at least 1.')
    .max(20, 'You can order at most 20 of one item.'),
  toppingIds: z
    .array(z.string().refine(isValidObjectId, 'A selected topping is unavailable.'))
    .max(10, 'Too many toppings on one item.')
    .default([]),
  extraTopping: z.boolean().optional(),
  specialInstructions: z.string().max(300).optional(),
});

const publicOrderSchema = z.object({
  customer: z.object(
    {
      name: z
        .string({ required_error: 'Please enter a valid name and contact number.' })
        .trim()
        .min(2, 'Please enter a valid name and contact number.')
        .max(80, 'Name is too long.'),
      phone: z
        .string({ required_error: 'Please enter a valid name and contact number.' })
        .trim()
        .min(5, 'Please enter a valid name and contact number.')
        .max(20, 'Contact number is too long.')
        .regex(/^[0-9+\-\s()]+$/, 'Please enter a valid contact number.'),
      address: z.string().trim().max(300, 'Address is too long.').optional().default(''),
    },
    { required_error: 'Please enter a valid name and contact number.' },
  ),
  orderType: z.enum(['DELIVERY', 'TAKEAWAY']).default('TAKEAWAY'),
  paymentMethod: z.enum(['CASH', 'CARD', 'ONLINE']).default('CASH'),
  items: z
    .array(publicOrderItemSchema, {
      required_error: 'Your cart is empty or contains too many items.',
    })
    .min(1, 'Your cart is empty or contains too many items.')
    .max(30, 'Your cart is empty or contains too many items.'),
  notes: z.string().max(300).optional(),
});

type ItemIdKey = 'productId' | 'flavorId' | 'sizeId' | 'crustId';

function getPosExtraTopping(product: { name: string; category?: { slug: string } | null }) {
  const category = product.category?.slug?.toLowerCase() || '';
  const name = product.name.toLowerCase();

  if (category === 'pasta')
    return {
      id: null,
      name: 'Extra Topping',
      additionalPrice: name.includes('(half)') ? 70 : 150,
    };
  if (category === 'sandwiches') return { id: null, name: 'Extra Topping', additionalPrice: 150 };
  if (category === 'burgers') return { id: null, name: 'With Cheese', additionalPrice: 100 };
  if (name === 'loaded fries') return { id: null, name: 'Extra Topping', additionalPrice: 150 };

  return null;
}

/** The first active staff account (by creation), which online orders are booked under. */
async function findStaffUser(): Promise<{ id: string } | null> {
  const user = await (
    await collection('User')
  ).findOne({ active: true }, { sort: { createdAt: 1 }, projection: { _id: 1 } });
  return user ? { id: user._id.toHexString() } : null;
}

/** Orderable products with their category slug. */
async function findProducts(ids: string[]) {
  const docs = await (
    await collection('Product')
  )
    .find({ _id: { $in: toObjectIds(ids) }, active: true, stock: { $gt: 0 } })
    .toArray();
  const categoryIds = [
    ...new Map(docs.map((doc) => [doc.categoryId.toHexString(), doc.categoryId])).values(),
  ];
  const categories = categoryIds.length
    ? await (
        await collection('Category')
      )
        .find({ _id: { $in: categoryIds } }, { projection: { _id: 1, slug: 1 } })
        .toArray()
    : [];
  const slugById = new Map(
    categories.map((category) => [category._id.toHexString(), category.slug]),
  );
  return docs.map((doc) => {
    const product = fromDb('Product', doc);
    const slug = slugById.get(product.categoryId);
    return {
      id: product.id,
      name: product.name,
      basePrice: product.basePrice,
      isPizza: product.isPizza,
      stock: product.stock,
      category: slug === undefined ? null : { slug },
    };
  });
}

/** Active flavors with their per-size prices. */
async function findFlavors(ids: string[]) {
  const docs = await (
    await collection('PizzaFlavor')
  )
    .find({ _id: { $in: toObjectIds(ids) }, active: true })
    .toArray();
  const prices = docs.length
    ? await (
        await collection('PizzaFlavorPrice')
      )
        .find({ flavorId: { $in: docs.map((doc) => doc._id) } })
        .toArray()
    : [];
  return docs.map((doc) => ({
    id: doc._id.toHexString(),
    name: doc.name,
    flavorPrices: prices
      .filter((price) => price.flavorId.equals(doc._id))
      .map((price) => ({ sizeId: price.sizeId.toHexString(), price: price.price })),
  }));
}

/** Find the customer by phone: update name (and address if given), or create. */
async function upsertCustomer(name: string, phone: string, address: string): Promise<CustomerDoc> {
  const update: Partial<CustomerDoc> = {
    name,
    ...(address ? { address } : {}),
    ...touched('Customer'),
  };
  const { _id, ...insertOnly } = newDoc('Customer', { name, phone, address: address || null });
  const onInsert: Partial<CustomerDoc> = { _id, ...insertOnly };
  for (const key of Object.keys(update) as (keyof CustomerDoc)[]) delete onInsert[key];
  const customer = await (
    await collection('Customer')
  ).findOneAndUpdate(
    { phone },
    { $set: update, $setOnInsert: onInsert },
    { upsert: true, returnDocument: 'after' },
  );
  if (!customer) throw new Error('Customer upsert failed');
  return customer;
}

export async function POST(request: Request) {
  // 5 orders per IP per 10 minutes keeps spam orders off the kitchen screen.
  const limit = rateLimit(`public-order:${clientIp(request)}`, 5, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many orders from this device. Please wait a few minutes and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
    );
  }

  try {
    const parsed = await parseBody(request, publicOrderSchema, { showPath: false });
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;
    const { name, phone, address } = body.customer;
    const { orderType, paymentMethod, items } = body;

    if (orderType === 'DELIVERY' && address.length < 5)
      return badRequest('A delivery address is required for delivery orders.');

    const idsFrom = (key: ItemIdKey): string[] => [
      ...new Set(items.map((item) => item[key]).filter((id): id is string => Boolean(id))),
    ];
    const productIds = idsFrom('productId');
    const flavorIds = idsFrom('flavorId');
    const sizeIds = idsFrom('sizeId');
    const crustIds = idsFrom('crustId');
    const toppingIds = [...new Set(items.flatMap((item) => item.toppingIds))];

    const [staffUser, products, flavors, sizes, crusts, toppings, feeSetting, prefixSetting] =
      await Promise.all([
        findStaffUser(),
        findProducts(productIds),
        findFlavors(flavorIds),
        (async () =>
          (
            await (
              await collection('PizzaSize')
            )
              .find({ _id: { $in: toObjectIds(sizeIds) } })
              .toArray()
          ).map((doc) => {
            const size = fromDb('PizzaSize', doc);
            return { id: size.id, name: size.name };
          }))(),
        (async () =>
          (
            await (
              await collection('Crust')
            )
              .find({ _id: { $in: toObjectIds(crustIds) }, active: true })
              .toArray()
          ).map((doc) => {
            const crust = fromDb('Crust', doc);
            return { id: crust.id, name: crust.name, additionalPrice: crust.additionalPrice };
          }))(),
        (async () =>
          (
            await (
              await collection('Topping')
            )
              .find({ _id: { $in: toObjectIds(toppingIds) }, active: true, stock: { $gt: 0 } })
              .toArray()
          ).map((doc) => {
            const topping = fromDb('Topping', doc);
            return { id: topping.id, name: topping.name, additionalPrice: topping.additionalPrice };
          }))(),
        (async () => (await collection('StoreSetting')).findOne({ key: 'defaultDeliveryFee' }))(),
        (async () => (await collection('StoreSetting')).findOne({ key: 'invoicePrefix' }))(),
      ]);
    if (!staffUser)
      return NextResponse.json(
        { error: 'Online ordering is not configured with a staff account yet.' },
        { status: 503 },
      );
    const productById = new Map(products.map((p) => [p.id, p]));
    const flavorById = new Map(flavors.map((f) => [f.id, f]));
    const sizeById = new Map(sizes.map((s) => [s.id, s]));
    const crustById = new Map(crusts.map((c) => [c.id, c]));
    const toppingById = new Map(toppings.map((t) => [t.id, t]));
    type ProductRow = (typeof products)[number];
    type FlavorRow = (typeof flavors)[number];
    type SizeRow = (typeof sizes)[number];
    type CrustRow = (typeof crusts)[number];
    /** `id` is null for the POS "Extra Topping", which is not a Topping document. */
    type ToppingRow = { id: string | null; name: string; additionalPrice: number };

    let subtotal = 0;
    const normalizedItems: Array<{
      product: ProductRow;
      flavor: FlavorRow | null;
      size: SizeRow | null;
      crust: CrustRow | null;
      quantity: number;
      unitPrice: number;
      total: number;
      toppings: ToppingRow[];
      note: string;
    }> = [];
    const productQuantity = new Map<string, number>();
    for (const raw of items) {
      const { quantity } = raw;
      const product = productById.get(raw.productId);
      if (!product)
        return NextResponse.json(
          { error: 'One or more menu items are no longer available.' },
          { status: 400 },
        );
      const runningQuantity = (productQuantity.get(product.id) || 0) + quantity;
      if (runningQuantity > product.stock)
        return NextResponse.json(
          { error: `${product.name} does not have enough stock.` },
          { status: 400 },
        );
      productQuantity.set(product.id, runningQuantity);

      let unitPrice = product.basePrice;
      let flavor: FlavorRow | null = null;
      let size: SizeRow | null = null;
      let crust: CrustRow | null = null;
      if (product.isPizza) {
        flavor = flavorById.get(raw.flavorId ?? '') ?? null;
        size = sizeById.get(raw.sizeId ?? '') ?? null;
        if (!flavor || !size)
          return NextResponse.json(
            { error: `Please choose a flavor and size for ${product.name}.` },
            { status: 400 },
          );
        const sizeId = size.id;
        const listedPrice = flavor.flavorPrices.find((p) => p.sizeId === sizeId);
        if (!listedPrice)
          return NextResponse.json(
            { error: 'This pizza combination is unavailable.' },
            { status: 400 },
          );
        unitPrice = listedPrice.price;
        if (raw.crustId) {
          crust = crustById.get(raw.crustId) ?? null;
          if (!crust)
            return NextResponse.json({ error: 'Selected crust is unavailable.' }, { status: 400 });
          unitPrice += crust.additionalPrice;
        }
      }
      const requestedToppings = [...new Set(raw.toppingIds)];
      const itemToppings = requestedToppings
        .map((id) => toppingById.get(id))
        .filter((topping) => topping !== undefined);
      if (itemToppings.length !== requestedToppings.length)
        return NextResponse.json({ error: 'A selected topping is unavailable.' }, { status: 400 });
      const extraTopping = raw.extraTopping === true ? getPosExtraTopping(product) : null;
      const finalToppings: ToppingRow[] = extraTopping
        ? [...itemToppings, extraTopping]
        : itemToppings;
      const toppingsPrice = finalToppings.reduce(
        (sum, topping) => sum + Number(topping.additionalPrice || 0),
        0,
      );
      const total = (unitPrice + toppingsPrice) * quantity;
      subtotal += total;
      normalizedItems.push({
        product,
        flavor,
        size,
        crust,
        quantity,
        unitPrice,
        total,
        toppings: finalToppings,
        note: clean(raw.specialInstructions).slice(0, 300),
      });
    }
    const deliveryFee =
      orderType === 'DELIVERY' ? Math.max(0, Number(feeSetting?.value || 0) || 0) : 0;
    const grandTotal = Math.round(subtotal + deliveryFee);
    const ordersCollection = await collection('Order');
    const [orderCount, salesDay, customer] = await Promise.all([
      ordersCollection.countDocuments(),
      getOrCreateActiveSalesDay(),
      upsertCustomer(name, phone, address),
    ]);
    const invoiceNo = generateInvoiceNumber(prefixSetting?.value || 'INV-2026', orderCount + 1);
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
    // Order, items and toppings are written together in one transaction.
    // The POS extra topping has no Topping document, so it is stored with toppingId null.
    await withTransaction(async (txn) => {
      await ordersCollection.insertOne(orderDoc, { session: txn });
      await insertOrderItems(
        orderDoc._id,
        normalizedItems.map((item) => ({
          item: {
            productId: item.product.id,
            productName: item.product.name,
            flavorId: item.flavor?.id || null,
            flavorName: item.flavor?.name || null,
            sizeId: item.size?.id || null,
            sizeName: item.size?.name || null,
            crustId: item.crust?.id || null,
            crustName: item.crust?.name || null,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.total,
            specialInstructions: item.note || null,
          },
          toppings: item.toppings.map((topping) => ({
            toppingId: topping.id,
            toppingName: topping.name,
            price: topping.additionalPrice,
          })),
        })),
        txn,
      );
    });
    const order = fromDb('Order', orderDoc);
    const productsCollection = await collection('Product');
    await Promise.all(
      [...productQuantity].map(async ([id, quantity]) => {
        const result = await productsCollection.updateOne(
          { _id: toObjectIds([id])[0] },
          { $inc: { stock: -quantity }, $set: touched('Product') },
        );
        // Fail if the product no longer exists.
        if (result.matchedCount === 0) throw new Error('Record to update not found.');
      }),
    );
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
    console.error('Online order error:', error);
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
