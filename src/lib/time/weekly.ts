/**
 * Weekly timesheet: seven dated days, each with one or more separate shifts.
 *
 * Every shift is worked out like a timecard row. The time between two shifts is simply
 * not counted, so a split shift needs no "break" for the gap. Shifts may not overlap,
 * within a day or across midnight, because the shared minutes would be counted twice.
 */

import { addDays, isValidDateOnly } from './dateOnly';
import { MAX_SHIFTS_PER_DAY, MINUTES_PER_DAY, TIMECARD_WEEK_DAYS } from './limits';
import type { TimeMode } from './parse';
import { err, ok, type Result } from './result';
import { evaluateRow, type TimecardRowInput, type TimecardRowResult } from './timecard';

export interface WeeklyInput {
  /** First day of the week, YYYY-MM-DD. */
  weekStart: string;
  mode: TimeMode;
  /** The shifts of each day, in the order they were worked. */
  days: readonly (readonly TimecardRowInput[])[];
}

export interface WeeklyDayResult {
  date: string;
  /** One result per entered shift, in the same order as the input. */
  shifts: TimecardRowResult[];
  /** Total for the day, 0 when it is blank, or null while any of its shifts has an error. */
  netMinutes: number | null;
}

export interface WeeklyResult {
  weekStart: string;
  days: WeeklyDayResult[];
  /** Week total, or null while any shift has an error. */
  totalMinutes: number | null;
  complete: boolean;
  workedDays: number;
  shiftCount: number;
}

/** True when the date is valid and all seven days stay within the supported years. */
export function isValidWeekStart(date: string): boolean {
  return isValidDateOnly(date) && isValidDateOnly(addDays(date, TIMECARD_WEEK_DAYS - 1));
}

/** Marks every shift that starts before an earlier one has ended. */
function flagOverlaps(days: TimecardRowResult[][]): TimecardRowResult[][] {
  let latestEnd = 0;
  let latestEndDay = 0;
  return days.map((shifts, dayIndex) =>
    shifts.map((shift) => {
      if (shift.status !== 'ok') return shift;
      const start = dayIndex * MINUTES_PER_DAY + shift.startMinutes;
      if (start < latestEnd) {
        const message =
          latestEndDay === dayIndex
            ? 'This shift starts before an earlier shift that day has ended. Check the times, and enter shifts in the order you worked them.'
            : 'This shift starts before the overnight shift from the day before has ended.';
        return { status: 'error', date: shift.date, errors: [{ field: 'start', error: { code: 'SHIFT_OVERLAP', category: 'shift_overlap', message } }] };
      }
      latestEnd = start + shift.grossMinutes;
      latestEndDay = dayIndex;
      return shift;
    }),
  );
}

function dayTotal(shifts: readonly TimecardRowResult[]): number | null {
  let total = 0;
  for (const shift of shifts) {
    if (shift.status === 'error') return null;
    total += shift.netMinutes;
  }
  return total;
}

/** Calculates every shift, the day totals and the week total, all as sums of whole minutes. */
export function calculateWeek(input: WeeklyInput): Result<WeeklyResult> {
  if (!isValidWeekStart(input.weekStart)) {
    return err('DATE_INVALID', 'invalid_date', 'Choose a valid week start date.');
  }
  if (input.days.length > TIMECARD_WEEK_DAYS || input.days.some((shifts) => shifts.length > MAX_SHIFTS_PER_DAY)) {
    return err('TOO_MANY_ROWS', 'limit_exceeded', `A weekly timesheet has at most ${TIMECARD_WEEK_DAYS} days and ${MAX_SHIFTS_PER_DAY} shifts a day.`);
  }
  const evaluated = flagOverlaps(
    input.days.map((shifts, index) => shifts.map((shift) => evaluateRow(shift, addDays(input.weekStart, index), input.mode, 'shift'))),
  );
  const days = evaluated.map((shifts, index) => ({ date: addDays(input.weekStart, index), shifts, netMinutes: dayTotal(shifts) }));
  const worked = evaluated.map((shifts) => shifts.filter((shift) => shift.status === 'ok').length);
  const complete = days.every((day) => day.netMinutes !== null);
  return ok({
    weekStart: input.weekStart,
    days,
    totalMinutes: complete ? days.reduce((sum, day) => sum + (day.netMinutes ?? 0), 0) : null,
    complete,
    workedDays: worked.filter((count) => count > 0).length,
    shiftCount: worked.reduce((sum, count) => sum + count, 0),
  });
}
