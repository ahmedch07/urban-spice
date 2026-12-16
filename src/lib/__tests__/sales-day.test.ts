import { describe, expect, it } from 'vitest';
import {
  addDaysToDateKey,
  getBusinessDateKey,
  getPeriodStartKey,
  startOfDateKey,
  toStoreStatus,
} from '../sales-day';

describe('getBusinessDateKey', () => {
  it('reads the date in Pakistan time, not the server (UTC) date', () => {
    // 16 Dec, 11:00 AM in Karachi.
    expect(getBusinessDateKey(new Date('2026-12-16T06:00:00Z'), 'Asia/Karachi')).toBe('2026-12-16');
    // 17 Dec, 3:00 AM in Karachi, while UTC is still on the 16th.
    expect(getBusinessDateKey(new Date('2026-12-16T22:00:00Z'), 'Asia/Karachi')).toBe('2026-12-17');
    // 16 Dec, 11:30 PM in Karachi.
    expect(getBusinessDateKey(new Date('2026-12-16T18:30:00Z'), 'Asia/Karachi')).toBe('2026-12-16');
  });
});

describe('addDaysToDateKey', () => {
  it('crosses month and year ends', () => {
    expect(addDaysToDateKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDateKey('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('getPeriodStartKey', () => {
  it('starts the week on Sunday', () => {
    // 16 Dec 2026 is a Wednesday.
    expect(getPeriodStartKey('week', '2026-12-16')).toBe('2026-12-13');
    expect(getPeriodStartKey('week', '2026-12-13')).toBe('2026-12-13');
    expect(getPeriodStartKey('week', '2027-01-01')).toBe('2026-12-27');
  });

  it('starts months and years on the 1st', () => {
    expect(getPeriodStartKey('month', '2026-12-16')).toBe('2026-12-01');
    expect(getPeriodStartKey('year', '2026-12-16')).toBe('2026-01-01');
  });
});

describe('startOfDateKey', () => {
  it('is midnight in Pakistan, i.e. 19:00 UTC the day before', () => {
    expect(startOfDateKey('2026-12-16', 'Asia/Karachi').toISOString()).toBe(
      '2026-12-15T19:00:00.000Z',
    );
  });

  it('round-trips with getBusinessDateKey', () => {
    const start = startOfDateKey('2027-01-01', 'Asia/Karachi');
    expect(getBusinessDateKey(start, 'Asia/Karachi')).toBe('2027-01-01');
    expect(getBusinessDateKey(new Date(start.getTime() - 1), 'Asia/Karachi')).toBe('2026-12-31');
  });
});

describe('toStoreStatus', () => {
  it('is closed with no sales day', () => {
    expect(toStoreStatus(null)).toEqual({ isOpen: false, salesDay: null });
  });

  it('reports the open day, falling back to createdAt for the open time', () => {
    const createdAt = new Date('2026-12-16T06:00:00Z');
    const status = toStoreStatus({
      id: 'day1',
      dateKey: '2026-12-16',
      status: 'OPEN',
      openedAt: null,
      closedAt: null,
      createdAt,
    });
    expect(status.isOpen).toBe(true);
    expect(status.salesDay?.openedAt).toBe(createdAt);
  });
});
