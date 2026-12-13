import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { count, money, optionalMoney, parseBody, phoneNumber } from '@/lib/validation';
import {
  checkoutFormSchema,
  orderEditFormSchema,
  paymentFormSchema,
  riderFormSchema,
  tableFormSchema,
} from '@/lib/schemas/forms';
import { createOrderSchema, updateOrderSchema } from '@/app/api/orders/_lib/schemas';

const jsonRequest = (body: string) =>
  new Request('http://localhost/api/x', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });

describe('parseBody', () => {
  const schema = z.object({ name: z.string().min(1, 'Name is required') });

  it('returns the parsed data', async () => {
    const result = await parseBody(jsonRequest('{"name":"Ali"}'), schema);
    expect(result).toEqual({ ok: true, data: { name: 'Ali' } });
  });

  it('answers 400 with the first issue', async () => {
    const result = await parseBody(jsonRequest('{"name":""}'), schema);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.response.status).toBe(400);
    expect(await result.response.json()).toEqual({ error: 'name: Name is required' });
  });

  it('answers 400 for malformed JSON instead of throwing', async () => {
    const result = await parseBody(jsonRequest('{oops'), schema);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.response.status).toBe(400);
  });
});

describe('numeric fields', () => {
  it('accept numbers and numeric strings from forms', () => {
    expect(money('Price').parse(150)).toBe(150);
    expect(money('Price').parse(' 99.5 ')).toBe(99.5);
    expect(count('Stock').parse('12')).toBe(12);
  });

  it('reject empty, junk, negative and fractional input with readable messages', () => {
    expect(money('Price').safeParse('').error?.issues[0].message).toBe('Price is required');
    expect(money('Price').safeParse('abc').error?.issues[0].message).toBe('Price must be a number');
    expect(money('Price').safeParse(-1).error?.issues[0].message).toBe('Price cannot be negative');
    expect(count('Stock').safeParse(1.5).error?.issues[0].message).toBe(
      'Stock must be a whole number',
    );
    expect(count('Table number', 1).safeParse(0).error?.issues[0].message).toBe(
      'Table number must be at least 1',
    );
  });

  it('treat empty optional money as not given', () => {
    expect(optionalMoney('Fee').parse('')).toBeUndefined();
    expect(optionalMoney('Fee').parse(null)).toBeUndefined();
    expect(optionalMoney('Fee').parse('0')).toBe(0);
  });
});

describe('phoneNumber', () => {
  it('accepts local formats', () => {
    expect(phoneNumber().parse(' 0300-5225898 ')).toBe('0300-5225898');
    expect(phoneNumber().parse('+92 300 5225898')).toBe('+92 300 5225898');
  });

  it('rejects letters and too-short numbers', () => {
    expect(phoneNumber().safeParse('0300-abc').success).toBe(false);
    expect(phoneNumber().safeParse('12345').success).toBe(false);
  });
});

describe('form schemas', () => {
  it('rider: trims and requires a valid phone', () => {
    expect(riderFormSchema.parse({ name: ' Ali ', phone: '0300 1234567' })).toEqual({
      name: 'Ali',
      phone: '0300 1234567',
      vehicleNo: '',
    });
    expect(riderFormSchema.safeParse({ name: 'Ali', phone: 'x' }).success).toBe(false);
  });

  it('table: converts typed numbers', () => {
    expect(tableFormSchema.parse({ name: 'Patio', number: '13', capacity: '4' })).toEqual({
      name: 'Patio',
      number: 13,
      capacity: 4,
    });
  });

  it('checkout: address only required for delivery', () => {
    const base = { name: 'Sara', phone: '03001234567', address: '', paymentMethod: 'CASH' };
    expect(checkoutFormSchema.safeParse({ ...base, orderType: 'TAKEAWAY' }).success).toBe(true);
    const delivery = checkoutFormSchema.safeParse({ ...base, orderType: 'DELIVERY' });
    expect(delivery.error?.issues[0].path).toEqual(['address']);
  });

  it('payment: cash must cover the bill, other methods are paid in full', () => {
    const schema = paymentFormSchema(1133);
    expect(schema.safeParse({ paymentMethod: 'CASH', amountPaid: '1000', notes: '' }).success).toBe(
      false,
    );
    expect(schema.parse({ paymentMethod: 'CASH', amountPaid: '1500', notes: '' }).amountPaid).toBe(
      1500,
    );
    expect(schema.parse({ paymentMethod: 'CARD', amountPaid: '0', notes: '' }).amountPaid).toBe(
      1133,
    );
  });

  it('order edit: needs an item and clears fields that do not apply', () => {
    const value = {
      status: 'PENDING',
      paymentStatus: 'UNPAID',
      orderType: 'TAKEAWAY',
      paymentMethod: 'CASH',
      tableNo: 'Table 4',
      riderId: 'abc',
      items: [],
    } as const;
    expect(orderEditFormSchema.safeParse(value).success).toBe(false);
    const parsed = orderEditFormSchema.parse({
      ...value,
      items: [{ productName: 'Fries', unitPrice: 300, quantity: 2, toppings: [] }],
    });
    expect(parsed.tableNo).toBeNull();
    expect(parsed.riderId).toBeNull();
  });
});

describe('order route schemas', () => {
  it('accept a POS cart with the POS extra topping (no topping id)', () => {
    const parsed = createOrderSchema.parse({
      orderType: 'TAKEAWAY',
      tableNo: 7,
      items: [
        {
          productId: 'not-an-id',
          quantity: '2',
          unitPrice: '450',
          toppings: [{ toppingId: null, name: 'Extra Topping', price: 150 }],
        },
      ],
    });
    expect(parsed.tableNo).toBe('7');
    expect(parsed.items[0].quantity).toBe(2);
  });

  it('reject an empty cart, bad enums and a >100% discount', () => {
    expect(createOrderSchema.safeParse({ items: [] }).error?.issues[0].message).toBe(
      'Cart cannot be empty',
    );
    expect(
      createOrderSchema.safeParse({ items: [{ quantity: 1 }], paymentMethod: 'BITCOIN' }).success,
    ).toBe(false);
    expect(
      createOrderSchema.safeParse({
        items: [{ quantity: 1 }],
        discountType: 'PERCENTAGE',
        discount: 150,
      }).success,
    ).toBe(false);
  });

  it('update: a bare status change is valid, an unknown status is not', () => {
    expect(updateOrderSchema.safeParse({ status: 'READY' }).success).toBe(true);
    expect(updateOrderSchema.safeParse({ status: 'EATEN' }).success).toBe(false);
  });
});
