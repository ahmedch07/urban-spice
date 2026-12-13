import { ObjectId } from 'mongodb';
import { describe, expect, it } from 'vitest';
import {
  containsInsensitive,
  fromDb,
  InvalidIdError,
  isDuplicateKeyError,
  newDoc,
  toObjectId,
  toObjectIdOrNull,
  toPlain,
  touched,
} from '../helpers';
import { assertFieldTypes } from '../orders';
import type { OrderDoc } from '../schema';

const HEX = '6a8607f3bd7e8a1f9b3b143a';

describe('ids', () => {
  it('parses only 24-hex ids', () => {
    expect(toObjectId(HEX)?.toHexString()).toBe(HEX);
    expect(toObjectId('abc')).toBeNull();
    expect(toObjectId('123456789012')).toBeNull(); // 12 chars: valid for ObjectId(), not for us
    expect(toObjectId(42)).toBeNull();
  });

  it('treats empty references as null', () => {
    expect(toObjectIdOrNull('')).toBeNull();
    expect(toObjectIdOrNull(undefined)).toBeNull();
    expect(toObjectIdOrNull(HEX)?.toHexString()).toBe(HEX);
  });
});

describe('toPlain', () => {
  it('renames _id and stringifies ObjectIds deeply, keeping dates', () => {
    const date = new Date('2026-01-01T00:00:00Z');
    const plain = toPlain({
      _id: new ObjectId(HEX),
      refId: new ObjectId(HEX),
      at: date,
      items: [{ _id: new ObjectId(HEX) }],
    });
    expect(plain).toEqual({ id: HEX, refId: HEX, at: date, items: [{ id: HEX }] });
  });
});

describe('fromDb', () => {
  it('fills defaults and nulls for fields old documents lack', () => {
    const doc = {
      _id: new ObjectId(HEX),
      invoiceNo: 'INV-1',
      userId: new ObjectId(HEX),
    } as unknown as OrderDoc;
    const order = fromDb('Order', doc);
    expect(order.source).toBe('POS');
    expect(order.paymentStatus).toBe('UNPAID');
    expect(order.customerId).toBeNull();
    expect(order.id).toBe(HEX);
  });

  it('keeps stored values, including explicit nulls', () => {
    const doc = { _id: new ObjectId(HEX), source: 'ONLINE', notes: null } as unknown as OrderDoc;
    const order = fromDb('Order', doc);
    expect(order.source).toBe('ONLINE');
    expect(order.notes).toBeNull();
  });
});

describe('newDoc', () => {
  it('builds a complete document with defaults, nulls and timestamps', () => {
    const doc = newDoc('Order', {
      invoiceNo: 'INV-2',
      userId: HEX,
      subtotal: 100,
      grandTotal: 100,
    });
    expect(doc._id).toBeInstanceOf(ObjectId);
    expect(doc.userId).toBeInstanceOf(ObjectId);
    expect(doc.status).toBe('PENDING');
    expect(doc.discount).toBe(0);
    expect(doc.riderId).toBeNull();
    expect(doc.createdAt).toBeInstanceOf(Date);
    expect(doc.updatedAt).toEqual(doc.createdAt);
  });

  it('keeps given values over defaults', () => {
    const doc = newDoc('Customer', { name: 'A', phone: '1', city: 'Lahore' });
    expect(doc.city).toBe('Lahore');
    expect(newDoc('Customer', { name: 'B', phone: '2' }).city).toBe('Faisalabad');
  });

  it('rejects malformed references', () => {
    expect(() =>
      newDoc('Product', { name: 'P', SKU: 'S', basePrice: 1, categoryId: 'nope' }),
    ).toThrow(InvalidIdError);
  });
});

describe('touched', () => {
  it('uses the model timestamp field', () => {
    expect(Object.keys(touched('Order'))).toEqual(['updatedAt']);
    expect(Object.keys(touched('InventoryItem'))).toEqual(['lastUpdated']);
    expect(touched('AuditLog')).toEqual({});
  });
});

describe('errors and filters', () => {
  it('detects duplicate key errors', () => {
    expect(isDuplicateKeyError({ code: 11000 })).toBe(true);
    expect(isDuplicateKeyError(new Error('x'))).toBe(false);
  });

  it('escapes regex characters in contains filters', () => {
    expect(containsInsensitive('a.b*')).toEqual({ $regex: 'a\\.b\\*', $options: 'i' });
  });
});

describe('assertFieldTypes', () => {
  it('keeps the integer part of int fields', () => {
    const data: Record<string, unknown> = { quantity: 1.5 };
    assertFieldTypes('OrderItem', data, { quantity: 'int' });
    expect(data.quantity).toBe(1);
  });

  it('rejects values of the wrong type', () => {
    expect(() => assertFieldTypes('Order', { status: null }, { status: 'string' })).toThrow();
    expect(() => assertFieldTypes('Order', { tax: Number.NaN }, { tax: 'float' })).toThrow();
    expect(() => assertFieldTypes('Order', { notes: 12 }, { notes: 'string?' })).toThrow();
    expect(() => assertFieldTypes('Order', { notes: null }, { notes: 'string?' })).not.toThrow();
  });
});
