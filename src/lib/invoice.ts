import { collection, getDb } from '@/lib/db';
import { generateInvoiceNumber } from '@/lib/utils';

interface CounterDoc {
  _id: string;
  seq: number;
}

const INVOICE_COUNTER = 'invoice';

/** The running number at the end of an invoice number (INV-000142 → 142), or 0. */
export function invoiceSequenceOf(invoiceNo: string | null | undefined): number {
  const match = invoiceNo?.match(/(\d+)\s*$/);
  return match ? Number(match[1]) : 0;
}

/** Highest running number used so far, to start the counter after it. */
async function highestInvoiceSequence(): Promise<number> {
  const orders = await (
    await collection('Order')
  )
    .find({}, { projection: { invoiceNo: 1 } })
    .toArray();
  return orders.reduce((max, order) => Math.max(max, invoiceSequenceOf(order.invoiceNo)), 0);
}

/**
 * Next invoice number, e.g. INV-000143.
 *
 * Taken from a counter that MongoDB increments atomically, so two orders at the
 * same moment never share a number, and deleting an order never frees one for reuse
 * (which counting the orders did). The first call starts the counter after the
 * highest number already used.
 */
export async function nextInvoiceNumber(prefix: string): Promise<string> {
  const counters = (await getDb()).collection<CounterDoc>('Counter');
  const increment = () =>
    counters.findOneAndUpdate(
      { _id: INVOICE_COUNTER },
      { $inc: { seq: 1 } },
      { returnDocument: 'after' },
    );

  let counter = await increment();
  if (!counter) {
    const start = await highestInvoiceSequence();
    // Two first calls at once: only one insert wins (same _id); both then increment.
    await counters.insertOne({ _id: INVOICE_COUNTER, seq: start }).catch((error) => {
      if (error?.code !== 11000) throw error;
    });
    counter = await increment();
  }
  if (!counter) throw new Error('Could not allocate an invoice number.');
  return generateInvoiceNumber(prefix, counter.seq);
}
