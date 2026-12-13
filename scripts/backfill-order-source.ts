/**
 *   npx tsx scripts/backfill-order-source.ts
 */
import { getDb } from '../src/lib/db';
import { closeDb, loadEnv } from './ensure-indexes';

// MongoDB does not materialize defaults on documents that already exist.
// Mark historical records explicitly so POS/ONLINE filters include them.
loadEnv();

async function main() {
  const db = await getDb();
  const result = await db.command({
    update: 'Order',
    updates: [{ q: { source: { $exists: false } }, u: { $set: { source: 'POS' } }, multi: true }],
  });
  console.log('Order-source backfill complete:', result);
}

main().finally(closeDb);
