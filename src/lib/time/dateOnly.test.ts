import { describe, expect, it } from 'vitest';
import { addDays, formatDateLabel, isValidDateOnly, weekdayIndex } from './dateOnly';

describe('isValidDateOnly', () => {
  it('accepts real calendar dates', () => {
    expect(isValidDateOnly('2026-12-14')).toBe(true);
    expect(isValidDateOnly('2028-02-29')).toBe(true);
  });

  it.each(['', '2026-13-01', '2026-02-29', '2026-00-10', '2026-1-5', '12/14/2026', '2026-12-32', 'abcd-ef-gh', '1899-12-31', '2201-01-01'])(
    'rejects %j',
    (text) => {
      expect(isValidDateOnly(text)).toBe(false);
    },
  );
});

describe('addDays', () => {
  it('adds days within a month', () => {
    expect(addDays('2026-12-14', 1)).toBe('2026-12-15');
    expect(addDays('2026-12-14', 13)).toBe('2026-12-27');
  });

  it('crosses month and year boundaries', () => {
    expect(addDays('2026-12-25', 13)).toBe('2027-01-07');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('handles leap days', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-28', 2)).toBe('2028-03-01');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2100-02-28', 1)).toBe('2100-03-01');
    expect(addDays('2000-02-28', 1)).toBe('2000-02-29');
  });

  it('does not skip or repeat a date across US daylight-saving changes', () => {
    // 2026-03-08 and 2026-11-01 are US DST transition dates.
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02');
  });

  it('produces 14 consecutive distinct dates for every start day of a year', () => {
    let start = '2026-01-01';
    for (let i = 0; i < 365; i += 1) {
      const dates = Array.from({ length: 14 }, (_, n) => addDays(start, n));
      expect(new Set(dates).size).toBe(14);
      expect(dates[0]).toBe(start);
      for (let n = 1; n < 14; n += 1) {
        expect((weekdayIndex(dates[n]!) - weekdayIndex(dates[n - 1]!) + 7) % 7).toBe(1);
      }
      start = addDays(start, 1);
    }
    expect(start).toBe('2027-01-01');
  });
});

describe('weekdayIndex', () => {
  it('returns 0 for Sunday through 6 for Saturday', () => {
    expect(weekdayIndex('2026-12-13')).toBe(0);
    expect(weekdayIndex('2026-12-14')).toBe(1);
    expect(weekdayIndex('2026-12-19')).toBe(6);
    expect(weekdayIndex('2000-01-01')).toBe(6);
    expect(weekdayIndex('1970-01-01')).toBe(4);
  });
});

describe('formatDateLabel', () => {
  it('formats a fixed English label that does not depend on the runtime locale', () => {
    expect(formatDateLabel('2026-12-14')).toBe('Mon, Dec 14, 2026');
    expect(formatDateLabel('2027-01-03')).toBe('Sun, Jan 3, 2027');
  });

  it('gives the same label in every process time zone', () => {
    const original = process.env.TZ;
    try {
      for (const tz of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'America/Los_Angeles', 'UTC', 'Asia/Kolkata']) {
        process.env.TZ = tz;
        expect(formatDateLabel('2026-12-14')).toBe('Mon, Dec 14, 2026');
        expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
      }
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });
});
