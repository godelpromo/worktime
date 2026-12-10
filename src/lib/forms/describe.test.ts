import { describe, expect, it } from 'vitest';
import { TIMECARD_DAYS } from '../time/limits';
import { blankRowInput, calculateTimecard } from '../time/timecard';
import { evaluateClockOutForm } from './clockOutForm';
import { describeClockOut, describeDuration, describeShift, describeTimecard } from './describe';
import { evaluateDurationForm } from './durationForm';
import { evaluateShiftForm } from './shiftForm';

const time = (text: string, meridiem: 'AM' | 'PM' | null = null) => ({ text, meridiem });

function shift(start: string, end: string, breaks: string[], endNextDay = false) {
  const result = evaluateShiftForm(
    { start: time(start), end: time(end), endNextDay, breaks: breaks.map((text, i) => ({ id: `b${i}`, text })) },
    '24h',
  );
  if (!result.ok) throw new Error('expected ok');
  return result.value;
}

describe('describeShift', () => {
  it('explains a same-day shift step by step and builds matching copy text', () => {
    const d = describeShift(shift('09:00', '17:30', ['30']), { mode: '12h', places: 2 });
    expect(d.net).toEqual({ duration: '8:00', decimal: '8.00', minutes: 480 });
    expect(d.rows).toEqual([
      { label: 'Gross duration', value: '8:30' },
      { label: 'Unpaid breaks', value: '0:30' },
      { label: 'Net hours', value: '8:00' },
    ]);
    expect(d.steps).toEqual([
      'Gross: 9:00 AM to 5:30 PM on the same day is 8:30 (510 minutes).',
      'Unpaid breaks: 30 minutes.',
      'Net: 510 − 30 = 480 minutes, which is 8:00.',
      'Decimal hours: 480 ÷ 60 = 8.00.',
    ]);
    expect(d.copyText).toBe('Start 9:00 AM, end 5:30 PM (same day). Gross 8:30, unpaid breaks 0:30, net 8:00 = 8.00 hours (480 minutes).');
    expect(d.notes).toEqual([]);
  });

  it('explains an overnight shift with the midnight split and the daylight-saving note', () => {
    const d = describeShift(shift('22:00', '06:30', ['15', '15'], true), { mode: '24h', places: 2 });
    expect(d.steps[0]).toBe(
      'Gross: 22:00 to 06:30 the next day is 8:30 (510 minutes): 2:00 before midnight plus 6:30 after.',
    );
    expect(d.steps[1]).toBe('Unpaid breaks: 15 + 15 = 30 minutes.');
    expect(d.notes.join(' ')).toMatch(/daylight saving/i);
    expect(d.copyText).toContain('end 06:30 (next day)');
  });

  it('discloses decimal rounding and supports four places', () => {
    const two = describeShift(shift('09:00', '09:20', []), { mode: '24h', places: 2 });
    expect(two.steps[1]).toBe('Unpaid breaks: none.');
    expect(two.steps[3]).toBe('Decimal hours: 20 ÷ 60 ≈ 0.33 (rounded to 2 decimal places).');
    const four = describeShift(shift('09:00', '09:20', []), { mode: '24h', places: 4 });
    expect(four.net.decimal).toBe('0.3333');
    expect(four.steps[3]).toBe('Decimal hours: 20 ÷ 60 ≈ 0.3333 (rounded to 4 decimal places).');
  });

  it('explains equal start and end times in both directions', () => {
    const same = describeShift(shift('08:00', '08:00', []), { mode: '24h', places: 2 });
    expect(same.notes[0]).toMatch(/same time on the same day.*0:00/);
    const next = describeShift(shift('08:00', '08:00', [], true), { mode: '24h', places: 2 });
    expect(next.notes[0]).toMatch(/full 24:00/);
  });
});

describe('describeClockOut', () => {
  it('explains the plan example and states that the target excludes unpaid breaks', () => {
    const result = evaluateClockOutForm(
      { start: time('08:15'), targetHours: '8', targetMinutes: '', breaks: [{ id: 'b1', text: '45' }] },
      '24h',
    );
    if (!result.ok) throw new Error('expected ok');
    const d = describeClockOut(result.value, { mode: '12h' });
    expect(d.time).toBe('5:00 PM');
    expect(d.day).toBe('same day');
    expect(d.steps).toEqual([
      'Target working time: 8:00 (480 minutes). This excludes unpaid breaks.',
      'Planned unpaid breaks: 45 minutes.',
      'Time from clock-in to clock-out: 480 + 45 = 525 minutes, which is 8:45.',
      '8:15 AM + 8:45 = 5:00 PM on the same day.',
    ]);
    expect(d.copyText).toBe('Start 8:15 AM + 8:00 work + 0:45 unpaid breaks = clock out at 5:00 PM (same day).');
  });

  it('labels a next-day clock-out', () => {
    const result = evaluateClockOutForm(
      { start: time('22:00'), targetHours: '8', targetMinutes: '', breaks: [{ id: 'b1', text: '30' }] },
      '24h',
    );
    if (!result.ok) throw new Error('expected ok');
    const d = describeClockOut(result.value, { mode: '24h' });
    expect(d.time).toBe('06:30');
    expect(d.day).toBe('next day');
    expect(d.steps[3]).toBe('22:00 + 8:30 = 06:30 the next day.');
    expect(d.notes.join(' ')).toMatch(/daylight saving/i);
  });
});

describe('describeDuration', () => {
  it('explains a mixed sum with ASCII copy text', () => {
    const result = evaluateDurationForm([
      { id: 'a', sign: '+', hours: '7', minutes: '45' },
      { id: 'b', sign: '+', hours: '8', minutes: '30' },
      { id: 'c', sign: '-', hours: '', minutes: '15' },
    ]);
    if (!result.ok) throw new Error('expected ok');
    const d = describeDuration(result.value, { places: 2 });
    expect(d.total).toEqual({ duration: '16:00', decimal: '16.00', minutes: '960' });
    expect(d.steps).toEqual([
      'Added: 7:45 + 8:30 = 16:15 (975 minutes).',
      'Subtracted: 0:15 (15 minutes).',
      'Total: 975 − 15 = 960 minutes, which is 16:00.',
      'Decimal hours: 960 ÷ 60 = 16.00.',
    ]);
    expect(d.copyText).toBe('7:45 + 8:30 - 0:15 = 16:00 (960 minutes, 16.00 hours)');
  });

  it('shows a negative total with a minus sign', () => {
    const result = evaluateDurationForm([
      { id: 'a', sign: '+', hours: '', minutes: '15' },
      { id: 'b', sign: '-', hours: '', minutes: '30' },
    ]);
    if (!result.ok) throw new Error('expected ok');
    const d = describeDuration(result.value, { places: 2 });
    expect(d.total).toEqual({ duration: '−0:15', decimal: '−0.25', minutes: '−15' });
    expect(d.copyText).toBe('0:15 - 0:30 = -0:15 (-15 minutes, -0.25 hours)');
  });

  it('starts the copy text with a minus when the first entry is subtracted', () => {
    const result = evaluateDurationForm([{ id: 'a', sign: '-', hours: '1', minutes: '' }]);
    if (!result.ok) throw new Error('expected ok');
    expect(describeDuration(result.value, { places: 2 }).copyText).toBe('-1:00 = -1:00 (-60 minutes, -1.00 hours)');
  });
});

describe('describeTimecard', () => {
  it('summarizes the period from unrounded totals', () => {
    const rows = Array.from({ length: TIMECARD_DAYS }, (_, i) =>
      i < 10
        ? { start: time('09:00'), end: time('17:00'), endNextDay: false, breakText: '30' }
        : blankRowInput(),
    );
    const card = calculateTimecard({ periodStart: '2026-12-14', mode: '24h', rows });
    if (!card.ok) throw new Error('expected ok');
    const d = describeTimecard(card.value, { places: 2 });
    expect(d.copyText).toBe(
      'Timesheet Mon, Dec 14, 2026 to Sun, Dec 27, 2026: week 1 52:30, week 2 22:30, total 75:00 (75.00 hours, 4500 minutes).',
    );
    expect(d.total).toEqual({ duration: '75:00', decimal: '75.00', minutes: 4500 });
  });
});
