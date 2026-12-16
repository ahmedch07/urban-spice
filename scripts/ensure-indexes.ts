/**
 * Creates the indexes the app relies on.
 * Safe to run any number of times: createIndex is a no-op when the index
 * already exists with the same name and keys.
 *
 *   npx tsx scripts/ensure-indexes.ts
 */
import type { Db, IndexSpecification } from 'mongodb';
import { getDb, getMongoClient } from '../src/lib/db';

interface IndexDef {
  collection: string;
  key: IndexSpecification;
  name: string;
  unique?: boolean;
  expireAfterSeconds?: number;
}

// Names match the indexes already in the database, so running it again changes nothing.
const INDEXES: IndexDef[] = [
  { collection: 'User', key: { email: 1 }, name: 'User_email_key', unique: true },
  { collection: 'Customer', key: { phone: 1 }, name: 'Customer_phone_key', unique: true },
  { collection: 'Rider', key: { phone: 1 }, name: 'Rider_phone_key', unique: true },
  {
    collection: 'RestaurantTable',
    key: { name: 1 },
    name: 'RestaurantTable_name_key',
    unique: true,
  },
  {
    collection: 'RestaurantTable',
    key: { number: 1 },
    name: 'RestaurantTable_number_key',
    unique: true,
  },
  { collection: 'Category', key: { name: 1 }, name: 'Category_name_key', unique: true },
  { collection: 'Category', key: { slug: 1 }, name: 'Category_slug_key', unique: true },
  { collection: 'Product', key: { SKU: 1 }, name: 'Product_SKU_key', unique: true },
  { collection: 'PizzaFlavor', key: { name: 1 }, name: 'PizzaFlavor_name_key', unique: true },
  { collection: 'PizzaSize', key: { name: 1 }, name: 'PizzaSize_name_key', unique: true },
  {
    collection: 'PizzaFlavorPrice',
    key: { flavorId: 1, sizeId: 1 },
    name: 'PizzaFlavorPrice_flavorId_sizeId_key',
    unique: true,
  },
  { collection: 'Crust', key: { name: 1 }, name: 'Crust_name_key', unique: true },
  { collection: 'Topping', key: { name: 1 }, name: 'Topping_name_key', unique: true },
  { collection: 'SalesDay', key: { dateKey: 1 }, name: 'SalesDay_dateKey_idx' },
  { collection: 'SalesDay', key: { status: 1 }, name: 'SalesDay_status_idx' },
  { collection: 'SalesDay', key: { closedAt: 1 }, name: 'SalesDay_closedAt_idx' },
  // Order lists, the "has anything changed" poll, reports and order loading.
  // No two orders may share an invoice number.
  { collection: 'Order', key: { invoiceNo: 1 }, name: 'Order_invoiceNo_key', unique: true },
  { collection: 'Order', key: { createdAt: -1 }, name: 'Order_createdAt_idx' },
  { collection: 'Order', key: { salesDayId: 1 }, name: 'Order_salesDayId_idx' },
  { collection: 'OrderItem', key: { orderId: 1 }, name: 'OrderItem_orderId_idx' },
  {
    collection: 'OrderItemTopping',
    key: { orderItemId: 1 },
    name: 'OrderItemTopping_orderItemId_idx',
  },
  // Rate-limit windows delete themselves once they end.
  {
    collection: 'RateLimit',
    key: { expiresAt: 1 },
    name: 'RateLimit_expiresAt_ttl',
    expireAfterSeconds: 0,
  },
];

export async function ensureIndexes(db: Db): Promise<void> {
  for (const index of INDEXES) {
    await db.collection(index.collection).createIndex(index.key, {
      name: index.name,
      ...(index.unique ? { unique: true } : {}),
      ...(index.expireAfterSeconds !== undefined
        ? { expireAfterSeconds: index.expireAfterSeconds }
        : {}),
    });
  }
  console.log(`Ensured ${INDEXES.length} indexes.`);
}

/** Load .env; variables already set in the environment win. */
export function loadEnv(): void {
  try {
    process.loadEnvFile();
  } catch {
    // No .env file: rely on the environment.
  }
}

/** Close the shared client so the script can exit. */
export async function closeDb(): Promise<void> {
  try {
    await (await getMongoClient()).close();
  } catch {
    // Never connected.
  }
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/ensure-indexes.ts')) {
  loadEnv();
  getDb()
    .then(ensureIndexes)
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(closeDb);
}
