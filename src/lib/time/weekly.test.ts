import { describe, expect, it } from 'vitest';
import { MAX_SHIFTS_PER_DAY } from './limits';
import type { TimecardRowInput } from './timecard';
import { calculateWeek, isValidWeekStart } from './weekly';

function shift(start: string, end: string, breakText = '', endNextDay = false): TimecardRowInput {
  return { start: { text: start, meridiem: null }, end: { text: end, meridiem: null }, endNextDay, breakText };
}

function week(filled: Record<number, TimecardRowInput[]>, weekStart = '2026-12-21') {
  const days = Array.from({ length: 7 }, (_, index) => filled[index] ?? [shift('', '')]);
  const result = calculateWeek({ weekStart, mode: '24h', days });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('calculateWeek', () => {
  it('adds separate shifts and leaves out the time between them', () => {
    const result = week({ 1: [shift('10:30', '14:45'), shift('17:00', '22:20')] });
    expect(result.days[1]!.netMinutes).toBe(575);
    expect(result.totalMinutes).toBe(575);
    expect(result.workedDays).toBe(1);
    expect(result.shiftCount).toBe(2);
    expect(result.days[1]!.date).toBe('2026-12-22');
  });

  it('subtracts each shift’s own break and counts an overnight shift on its start day', () => {
    const result = week({ 4: [shift('11:00', '15:00'), shift('17:30', '00:15', '15', true)] });
    expect(result.days[4]!.netMinutes).toBe(630);
    expect(result.days[5]!.netMinutes).toBe(0);
  });

  it('totals zero for a blank week', () => {
    expect(week({})).toMatchObject({ totalMinutes: 0, complete: true, workedDays: 0, shiftCount: 0 });
  });

  it('ignores a blank extra shift', () => {
    expect(week({ 0: [shift('09:00', '17:00'), shift('', '')] })).toMatchObject({ totalMinutes: 480, shiftCount: 1 });
  });

  it('rejects overlapping and out-of-order shifts, with no day or week total', () => {
    for (const second of [shift('12:00', '18:00'), shift('06:00', '08:00')]) {
      const result = week({ 0: [shift('09:00', '13:00'), second] });
      const bad = result.days[0]!.shifts[1]!;
      expect(bad.status === 'error' && bad.errors[0]).toMatchObject({ field: 'start', error: { code: 'SHIFT_OVERLAP' } });
      expect(result.days[0]!.netMinutes).toBeNull();
      expect(result.totalMinutes).toBeNull();
    }
  });

  it('allows a shift to start the minute another ends', () => {
    expect(week({ 0: [shift('09:00', '13:00'), shift('13:00', '14:00')] }).totalMinutes).toBe(300);
  });

  it('catches an overnight shift running into the next day’s first shift', () => {
    const overnight = shift('22:00', '06:00', '', true);
    const clash = week({ 0: [overnight], 1: [shift('05:30', '09:00')] });
    const bad = clash.days[1]!.shifts[0]!;
    expect(bad.status === 'error' && bad.errors[0]!.error.message).toContain('the day before');
    expect(clash.days[0]!.netMinutes).toBe(480);
    expect(week({ 0: [overnight], 1: [shift('06:00', '09:00')] }).totalMinutes).toBe(660);
  });

  it('asks for the shift, not the day, to be cleared when a time is missing', () => {
    const bad = week({ 0: [shift('09:00', '12:00'), shift('13:00', '')] }).days[0]!.shifts[1]!;
    expect(bad.status === 'error' && bad.errors[0]!.error.message).toBe('Enter an end time, or clear the rest of this shift.');
  });

  it('rejects bad dates and too many shifts', () => {
    expect(isValidWeekStart('2200-12-25')).toBe(true);
    expect(isValidWeekStart('2200-12-26')).toBe(false);
    expect(calculateWeek({ weekStart: '2026-02-30', mode: '24h', days: [] })).toMatchObject({ ok: false, error: { code: 'DATE_INVALID' } });
    const many = Array.from({ length: MAX_SHIFTS_PER_DAY + 1 }, () => shift('', ''));
    expect(calculateWeek({ weekStart: '2026-12-21', mode: '24h', days: [many] })).toMatchObject({ ok: false, error: { code: 'TOO_MANY_ROWS' } });
  });
});
