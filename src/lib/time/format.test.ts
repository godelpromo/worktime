import { describe, expect, it } from 'vitest';
import { formatClock, formatDayOffset, formatDecimalHours, formatDuration } from './format';

describe('formatDuration', () => {
  it('formats minutes as h:mm', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(2)).toBe('0:02');
    expect(formatDuration(480)).toBe('8:00');
    expect(formatDuration(75)).toBe('1:15');
    expect(formatDuration(1440)).toBe('24:00');
    expect(formatDuration(4500)).toBe('75:00');
  });

  it('formats negative durations with a minus sign (plan case 0:15 - 0:30)', () => {
    expect(formatDuration(-15)).toBe('−0:15');
    expect(formatDuration(-615)).toBe('−10:15');
  });

  it('can use an ASCII hyphen for plain-text exports', () => {
    expect(formatDuration(-15, { ascii: true })).toBe('-0:15');
  });

  it('rejects non-integer minutes instead of formatting them', () => {
    expect(() => formatDuration(1.5)).toThrow();
    expect(() => formatDuration(Number.NaN)).toThrow();
  });
});

describe('formatDecimalHours', () => {
  it('defaults to two decimal places', () => {
    expect(formatDecimalHours(480)).toBe('8.00');
    expect(formatDecimalHours(90)).toBe('1.50');
    expect(formatDecimalHours(4500)).toBe('75.00');
  });

  it('rounds the total, so two one-minute rows are 0.03, not 0.04 (plan case)', () => {
    expect(formatDecimalHours(1)).toBe('0.02');
    expect(formatDecimalHours(2)).toBe('0.03');
  });

  it('supports four decimal places', () => {
    expect(formatDecimalHours(20, 4)).toBe('0.3333');
    expect(formatDecimalHours(1, 4)).toBe('0.0167');
    expect(formatDecimalHours(480, 4)).toBe('8.0000');
  });

  it('rounds half up for nonnegative values using integer arithmetic', () => {
    // 3 minutes = 0.05 exactly; 9 minutes = 0.15 exactly; 21 minutes = 0.35 exactly.
    expect(formatDecimalHours(3)).toBe('0.05');
    expect(formatDecimalHours(9)).toBe('0.15');
    expect(formatDecimalHours(21)).toBe('0.35');
    // 0.3 minutes would be the two-place tie; whole minutes never tie at 2 places except exact values.
    expect(formatDecimalHours(59)).toBe('0.98');
  });

  it('formats negative totals symmetrically', () => {
    expect(formatDecimalHours(-15)).toBe('−0.25');
    expect(formatDecimalHours(-15, 2, { ascii: true })).toBe('-0.25');
    expect(formatDecimalHours(-1)).toBe('−0.02');
  });

  it('never uses locale formatting', () => {
    expect(formatDecimalHours(599_999)).toBe('9999.98');
    expect(formatDecimalHours(60_000 * 60)).toBe('60000.00');
  });
});

describe('formatClock', () => {
  it('formats 24-hour times zero-padded', () => {
    expect(formatClock(0, '24h')).toBe('00:00');
    expect(formatClock(390, '24h')).toBe('06:30');
    expect(formatClock(1020, '24h')).toBe('17:00');
  });

  it('formats 12-hour times with AM/PM', () => {
    expect(formatClock(0, '12h')).toBe('12:00 AM');
    expect(formatClock(720, '12h')).toBe('12:00 PM');
    expect(formatClock(1020, '12h')).toBe('5:00 PM');
    expect(formatClock(390, '12h')).toBe('6:30 AM');
    expect(formatClock(1439, '12h')).toBe('11:59 PM');
  });

  it('rejects values outside one day', () => {
    expect(() => formatClock(1440, '24h')).toThrow();
    expect(() => formatClock(-1, '24h')).toThrow();
  });
});

describe('formatDayOffset', () => {
  it('names the day relative to the start day', () => {
    expect(formatDayOffset(0)).toBe('same day');
    expect(formatDayOffset(1)).toBe('next day');
    expect(formatDayOffset(2)).toBe('2 days later');
  });
});
