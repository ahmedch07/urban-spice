import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeCollection } from './fake-collection';

let counters: FakeCollection<{ _id: string; seq: number }>;
let savedInvoiceNos: string[] = [];

vi.mock('@/lib/db', () => ({
  getDb: async () => ({ collection: () => counters }),
  collection: async () => ({
    find: () => ({ toArray: async () => savedInvoiceNos.map((invoiceNo) => ({ invoiceNo })) }),
  }),
}));

const { invoiceSequenceOf, nextInvoiceNumber } = await import('../invoice');

beforeEach(() => {
  counters = new FakeCollection();
  savedInvoiceNos = [];
});

describe('invoiceSequenceOf', () => {
  it('reads the running number at the end', () => {
    expect(invoiceSequenceOf('INV-000142')).toBe(142);
    expect(invoiceSequenceOf('INV-2026-000011')).toBe(11);
    expect(invoiceSequenceOf('no number')).toBe(0);
    expect(invoiceSequenceOf(null)).toBe(0);
  });
});

describe('nextInvoiceNumber', () => {
  it('starts after the highest number already used, whatever its prefix', async () => {
    savedInvoiceNos = ['INV-2026-000011', 'INV-000142', 'INV-000011'];
    expect(await nextInvoiceNumber('INV')).toBe('INV-000143');
    expect(await nextInvoiceNumber('INV')).toBe('INV-000144');
  });

  it('never reuses a number after an order is deleted (counting orders did)', async () => {
    savedInvoiceNos = ['INV-000001', 'INV-000002', 'INV-000003'];
    expect(await nextInvoiceNumber('INV')).toBe('INV-000004');
    savedInvoiceNos.pop(); // an order is deleted
    expect(await nextInvoiceNumber('INV')).toBe('INV-000005');
  });

  it('gives orders placed at the same moment different numbers', async () => {
    savedInvoiceNos = ['INV-000010'];
    const numbers = await Promise.all(Array.from({ length: 5 }, () => nextInvoiceNumber('INV')));
    expect(new Set(numbers).size).toBe(5);
    expect(numbers.sort()).toEqual([
      'INV-000011',
      'INV-000012',
      'INV-000013',
      'INV-000014',
      'INV-000015',
    ]);
  });
});
