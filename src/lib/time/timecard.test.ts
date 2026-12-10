import { describe, expect, it } from 'vitest';
import { formatDecimalHours, formatDuration } from './format';
import { TIMECARD_DAYS } from './limits';
import { blankRowInput, calculateTimecard, isValidPeriodStart, type TimecardRowInput } from './timecard';

function row(start: string, end: string, breakText = '', endNextDay = false): TimecardRowInput {
  return {
    start: { text: start, meridiem: null },
    end: { text: end, meridiem: null },
    endNextDay,
    breakText,
  };
}

function rows(filled: TimecardRowInput[]): TimecardRowInput[] {
  return Array.from({ length: TIMECARD_DAYS }, (_, i) => filled[i] ?? blankRowInput());
}

function card(filled: TimecardRowInput[], periodStart = '2026-12-14') {
  const result = calculateTimecard({ periodStart, mode: '24h', rows: rows(filled) });
  if (!result.ok) throw new Error(`expected ok, got ${JSON.stringify(result.error)}`);
  return result.value;
}

describe('calculateTimecard: plan examples', () => {
  it('ten days of 7:30 each total 75:00 and 75.00 decimal hours', () => {
    const result = card(Array.from({ length: 10 }, () => row('09:00', '17:00', '30')));
    expect(result.complete).toBe(true);
    expect(formatDuration(result.totalMinutes!)).toBe('75:00');
    expect(formatDecimalHours(result.totalMinutes!)).toBe('75.00');
    expect(result.weekMinutes).toEqual([7 * 450, 3 * 450]);
    expect(result.workedDays).toBe(10);
  });

  it('two separate one-minute rows total 0:02 and 0.03 decimal hours, not 0.04', () => {
    const result = card([row('09:00', '09:01'), row('09:00', '09:01')]);
    expect(formatDuration(result.totalMinutes!)).toBe('0:02');
    expect(formatDecimalHours(result.totalMinutes!)).toBe('0.03');
    const rowDecimals = result.rows
      .filter((r) => r.status === 'ok')
      .map((r) => formatDecimalHours(r.netMinutes));
    expect(rowDecimals).toEqual(['0.02', '0.02']);
  });

  it('a missing start time with an entered end time is an incomplete-row error with no period total', () => {
    const result = card([row('09:00', '17:00'), row('', '17:00')]);
    expect(result.complete).toBe(false);
    expect(result.totalMinutes).toBeNull();
    expect(result.weekMinutes[0]).toBeNull();
    const bad = result.rows[1]!;
    expect(bad.status).toBe('error');
    if (bad.status === 'error') {
      expect(bad.errors).toHaveLength(1);
      expect(bad.errors[0]!.field).toBe('start');
      expect(bad.errors[0]!.error.code).toBe('ROW_INCOMPLETE');
    }
  });
});

describe('calculateTimecard: rows', () => {
  it('treats whole blank rows as non-working days', () => {
    const result = card([row('09:00', '17:00'), blankRowInput(), row('09:00', '17:00')]);
    expect(result.complete).toBe(true);
    expect(result.rows[1]!.status).toBe('blank');
    expect(result.totalMinutes).toBe(960);
    expect(result.workedDays).toBe(2);
  });

  it('treats a row with only whitespace, an AM/PM choice or the next-day toggle as blank', () => {
    const result = card([
      { start: { text: '  ', meridiem: 'AM' }, end: { text: '', meridiem: 'PM' }, endNextDay: true, breakText: ' ' },
    ]);
    expect(result.rows[0]!.status).toBe('blank');
    expect(result.complete).toBe(true);
    expect(result.totalMinutes).toBe(0);
  });

  it('flags a row with only a break as incomplete on both time fields', () => {
    const result = card([row('', '', '30')]);
    const bad = result.rows[0]!;
    expect(bad.status).toBe('error');
    if (bad.status === 'error') {
      expect(bad.errors.map((e) => e.field).sort()).toEqual(['end', 'start']);
      expect(bad.errors.every((e) => e.error.code === 'ROW_INCOMPLETE')).toBe(true);
    }
  });

  it('flags a missing end time', () => {
    const result = card([row('09:00', '')]);
    const bad = result.rows[0]!;
    expect(bad.status === 'error' && bad.errors[0]!.field).toBe('end');
  });

  it('labels rows with consecutive calendar dates from the period start', () => {
    const result = card([], '2026-12-25');
    expect(result.rows.map((r) => r.date)).toEqual([
      '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
      '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07',
    ]);
  });

  it('requires an explicit next-day setting for an end before the start', () => {
    const without = card([row('22:00', '06:30', '30')]);
    const bad = without.rows[0]!;
    expect(bad.status === 'error' && bad.errors[0]!.error.code).toBe('END_BEFORE_START');
    expect(bad.status === 'error' && bad.errors[0]!.field).toBe('end');

    const withNextDay = card([row('22:00', '06:30', '30', true)]);
    const good = withNextDay.rows[0]!;
    expect(good.status === 'ok' && good.netMinutes).toBe(480);
    expect(good.status === 'ok' && good.endDayOffset).toBe(1);
  });

  it('rejects shifts longer than 24 hours and breaks longer than the shift', () => {
    const result = card([row('09:00', '10:00', '', true), row('09:00', '10:00', '90')]);
    const tooLong = result.rows[0]!;
    const breakTooLong = result.rows[1]!;
    expect(tooLong.status === 'error' && tooLong.errors[0]!.error.code).toBe('SHIFT_TOO_LONG');
    expect(breakTooLong.status === 'error' && breakTooLong.errors[0]!.error.code).toBe('BREAK_EXCEEDS_SHIFT');
    expect(breakTooLong.status === 'error' && breakTooLong.errors[0]!.field).toBe('break');
  });

  it('reports every invalid field in a row, and keeps valid rows calculated', () => {
    const result = card([row('25:00', '17:99', 'abc'), row('09:00', '17:00', '0:30')]);
    const bad = result.rows[0]!;
    expect(bad.status === 'error' && bad.errors.map((e) => e.field).sort()).toEqual(['break', 'end', 'start']);
    const good = result.rows[1]!;
    expect(good.status === 'ok' && good.netMinutes).toBe(450);
    expect(result.totalMinutes).toBeNull();
    expect(result.errorRowCount).toBe(1);
  });

  it('withholds only the subtotal of the week that has an error, and always the period total', () => {
    const filled = rows([row('09:00', '17:00')]);
    filled[8] = row('09:00', '');
    const result = card(filled);
    expect(result.weekMinutes[0]).toBe(480);
    expect(result.weekMinutes[1]).toBeNull();
    expect(result.totalMinutes).toBeNull();
  });

  it('uses the 12-hour selector values in 12-hour mode', () => {
    const result = calculateTimecard({
      periodStart: '2026-12-14',
      mode: '12h',
      rows: rows([
        { start: { text: '9:00', meridiem: 'AM' }, end: { text: '5:30', meridiem: 'PM' }, endNextDay: false, breakText: '30' },
        { start: { text: '9:00', meridiem: null }, end: { text: '5:30', meridiem: 'PM' }, endNextDay: false, breakText: '' },
      ]),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const first = result.value.rows[0]!;
    const second = result.value.rows[1]!;
    expect(first.status === 'ok' && first.netMinutes).toBe(480);
    expect(second.status === 'error' && second.errors[0]!.error.code).toBe('MERIDIEM_REQUIRED');
  });
});

describe('calculateTimecard: invariants and limits', () => {
  it('the period total equals the sum of row minutes and of the two week subtotals', () => {
    const filled = Array.from({ length: 14 }, (_, i) => row('08:00', `${String(12 + (i % 6)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}`, String(i * 3)));
    const result = card(filled);
    expect(result.complete).toBe(true);
    const rowSum = result.rows.reduce((sum, r) => sum + (r.status === 'ok' ? r.netMinutes : 0), 0);
    expect(result.totalMinutes).toBe(rowSum);
    expect(result.weekMinutes[0]! + result.weekMinutes[1]!).toBe(rowSum);
  });

  it('a zero-minute break changes nothing', () => {
    const base = card([row('09:00', '17:00')]);
    expect(base.totalMinutes).toBe(480);
    expect(card([row('09:00', '17:00', '0')]).totalMinutes).toBe(480);
    expect(card([row('09:00', '17:00', '0:00')]).totalMinutes).toBe(480);
  });

  it('a blank day or a zero-length day adds nothing, wherever it sits', () => {
    const worked = row('09:00', '17:00', '30');
    const base = card([worked]);
    const blankFirst = card([blankRowInput(), worked]);
    expect(blankFirst.totalMinutes).toBe(base.totalMinutes);
    expect(blankFirst.workedDays).toBe(base.workedDays);
    expect(card([worked, row('10:00', '10:00')]).totalMinutes).toBe(base.totalMinutes);
  });

  it('a longer unpaid break lowers the day, the week and the period by the same amount', () => {
    const base = card([row('09:00', '17:00', '30'), row('09:00', '17:00', '30')]);
    const longer = card([row('09:00', '17:00', '30'), row('09:00', '17:00', '75')]);
    expect(base.totalMinutes! - longer.totalMinutes!).toBe(45);
    expect(base.weekMinutes[0]! - longer.weekMinutes[0]!).toBe(45);
    expect(longer.weekMinutes[1]).toBe(base.weekMinutes[1]);
  });

  it('rejects an invalid period start date', () => {
    const result = calculateTimecard({ periodStart: '2026-02-30', mode: '24h', rows: rows([]) });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('DATE_INVALID');
  });

  it('rejects more than 14 rows', () => {
    const result = calculateTimecard({
      periodStart: '2026-12-14',
      mode: '24h',
      rows: Array.from({ length: 15 }, () => blankRowInput()),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('TOO_MANY_ROWS');
  });
});

describe('isValidPeriodStart', () => {
  it('accepts a start whose 14 days all fall inside the supported years', () => {
    expect(isValidPeriodStart('2026-12-14')).toBe(true);
    expect(isValidPeriodStart('2200-12-18')).toBe(true);
  });

  it('rejects invalid dates and starts whose last day would pass the supported range', () => {
    expect(isValidPeriodStart('')).toBe(false);
    expect(isValidPeriodStart('2026-02-30')).toBe(false);
    expect(isValidPeriodStart('2200-12-19')).toBe(false);
    const result = calculateTimecard({ periodStart: '2200-12-25', mode: '24h', rows: rows([]) });
    expect(result.ok).toBe(false);
  });
});
