import { describe, expect, it } from 'vitest';
import { MAX_DURATION_ENTRIES } from '../time/limits';
import { evaluateClockOutForm } from './clockOutForm';
import { evaluateDecimalToTime, evaluateTimeToDecimal } from './decimalForm';
import { evaluateDurationForm, type DurationRowInput } from './durationForm';
import { evaluateShiftForm, type ShiftFormInput } from './shiftForm';

const time = (text: string, meridiem: 'AM' | 'PM' | null = null) => ({ text, meridiem });

function shiftForm(overrides: Partial<ShiftFormInput> = {}): ShiftFormInput {
  return { start: time('09:00'), end: time('17:30'), endNextDay: false, breaks: [{ id: 'b1', text: '30' }], ...overrides };
}

function fields(result: { ok: boolean; errors?: { field: string }[] }): string[] {
  return (result.errors ?? []).map((e) => e.field);
}

describe('evaluateShiftForm', () => {
  it('calculates a same-day shift from form text', () => {
    const result = evaluateShiftForm(shiftForm(), '24h');
    expect(result.ok && result.value.shift.netMinutes).toBe(480);
    expect(result.ok && result.value.split).toEqual({ beforeMidnightMinutes: 510, afterMidnightMinutes: 0 });
  });

  it('calculates an overnight shift in 12-hour mode', () => {
    const result = evaluateShiftForm(
      shiftForm({ start: time('10:00', 'PM'), end: time('6:30', 'AM'), endNextDay: true }),
      '12h',
    );
    expect(result.ok && result.value.shift.netMinutes).toBe(480);
    expect(result.ok && result.value.split).toEqual({ beforeMidnightMinutes: 120, afterMidnightMinutes: 390 });
  });

  it('treats blank break fields as no break', () => {
    const result = evaluateShiftForm(shiftForm({ breaks: [{ id: 'b1', text: '' }, { id: 'b2', text: ' ' }] }), '24h');
    expect(result.ok && result.value.shift.breakMinutes).toBe(0);
  });

  it('reports each missing or invalid field by its own id', () => {
    const result = evaluateShiftForm(
      shiftForm({ start: time(''), end: time('25:00'), breaks: [{ id: 'b1', text: '10' }, { id: 'b2', text: 'x' }] }),
      '24h',
    );
    expect(result.ok).toBe(false);
    expect(fields(result)).toEqual(['start', 'end', 'break:b2']);
    if (!result.ok) expect(result.errors[0]!.message).toBe('Enter a start time.');
  });

  it('puts end-before-start on the end field and mentions the next-day option', () => {
    const result = evaluateShiftForm(shiftForm({ start: time('09:00'), end: time('08:00'), breaks: [] }), '24h');
    expect(fields(result)).toEqual(['end']);
    if (!result.ok) {
      expect(result.errors[0]!.category).toBe('end_before_start');
      expect(result.errors[0]!.message).toMatch(/next day/i);
    }
  });

  it('puts break-longer-than-shift on the first filled break field', () => {
    const result = evaluateShiftForm(
      shiftForm({ start: time('09:00'), end: time('10:00'), breaks: [{ id: 'b1', text: '' }, { id: 'b2', text: '90' }] }),
      '24h',
    );
    expect(fields(result)).toEqual(['break:b2']);
  });

  it.each(['=1+1', '<script>', '９:００', '9:00;DROP', '\u0000', '9 30', '0x1F'])('rejects pasted value %j without throwing', (text) => {
    const result = evaluateShiftForm(shiftForm({ start: time(text) }), '24h');
    expect(fields(result)).toEqual(['start']);
  });
});

describe('evaluateClockOutForm', () => {
  it('adds target work and unpaid breaks to the start (plan cases)', () => {
    const day = evaluateClockOutForm(
      { start: time('08:15'), targetHours: '8', targetMinutes: '0', breaks: [{ id: 'b1', text: '45' }] },
      '24h',
    );
    expect(day.ok && day.value.clockOut.endMinutesOfDay).toBe(17 * 60);
    expect(day.ok && day.value.clockOut.endDayOffset).toBe(0);

    const night = evaluateClockOutForm(
      { start: time('10:00', 'PM'), targetHours: '8', targetMinutes: '', breaks: [{ id: 'b1', text: '0:30' }] },
      '12h',
    );
    expect(night.ok && night.value.clockOut.endMinutesOfDay).toBe(6 * 60 + 30);
    expect(night.ok && night.value.clockOut.endDayOffset).toBe(1);
  });

  it('reports a missing start, a missing target and a bad break', () => {
    const result = evaluateClockOutForm(
      { start: time(''), targetHours: '', targetMinutes: '', breaks: [{ id: 'b1', text: '-5' }] },
      '24h',
    );
    expect(fields(result)).toEqual(['start', 'target', 'break:b1']);
  });

  it('reports a target above 24 hours on the target field', () => {
    const result = evaluateClockOutForm({ start: time('08:00'), targetHours: '25', targetMinutes: '', breaks: [] }, '24h');
    expect(fields(result)).toEqual(['target']);
  });
});

describe('evaluateDurationForm', () => {
  const row = (id: string, sign: '+' | '-', hours: string, minutes: string): DurationRowInput => ({ id, sign, hours, minutes });

  it('adds and subtracts rows (plan cases)', () => {
    const result = evaluateDurationForm([row('a', '+', '7', '45'), row('b', '+', '8', '30'), row('c', '-', '0', '15')]);
    expect(result.ok && result.value.sum.totalMinutes).toBe(960);
    const negative = evaluateDurationForm([row('a', '+', '', '15'), row('b', '-', '', '30')]);
    expect(negative.ok && negative.value.sum.totalMinutes).toBe(-15);
  });

  it('skips blank rows and keeps the entries it used', () => {
    const result = evaluateDurationForm([row('a', '+', '1', ''), row('b', '+', '', ''), row('c', '-', '', '20')]);
    expect(result.ok && result.value.sum.count).toBe(2);
    expect(result.ok && result.value.entries).toEqual([
      { id: 'a', sign: '+', minutes: 60 },
      { id: 'c', sign: '-', minutes: 20 },
    ]);
  });

  it('removing a row removes exactly its contribution', () => {
    const all = [row('a', '+', '7', '45'), row('b', '+', '8', '30'), row('c', '-', '0', '15')];
    const full = evaluateDurationForm(all);
    const without = evaluateDurationForm(all.filter((r) => r.id !== 'b'));
    expect(full.ok && without.ok && full.value.sum.totalMinutes - without.value.sum.totalMinutes).toBe(510);
  });

  it('reports every invalid row and an all-blank list', () => {
    expect(fields(evaluateDurationForm([row('a', '+', 'x', ''), row('b', '+', '1', ''), row('c', '-', '', '1.5')]))).toEqual([
      'row:a',
      'row:c',
    ]);
    expect(fields(evaluateDurationForm([row('a', '+', '', ''), row('b', '+', ' ', '')]))).toEqual(['row:a']);
  });

  it('rejects more rows than the documented limit', () => {
    const many = Array.from({ length: MAX_DURATION_ENTRIES + 1 }, (_, i) => row(`r${i}`, '+', '', '1'));
    const result = evaluateDurationForm(many);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]!.category).toBe('limit_exceeded');
  });
});

describe('decimal conversion forms', () => {
  it('converts 90 minutes to 1.50 hours and reports exactness (plan case)', () => {
    const result = evaluateTimeToDecimal('', '90');
    expect(result.ok && result.value).toEqual({ minutes: 90, decimal2: '1.50', decimal4: '1.5000', exact2: true, exact4: true });
  });

  it('flags a rounded decimal such as 20 minutes', () => {
    const result = evaluateTimeToDecimal('0', '20');
    expect(result.ok && result.value).toEqual({ minutes: 20, decimal2: '0.33', decimal4: '0.3333', exact2: false, exact4: false });
  });

  it('converts 1.25 decimal hours to 1:15 and 0.3333 to about 0:20 with a rounding flag (plan cases)', () => {
    const exact = evaluateDecimalToTime('1.25');
    expect(exact.ok && exact.value.minutes).toBe(75);
    expect(exact.ok && exact.value.rounded).toBe(false);
    const rounded = evaluateDecimalToTime('0.3333');
    expect(rounded.ok && rounded.value.minutes).toBe(20);
    expect(rounded.ok && rounded.value.rounded).toBe(true);
  });

  it('reports errors on the right field', () => {
    expect(fields(evaluateTimeToDecimal('', ''))).toEqual(['time']);
    expect(fields(evaluateTimeToDecimal('1.5', ''))).toEqual(['time']);
    expect(fields(evaluateDecimalToTime('1,5'))).toEqual(['decimal']);
    expect(fields(evaluateDecimalToTime(''))).toEqual(['decimal']);
  });
});
