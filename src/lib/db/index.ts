/**
 * Database access: the official MongoDB Node.js driver, nothing in between.
 *
 *   import { collection, fromDb, newDoc, toObjectId } from '@/lib/db';
 *   const orders = await collection('Order');
 *   const doc = await orders.findOne({ _id: toObjectId(id) });
 */
export { getDb, getMongoClient, withTransaction } from './client';
export * from './helpers';
export type * from './schema';
