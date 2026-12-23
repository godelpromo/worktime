/**
 * Biweekly timecard: up to 14 dated rows, each one shift with one unpaid-break total.
 *
 * A whole blank row is a non-working day. A partly filled row is an error, and while
 * any row has an error there is no period total: a total that silently skipped a row
 * would look authoritative and be wrong.
 */

import { addDays, isValidDateOnly } from './dateOnly';
import { TIMECARD_DAYS, TIMECARD_WEEK_DAYS } from './limits';
import { parseBreakMinutes, parseClockTime, type Meridiem, type TimeMode } from './parse';
import { err, ok, type Result, type TimeError } from './result';
import { calculateShift, type DayOffset } from './shift';

export interface TimeFieldInput {
  text: string;
  /** AM/PM selector value; ignored in 24-hour mode. */
  meridiem: Meridiem | null;
}

export interface TimecardRowInput {
  start: TimeFieldInput;
  end: TimeFieldInput;
  endNextDay: boolean;
  /** Total unpaid break for the day: minutes ("30") or h:mm ("0:30"). Blank means none. */
  breakText: string;
}

export interface TimecardInput {
  /** First day of the period, YYYY-MM-DD. */
  periodStart: string;
  mode: TimeMode;
  rows: readonly TimecardRowInput[];
}

export type RowField = 'start' | 'end' | 'break';

export interface RowFieldError {
  field: RowField;
  error: TimeError;
}

export type TimecardRowResult =
  | { status: 'blank'; date: string; netMinutes: 0 }
  | {
      status: 'ok';
      date: string;
      startMinutes: number;
      endMinutes: number;
      endDayOffset: DayOffset;
      grossMinutes: number;
      breakMinutes: number;
      netMinutes: number;
    }
  | { status: 'error'; date: string; errors: RowFieldError[] };

export interface TimecardResult {
  periodStart: string;
  rows: TimecardRowResult[];
  /** Subtotals for days 1-7 and 8-14. A week with an error row has no subtotal. */
  weekMinutes: [number | null, number | null];
  /** Period total, or null while any row has an error. */
  totalMinutes: number | null;
  complete: boolean;
  workedDays: number;
  errorRowCount: number;
}

export function blankRowInput(): TimecardRowInput {
  return {
    start: { text: '', meridiem: null },
    end: { text: '', meridiem: null },
    endNextDay: false,
    breakText: '',
  };
}

/** A row is blank when no time or break text has been entered. */
export function isBlankRow(row: TimecardRowInput): boolean {
  return row.start.text.trim() === '' && row.end.text.trim() === '' && row.breakText.trim() === '';
}

function incomplete(message: string): TimeError {
  return { code: 'ROW_INCOMPLETE', category: 'incomplete_row', message };
}

/** Works out one shift. `unit` is what the messages ask the person to clear: the day, or one shift of it. */
export function evaluateRow(row: TimecardRowInput, date: string, mode: TimeMode, unit: 'day' | 'shift' = 'day'): TimecardRowResult {
  if (isBlankRow(row)) {
    return { status: 'blank', date, netMinutes: 0 };
  }
  const errors: RowFieldError[] = [];
  const startBlank = row.start.text.trim() === '';
  const endBlank = row.end.text.trim() === '';

  let startMinutes: number | null = null;
  let endMinutes: number | null = null;
  let breakMinutes: number | null = null;

  if (startBlank) {
    errors.push({ field: 'start', error: incomplete(`Enter a start time, or clear the rest of this ${unit}.`) });
  } else {
    const parsed = parseClockTime(row.start.text, { mode, meridiem: row.start.meridiem });
    if (parsed.ok) startMinutes = parsed.value;
    else errors.push({ field: 'start', error: parsed.error });
  }

  if (endBlank) {
    errors.push({ field: 'end', error: incomplete(`Enter an end time, or clear the rest of this ${unit}.`) });
  } else {
    const parsed = parseClockTime(row.end.text, { mode, meridiem: row.end.meridiem });
    if (parsed.ok) endMinutes = parsed.value;
    else errors.push({ field: 'end', error: parsed.error });
  }

  if (row.breakText.trim() === '') {
    breakMinutes = 0;
  } else {
    const parsed = parseBreakMinutes(row.breakText);
    if (parsed.ok) breakMinutes = parsed.value;
    else errors.push({ field: 'break', error: parsed.error });
  }

  if (errors.length > 0 || startMinutes === null || endMinutes === null || breakMinutes === null) {
    return { status: 'error', date, errors };
  }

  const endDayOffset: DayOffset = row.endNextDay ? 1 : 0;
  const shift = calculateShift({ startMinutes, endMinutes, endDayOffset, breakMinutes: [breakMinutes] });
  if (!shift.ok) {
    const field: RowField = shift.error.code === 'BREAK_EXCEEDS_SHIFT' || shift.error.code === 'BREAK_INVALID' ? 'break' : 'end';
    return { status: 'error', date, errors: [{ field, error: shift.error }] };
  }
  return {
    status: 'ok',
    date,
    startMinutes,
    endMinutes,
    endDayOffset,
    grossMinutes: shift.value.grossMinutes,
    breakMinutes: shift.value.breakMinutes,
    netMinutes: shift.value.netMinutes,
  };
}

function weekSubtotal(rows: readonly TimecardRowResult[]): number | null {
  let total = 0;
  for (const row of rows) {
    if (row.status === 'error') return null;
    total += row.netMinutes;
  }
  return total;
}

/** True when the date is valid and all 14 days of the period stay within the supported years. */
export function isValidPeriodStart(date: string): boolean {
  return isValidDateOnly(date) && isValidDateOnly(addDays(date, TIMECARD_DAYS - 1));
}

/**
 * Calculates every row, the two seven-day subtotals and the period total. Totals are
 * sums of whole minutes; decimal hours are derived from those sums when displayed.
 */
export function calculateTimecard(input: TimecardInput): Result<TimecardResult> {
  if (!isValidPeriodStart(input.periodStart)) {
    return err('DATE_INVALID', 'invalid_date', 'Choose a valid period start date.');
  }
  if (input.rows.length > TIMECARD_DAYS) {
    return err('TOO_MANY_ROWS', 'limit_exceeded', `A timecard has at most ${TIMECARD_DAYS} days.`);
  }
  const rows = input.rows.map((row, index) => evaluateRow(row, addDays(input.periodStart, index), input.mode));
  const week1 = weekSubtotal(rows.slice(0, TIMECARD_WEEK_DAYS));
  const week2 = weekSubtotal(rows.slice(TIMECARD_WEEK_DAYS));
  const errorRowCount = rows.filter((row) => row.status === 'error').length;
  const complete = errorRowCount === 0;
  return ok({
    periodStart: input.periodStart,
    rows,
    weekMinutes: [week1, week2],
    totalMinutes: complete && week1 !== null && week2 !== null ? week1 + week2 : null,
    complete,
    workedDays: rows.filter((row) => row.status === 'ok').length,
    errorRowCount,
  });
}
