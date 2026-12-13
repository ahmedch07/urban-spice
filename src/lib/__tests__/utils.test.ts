import { describe, expect, it } from 'vitest';
import {
  displayProductName,
  generateInvoiceNumber,
  getLocalDateKey,
  isValidObjectId,
} from '@/lib/utils';
import { errorMessage } from '@/lib/types';

describe('generateInvoiceNumber', () => {
  it('pads the counter to six digits', () => {
    expect(generateInvoiceNumber('US', 42)).toBe('US-000042');
  });
  it('uses the default prefix', () => {
    expect(generateInvoiceNumber()).toBe('INV-2026-000001');
  });
});

describe('isValidObjectId', () => {
  it('accepts 24 hex characters', () => {
    expect(isValidObjectId('65a1b2c3d4e5f6a7b8c9d0e1')).toBe(true);
  });
  it.each([undefined, null, '', '123', 'zzzzzzzzzzzzzzzzzzzzzzzz', '65a1b2c3d4e5f6a7b8c9d0e1f'])(
    'rejects %s',
    (value) => {
      expect(isValidObjectId(value)).toBe(false);
    },
  );
});

describe('displayProductName', () => {
  it('drops the "(with Fries)" suffix', () => {
    expect(displayProductName('Zinger Burger (with Fries)')).toBe('Zinger Burger');
  });
  it('renames house specials for the receipt', () => {
    expect(displayProductName('Urban Special Burger')).toBe('Special (Zinger) Burger');
    expect(displayProductName('Malai Boti Sandwich')).toBe('Creamy Sandwich');
  });
  it('strips trailing category tags', () => {
    expect(displayProductName('Fajita (Pizza)')).toBe('Fajita');
  });
  it('handles empty input', () => {
    expect(displayProductName('')).toBe('');
  });
});

describe('getLocalDateKey', () => {
  it('formats a local date as YYYY-MM-DD', () => {
    expect(getLocalDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('error helpers', () => {
  it('extracts readable messages', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom');
    expect(errorMessage('plain')).toBe('plain');
    expect(errorMessage({}, 'fallback')).toBe('fallback');
  });
});
