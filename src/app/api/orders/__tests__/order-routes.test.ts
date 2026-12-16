import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ObjectId } from 'mongodb';
import type { JWTPayload } from '@/lib/jwt';
import { FakeDb } from '@/test/fake-mongo';

/*
 * The order routes end to end (request → response → what is saved), on an
 * in-memory database. Only the MongoDB connection, the signed-in user and
 * Next's `after()` are replaced; pricing, stock, sales days and order
 * documents all run the real code.
 */

let db = new FakeDb();
let currentUser: JWTPayload | null = null;
let afterTasks: Array<() => unknown> = [];

vi.mock('@/lib/db/client', () => ({
  getDb: async () => db,
  getMongoClient: async () => {
    throw new Error('route tests never connect to a real database');
  },
  withTransaction: <T>(fn: (session: unknown) => Promise<T>) => db.transaction(fn),
}));
vi.mock('@/lib/auth', () => ({ getCurrentUser: async () => currentUser }));
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  after: (task: () => unknown) => {
    afterTasks.push(task);
  },
}));

const { newDoc } = await import('@/lib/db');
const ordersRoute = await import('../route');
const orderRoute = await import('../[id]/route');
const publicOrdersRoute = await import('../../public/orders/route');

/** Runs the work routes leave for after the response (table status, audit log). */
async function runAfterTasks() {
  const tasks = afterTasks;
  afterTasks = [];
  for (const task of tasks) await task();
}

let ip = 0;
function jsonRequest(url: string, method: string, body?: unknown) {
  ip += 1;
  return new Request(`http://localhost${url}`, {
    method,
    headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.0.0.${ip}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const hex = (id: ObjectId) => id.toHexString();

// The menu, as in the live data: one "Extra Topping" per size, and a flavor
// without a Medium price (sold at the fallback price at the counter).
function seed() {
  const staff = newDoc('User', {
    name: 'Manager',
    email: 'manager@example.com',
    password: 'x',
    role: 'MANAGER',
  });
  const pizzaCategory = newDoc('Category', { name: 'Pizza', slug: 'pizza' });
  const burgerCategory = newDoc('Category', { name: 'Burgers', slug: 'burgers' });
  const malaiBoti = newDoc('Product', {
    name: 'Malai Boti',
    basePrice: 500,
    isPizza: true,
    stock: 10,
    categoryId: pizzaCategory._id,
  });
  const burger = newDoc('Product', {
    name: 'Zinger Burger',
    basePrice: 650,
    stock: 2,
    categoryId: burgerCategory._id,
  });
  const retired = newDoc('Product', {
    name: 'Old Burger',
    basePrice: 400,
    active: false,
    categoryId: burgerCategory._id,
  });
  const flavor = newDoc('PizzaFlavor', { name: 'Malai Boti' });
  const small = newDoc('PizzaSize', { name: 'Small (7")', code: 'S' });
  const medium = newDoc('PizzaSize', { name: 'Medium (10")', code: 'M' });
  const large = newDoc('PizzaSize', { name: 'Large (13")', code: 'L' });
  const toppingSmall = newDoc('Topping', { name: 'Extra Topping Small', additionalPrice: 70 });
  const toppingLarge = newDoc('Topping', { name: 'Extra Topping Large', additionalPrice: 200 });
  const stuffed = newDoc('Crust', { name: 'Cheese Stuffed Crust', additionalPrice: 150 });
  const today = newDoc('SalesDay', { dateKey: '2026-12-16', status: 'OPEN' });
  const lastWeek = newDoc('SalesDay', { dateKey: '2026-12-09', status: 'CLOSED' });

  db.insert('User', staff);
  db.insert('Category', pizzaCategory, burgerCategory);
  db.insert('Product', malaiBoti, burger, retired);
  db.insert('PizzaFlavor', flavor);
  db.insert('PizzaSize', small, medium, large);
  db.insert(
    'PizzaFlavorPrice',
    newDoc('PizzaFlavorPrice', { flavorId: flavor._id, sizeId: small._id, price: 600 }),
    newDoc('PizzaFlavorPrice', { flavorId: flavor._id, sizeId: large._id, price: 1450 }),
  );
  db.insert('Topping', toppingSmall, toppingLarge);
  db.insert('Crust', stuffed);
  db.insert('SalesDay', today, lastWeek);
  db.insert('StoreSetting', newDoc('StoreSetting', { key: 'invoicePrefix', value: 'INV' }));

  currentUser = { userId: hex(staff._id), name: 'Manager', email: staff.email, role: 'MANAGER' };
  return {
    malaiBoti,
    burger,
    retired,
    flavor,
    medium,
    large,
    toppingSmall,
    stuffed,
    today,
    lastWeek,
  };
}

let menu: ReturnType<typeof seed>;
beforeEach(() => {
  db = new FakeDb();
  afterTasks = [];
  menu = seed();
});

const stockOf = (product: { _id: ObjectId }) =>
  db.all('Product').find((p) => (p._id as ObjectId).equals(product._id))?.stock;

/**
 * A large Malai Boti with the small "Extra Topping", as the POS sends it: the
 * flavor id in productId, and prices made up.
 */
const posLargePizza = () => ({
  productId: hex(menu.flavor._id),
  flavorId: hex(menu.flavor._id),
  sizeId: hex(menu.large._id),
  isPizza: true,
  quantity: 1,
  unitPrice: 1,
  totalPrice: 1,
  toppings: [{ toppingId: hex(menu.toppingSmall._id), name: 'Extra Topping Small', price: 1 }],
});

describe('POST /api/orders (POS checkout)', () => {
  it('charges menu prices, not the prices the browser sends', async () => {
    const res = await ordersRoute.POST(
      jsonRequest('/api/orders', 'POST', { items: [posLargePizza()] }),
    );
    expect(res.status).toBe(201);
    const { order } = await res.json();
    // Large 1450 + a topping at the Large rate 200, whatever topping was picked.
    expect(order.grandTotal).toBe(1650);
    expect(order.invoiceNo).toBe('INV-000001');
    expect(db.all('OrderItem')[0]).toMatchObject({ unitPrice: 1650, total: 1650 });
    // Booked under the Malai Boti product, not the flavor id or another pizza.
    expect(hex(db.all('OrderItem')[0].productId as ObjectId)).toBe(hex(menu.malaiBoti._id));
    expect(stockOf(menu.malaiBoti)).toBe(9);
  });

  it('refuses orders while the store is closed', async () => {
    db.all('SalesDay').forEach((day) => (day.status = 'CLOSED'));
    const res = await ordersRoute.POST(
      jsonRequest('/api/orders', 'POST', { items: [posLargePizza()] }),
    );
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe('STORE_CLOSED');
    expect(db.all('Order')).toHaveLength(0);
  });

  it('refuses to sell more than is in stock, and saves nothing', async () => {
    const res = await ordersRoute.POST(
      jsonRequest('/api/orders', 'POST', {
        items: [{ productId: hex(menu.burger._id), quantity: 3 }],
      }),
    );
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({
      error: 'Only 2 Zinger Burger left in stock.',
      code: 'OUT_OF_STOCK',
    });
    expect(db.all('Order')).toHaveLength(0);
    expect(stockOf(menu.burger)).toBe(2);
  });

  it('adds up repeated lines of one product before checking stock', async () => {
    const line = { productId: hex(menu.burger._id), quantity: 1 };
    const ok = await ordersRoute.POST(jsonRequest('/api/orders', 'POST', { items: [line, line] }));
    expect(ok.status).toBe(201);
    expect(stockOf(menu.burger)).toBe(0);

    const soldOut = await ordersRoute.POST(jsonRequest('/api/orders', 'POST', { items: [line] }));
    expect(soldOut.status).toBe(409);
    expect((await soldOut.json()).error).toBe('Zinger Burger is out of stock.');
  });

  it('rolls the order back when stock runs out while it is being saved', async () => {
    // Another till sells the last burgers between the stock check and the save.
    const products = db.collection('Product');
    const realUpdate = products.updateOne.bind(products);
    products.updateOne = async (filter, update) => {
      products.docs.forEach((p) => {
        if ((p._id as ObjectId).equals(menu.burger._id)) p.stock = 0;
      });
      return realUpdate(filter, update);
    };
    const res = await ordersRoute.POST(
      jsonRequest('/api/orders', 'POST', {
        items: [{ productId: hex(menu.burger._id), quantity: 1 }],
      }),
    );
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('Zinger Burger just ran out of stock.');
    expect(db.all('Order')).toHaveLength(0);
    expect(db.all('OrderItem')).toHaveLength(0);
  });
});

describe('POST /api/public/orders (customer website)', () => {
  const customer = { name: 'Ali', phone: '03001234567' };

  it('charges the same as the POS for the same pizza', async () => {
    const res = await publicOrdersRoute.POST(
      jsonRequest('/api/public/orders', 'POST', {
        customer,
        items: [
          {
            productId: hex(menu.malaiBoti._id),
            flavorId: hex(menu.flavor._id),
            sizeId: hex(menu.large._id),
            quantity: 1,
            toppingIds: [hex(menu.toppingSmall._id)],
          },
        ],
      }),
    );
    expect(res.status).toBe(201);
    expect((await res.json()).order.grandTotal).toBe(1650);
    expect(db.all('Order')[0]).toMatchObject({ source: 'ONLINE', salesDayId: menu.today._id });
  });

  it('sells a size without a listed price at the counter fallback price', async () => {
    const res = await publicOrdersRoute.POST(
      jsonRequest('/api/public/orders', 'POST', {
        customer,
        items: [
          {
            productId: hex(menu.malaiBoti._id),
            flavorId: hex(menu.flavor._id),
            sizeId: hex(menu.medium._id),
            crustId: hex(menu.stuffed._id),
            quantity: 2,
          },
        ],
      }),
    );
    expect(res.status).toBe(201);
    // (Medium fallback 1000 + stuffed crust 150) × 2
    expect((await res.json()).order.grandTotal).toBe(2300);
  });

  it('prices the burger add-on as at the counter', async () => {
    const res = await publicOrdersRoute.POST(
      jsonRequest('/api/public/orders', 'POST', {
        customer,
        items: [{ productId: hex(menu.burger._id), quantity: 1, extraTopping: true }],
      }),
    );
    expect(res.status).toBe(201);
    expect((await res.json()).order.grandTotal).toBe(750);
    expect(db.all('OrderItemTopping')[0]).toMatchObject({ toppingName: 'With Cheese', price: 100 });
  });

  it('does not sell products that are switched off', async () => {
    const res = await publicOrdersRoute.POST(
      jsonRequest('/api/public/orders', 'POST', {
        customer,
        items: [{ productId: hex(menu.retired._id), quantity: 1 }],
      }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Old Burger is no longer available.');
    expect(db.all('Order')).toHaveLength(0);
  });

  it('refuses more than is in stock', async () => {
    const res = await publicOrdersRoute.POST(
      jsonRequest('/api/public/orders', 'POST', {
        customer,
        items: [{ productId: hex(menu.burger._id), quantity: 5 }],
      }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Only 2 Zinger Burger left in stock.');
    expect(stockOf(menu.burger)).toBe(2);
  });
});

describe('PUT /api/orders/[id] (edit an order)', () => {
  it('re-prices edited items from the menu', async () => {
    const created = await ordersRoute.POST(
      jsonRequest('/api/orders', 'POST', { items: [posLargePizza()], isPendingPayment: true }),
    );
    const { order } = await created.json();

    const res = await orderRoute.PUT(
      jsonRequest(`/api/orders/${order.id}`, 'PUT', {
        items: [{ ...posLargePizza(), quantity: 2, unitPrice: 5 }],
      }),
      params(order.id),
    );
    expect(res.status).toBe(200);
    expect((await res.json()).order).toMatchObject({ subtotal: 3300, grandTotal: 3300 });
    expect(db.all('OrderItem')).toHaveLength(1);
  });
});

describe('DELETE /api/orders/[id]', () => {
  async function placeOrder() {
    const res = await ordersRoute.POST(
      jsonRequest('/api/orders', 'POST', { items: [posLargePizza()] }),
    );
    return (await res.json()).order.id as string;
  }

  it('lets a manager delete an order with its items and toppings', async () => {
    const id = await placeOrder();
    expect(db.all('OrderItemTopping')).toHaveLength(1);

    const res = await orderRoute.DELETE(jsonRequest(`/api/orders/${id}`, 'DELETE'), params(id));
    expect(res.status).toBe(200);
    await runAfterTasks();
    expect(db.all('Order')).toHaveLength(0);
    expect(db.all('OrderItem')).toHaveLength(0);
    expect(db.all('OrderItemTopping')).toHaveLength(0);
    expect(db.all('AuditLog').some((log) => log.action === 'DELETE_ORDER')).toBe(true);

    const again = await orderRoute.DELETE(jsonRequest(`/api/orders/${id}`, 'DELETE'), params(id));
    expect(again.status).toBe(404);
  });

  it('does not let a cashier delete orders', async () => {
    const id = await placeOrder();
    currentUser = { ...currentUser!, role: 'CASHIER' };
    const res = await orderRoute.DELETE(jsonRequest(`/api/orders/${id}`, 'DELETE'), params(id));
    expect(res.status).toBe(403);
    expect(db.all('Order')).toHaveLength(1);
  });
});

describe('GET /api/orders?range=today', () => {
  it('lists the open sales day, including orders after midnight, and nothing older', async () => {
    const afterMidnight = newDoc('Order', {
      invoiceNo: 'INV-000010',
      userId: currentUser!.userId,
      salesDayId: menu.today._id,
      subtotal: 500,
      grandTotal: 500,
      createdAt: new Date('2026-12-16T20:30:00Z'), // 1:30 AM on the 17th in Karachi
    });
    const older = newDoc('Order', {
      invoiceNo: 'INV-000009',
      userId: currentUser!.userId,
      salesDayId: menu.lastWeek._id,
      subtotal: 500,
      grandTotal: 500,
    });
    db.insert('Order', afterMidnight, older);

    const res = await ordersRoute.GET(jsonRequest('/api/orders?range=today', 'GET'));
    expect(res.status).toBe(200);
    const { orders } = await res.json();
    expect(orders.map((o: { invoiceNo: string }) => o.invoiceNo)).toEqual(['INV-000010']);
  });
});
