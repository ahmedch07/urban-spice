import type { ClientSession, ObjectId } from 'mongodb';
import { byId, collection, fromDb, groupBy, newDoc, type NewDocInput, type Plain } from './helpers';
import type {
  CustomerDoc,
  OrderDoc,
  OrderItemDoc,
  OrderItemToppingDoc,
  ProductDoc,
  RestaurantTableDoc,
  RiderDoc,
  UserDoc,
} from './schema';

/**
 * Orders with their relations, with the related documents joined in.
 * Used by the order, report and table routes.
 */

/** `true` = every field , a list = only those fields . */
type Selection<T> = true | readonly (keyof T)[];

export interface OrderInclude {
  table?: boolean;
  rider?: boolean;
  customer?: Selection<Plain<CustomerDoc>>;
  user?: Selection<Plain<UserDoc>>;
  items?: {
    toppings?: boolean;
    product?: Selection<Plain<ProductDoc>>;
  };
}

export type OrderItemToppingView = Plain<OrderItemToppingDoc>;

export type OrderItemView = Plain<OrderItemDoc> & {
  product?: Partial<Plain<ProductDoc>> | null;
  toppings?: OrderItemToppingView[];
};

export type OrderView = Plain<OrderDoc> & {
  table?: Plain<RestaurantTableDoc> | null;
  rider?: Plain<RiderDoc> | null;
  customer?: Partial<Plain<CustomerDoc>> | null;
  user?: Partial<Plain<UserDoc>> | null;
  items?: OrderItemView[];
};

function pick<T extends object>(full: T, selection: Selection<T>): Partial<T> {
  if (selection === true) return full;
  const out: Partial<T> = {};
  for (const key of selection) out[key] = full[key];
  return out;
}

function hex(id: ObjectId | null | undefined): string | null {
  return id ? id.toHexString() : null;
}

function uniqueIds(ids: (ObjectId | null | undefined)[]): ObjectId[] {
  const seen = new Map<string, ObjectId>();
  for (const id of ids) if (id) seen.set(id.toHexString(), id);
  return [...seen.values()];
}

/** Load order items (with the requested nested relations) for the given orders, grouped by order id. */
async function loadItems(
  orderIds: ObjectId[],
  include: NonNullable<OrderInclude['items']>,
  session?: ClientSession,
): Promise<Map<string, OrderItemView[]>> {
  const items = orderIds.length
    ? await (
        await collection('OrderItem')
      )
        .find({ orderId: { $in: orderIds } }, { session })
        .toArray()
    : [];

  const toppingsByItem = new Map<string, OrderItemToppingDoc[]>();
  if (include.toppings && items.length) {
    const toppings = await (
      await collection('OrderItemTopping')
    )
      .find({ orderItemId: { $in: items.map((item) => item._id) } }, { session })
      .toArray();
    for (const [key, list] of groupBy(toppings, (t) => t.orderItemId.toHexString()))
      toppingsByItem.set(key, list);
  }

  const productIds = include.product ? uniqueIds(items.map((item) => item.productId)) : [];
  const products = productIds.length
    ? byId(
        await (
          await collection('Product')
        )
          .find({ _id: { $in: productIds } }, { session })
          .toArray(),
      )
    : new Map<string, ProductDoc>();

  const grouped = new Map<string, OrderItemView[]>();
  for (const item of items) {
    const view: OrderItemView = fromDb('OrderItem', item);
    if (include.product) {
      const product = products.get(hex(item.productId) ?? '');
      view.product = product ? pick(fromDb('Product', product), include.product) : null;
    }
    if (include.toppings) {
      view.toppings = (toppingsByItem.get(item._id.toHexString()) ?? []).map((t) =>
        fromDb('OrderItemTopping', t),
      );
    }
    const key = item.orderId.toHexString();
    const list = grouped.get(key);
    if (list) list.push(view);
    else grouped.set(key, [view]);
  }
  return grouped;
}

/**
 * Turn order documents into API objects with the requested relations,
 * preserving the order of `orders`. Missing optional relations become null,
 * missing to-many relations [].
 */
export async function loadOrders(
  orders: OrderDoc[],
  include: OrderInclude,
  session?: ClientSession,
): Promise<OrderView[]> {
  if (orders.length === 0) return [];

  const [tables, riders, customers, users, items] = await Promise.all([
    include.table
      ? (async () => {
          const ids = uniqueIds(orders.map((o) => o.tableId));
          return byId(
            ids.length
              ? await (
                  await collection('RestaurantTable')
                )
                  .find({ _id: { $in: ids } }, { session })
                  .toArray()
              : [],
          );
        })()
      : null,
    include.rider
      ? (async () => {
          const ids = uniqueIds(orders.map((o) => o.riderId));
          return byId(
            ids.length
              ? await (await collection('Rider')).find({ _id: { $in: ids } }, { session }).toArray()
              : [],
          );
        })()
      : null,
    include.customer
      ? (async () => {
          const ids = uniqueIds(orders.map((o) => o.customerId));
          return byId(
            ids.length
              ? await (
                  await collection('Customer')
                )
                  .find({ _id: { $in: ids } }, { session })
                  .toArray()
              : [],
          );
        })()
      : null,
    include.user
      ? (async () => {
          const ids = uniqueIds(orders.map((o) => o.userId));
          return byId(
            ids.length
              ? await (await collection('User')).find({ _id: { $in: ids } }, { session }).toArray()
              : [],
          );
        })()
      : null,
    include.items
      ? loadItems(
          orders.map((o) => o._id),
          include.items,
          session,
        )
      : null,
  ]);

  return orders.map((order) => {
    const view: OrderView = fromDb('Order', order);
    if (tables) {
      const table = tables.get(hex(order.tableId) ?? '');
      view.table = table ? fromDb('RestaurantTable', table) : null;
    }
    if (riders) {
      const rider = riders.get(hex(order.riderId) ?? '');
      view.rider = rider ? fromDb('Rider', rider) : null;
    }
    if (customers && include.customer) {
      const customer = customers.get(hex(order.customerId) ?? '');
      view.customer = customer ? pick(fromDb('Customer', customer), include.customer) : null;
    }
    if (users && include.user) {
      const user = users.get(hex(order.userId) ?? '');
      // Order.user is required: fail the whole query when it is missing.
      if (!user)
        throw new Error(`Inconsistent query result: Order ${order._id.toHexString()} has no user`);
      view.user = pick(fromDb('User', user), include.user);
    }
    if (items) view.items = items.get(order._id.toHexString()) ?? [];
    return view;
  });
}

/** Single-order convenience wrapper around loadOrders. */
export async function loadOrder(
  order: OrderDoc,
  include: OrderInclude,
  session?: ClientSession,
): Promise<OrderView> {
  const [view] = await loadOrders([order], include, session);
  return view;
}

/** An order item to insert, with its toppings. */
export interface NewOrderItem {
  item: Omit<NewDocInput<OrderItemDoc>, 'orderId'>;
  toppings: Omit<NewDocInput<OrderItemToppingDoc>, 'orderItemId'>[];
}

/** Insert items and their toppings for an order. Pass the transaction session. */
export async function insertOrderItems(
  orderId: ObjectId,
  items: NewOrderItem[],
  session: ClientSession,
): Promise<void> {
  if (items.length === 0) return;
  const itemDocs: OrderItemDoc[] = [];
  const toppingDocs: OrderItemToppingDoc[] = [];
  for (const { item, toppings } of items) {
    const itemDoc = newDoc('OrderItem', { ...item, orderId });
    itemDocs.push(itemDoc);
    for (const topping of toppings) {
      toppingDocs.push(newDoc('OrderItemTopping', { ...topping, orderItemId: itemDoc._id }));
    }
  }
  await (await collection('OrderItem')).insertMany(itemDocs, { session });
  if (toppingDocs.length)
    await (await collection('OrderItemTopping')).insertMany(toppingDocs, { session });
}

/** Delete all items of an order and (cascade) their toppings. Pass the transaction session. */
export async function deleteOrderItems(orderId: ObjectId, session: ClientSession): Promise<void> {
  const orderItems = await collection('OrderItem');
  const itemIds = (
    await orderItems.find({ orderId }, { session, projection: { _id: 1 } }).toArray()
  ).map((i) => i._id);
  if (itemIds.length === 0) return;
  await (
    await collection('OrderItemTopping')
  ).deleteMany({ orderItemId: { $in: itemIds } }, { session });
  await orderItems.deleteMany({ _id: { $in: itemIds } }, { session });
}

/** Value kinds of the stored fields: String, String?, Float, Int. */
export type FieldKind = 'string' | 'string?' | 'float' | 'int';

/**
 * Check (and normalize) values written from request input, since MongoDB
 * stores anything. Wrong types throw, and the route answers 500 as before.
 * Int fields take any finite number and keep its integer part (1.5 → 1),
 * which is what the app has always stored. Undefined values are skipped
 * (they fall back to defaults). `data` is updated in place.
 */
export function assertFieldTypes(
  model: string,
  input: object,
  kinds: Record<string, FieldKind>,
): void {
  const data = input as Record<string, unknown>;
  for (const [field, kind] of Object.entries(kinds)) {
    const value = data[field];
    if (value === undefined) continue;
    if (kind === 'int' && typeof value === 'number' && Number.isFinite(value)) {
      const truncated = Math.trunc(value);
      if (Math.abs(truncated) <= 2147483647) {
        data[field] = truncated;
        continue;
      }
    }
    const ok =
      kind === 'string'
        ? typeof value === 'string'
        : kind === 'string?'
          ? value === null || typeof value === 'string'
          : kind === 'float' && typeof value === 'number' && Number.isFinite(value);
    if (!ok)
      throw new Error(`Invalid value for argument \`${field}\` of ${model}: expected ${kind}.`);
  }
}

/** Value kinds of the Order / OrderItem / OrderItemTopping fields written from request input. */
export const ORDER_FIELD_KINDS: Record<string, FieldKind> = {
  riderName: 'string?',
  riderPhone: 'string?',
  tableNo: 'string?',
  orderType: 'string',
  status: 'string',
  paymentStatus: 'string',
  subtotal: 'float',
  discount: 'float',
  discountType: 'string',
  tax: 'float',
  deliveryFee: 'float',
  grandTotal: 'float',
  paymentMethod: 'string',
  amountPaid: 'float',
  change: 'float',
  notes: 'string?',
};

export const ORDER_ITEM_FIELD_KINDS: Record<string, FieldKind> = {
  productName: 'string',
  flavorName: 'string?',
  sizeName: 'string?',
  crustName: 'string?',
  quantity: 'int',
  unitPrice: 'float',
  discount: 'float',
  total: 'float',
  specialInstructions: 'string?',
};

export const ORDER_ITEM_TOPPING_FIELD_KINDS: Record<string, FieldKind> = {
  toppingName: 'string',
  price: 'float',
};

/** Check a list of new items (and their toppings) against the stored field types. */
export function assertOrderItemTypes(items: NewOrderItem[]): void {
  for (const { item, toppings } of items) {
    assertFieldTypes('OrderItem', item, ORDER_ITEM_FIELD_KINDS);
    for (const topping of toppings)
      assertFieldTypes('OrderItemTopping', topping, ORDER_ITEM_TOPPING_FIELD_KINDS);
  }
}
