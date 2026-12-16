/* Opens the store in the browser-test database (run by e2e/server.mts only). */
import { openSalesDay } from '../../src/lib/sales-day';
import { closeDb } from '../../scripts/ensure-indexes';

if (!process.env.DATABASE_URL?.startsWith('mongodb://127.0.0.1:')) {
  throw new Error('open-store is for the local browser-test database only.');
}

openSalesDay()
  .then(() => console.log('Browser-test store is open.'))
  .finally(closeDb);
