import { describe, expect, it } from 'vitest';
import { paymentOutcome } from '../_lib/checkout';
import { paymentChanges } from '../_lib/order-update';
import type { OrderDoc, Plain } from '@/lib/db';

describe('paymentOutcome (new POS order)', () => {
  it('is paid in full when nothing else is said', () => {
    expect(paymentOutcome({ grandTotal: 1650 })).toEqual({
      isUnpaid: false,
      paymentStatus: 'PAID',
      status: 'COMPLETED',
      amountPaid: 1650,
      change: 0,
    });
  });

  it('gives change from cash handed over', () => {
    expect(paymentOutcome({ grandTotal: 1650, amountPaid: 2000 })).toMatchObject({
      paymentStatus: 'PAID',
      change: 350,
    });
  });

  it('leaves a dine-in tab, or a short payment, open', () => {
    expect(paymentOutcome({ grandTotal: 1650, isPendingPayment: true })).toMatchObject({
      isUnpaid: true,
      status: 'PENDING',
      amountPaid: 0,
      change: 0,
    });
    expect(paymentOutcome({ grandTotal: 1650, amountPaid: 1000 })).toMatchObject({
      paymentStatus: 'UNPAID',
      amountPaid: 1000,
    });
  });
});

describe('paymentChanges (settling an order)', () => {
  const order = { grandTotal: 1650, amountPaid: 0 } as Plain<OrderDoc>;

  it('never records less than the total when the bill is paid', () => {
    expect(paymentChanges({ paymentStatus: 'PAID', amountPaid: 1000 }, order, undefined)).toEqual({
      paymentStatus: 'PAID',
      status: 'COMPLETED',
      amountPaid: 1650,
      change: 0,
    });
  });

  it('works out change against the new total after an edit', () => {
    expect(paymentChanges({ status: 'COMPLETED', amountPaid: 4000 }, order, 3300)).toMatchObject({
      amountPaid: 4000,
      change: 700,
    });
  });

  it('only saves a part payment while the bill stays open', () => {
    expect(paymentChanges({ amountPaid: 500 }, order, undefined)).toEqual({
      amountPaid: 500,
      change: 0,
    });
    expect(paymentChanges({}, order, undefined)).toEqual({});
  });
});
