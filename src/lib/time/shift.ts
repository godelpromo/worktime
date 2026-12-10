/** Single-shift arithmetic. All values are whole minutes. */

import { MAX_BREAKS_PER_SHIFT, MAX_BREAK_MINUTES, MAX_SHIFT_MINUTES, MINUTES_PER_DAY } from './limits';
import { err, ok, type Result } from './result';

export type DayOffset = 0 | 1;

export interface ShiftInput {
  /** Start, in minutes after midnight (0-1439). */
  startMinutes: number;
  /** End, in minutes after midnight (0-1439) on the end day. */
  endMinutes: number;
  /** 0 when the shift ends on the start day, 1 when it ends the next day. */
  endDayOffset: DayOffset;
  /** Unpaid breaks, in minutes. */
  breakMinutes: readonly number[];
}

export interface ShiftResult {
  grossMinutes: number;
  /** Total of the unpaid breaks. */
  breakMinutes: number;
  netMinutes: number;
  endDayOffset: DayOffset;
  /** True when start and end are the same clock time (0:00 same day, 24:00 next day). */
  sameClockTime: boolean;
}

export function isClockMinutes(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < MINUTES_PER_DAY;
}

/** Validates and totals a list of unpaid breaks. */
export function totalBreaks(breakMinutes: readonly number[]): Result<number> {
  if (breakMinutes.length > MAX_BREAKS_PER_SHIFT) {
    return err('TOO_MANY_BREAKS', 'limit_exceeded', `Enter no more than ${MAX_BREAKS_PER_SHIFT} breaks.`);
  }
  let total = 0;
  for (const value of breakMinutes) {
    if (!Number.isSafeInteger(value) || value < 0 || value > MAX_BREAK_MINUTES) {
      return err('BREAK_INVALID', 'invalid_duration', 'Each break must be a whole number of minutes from 0 to 1440.');
    }
    total += value;
  }
  return ok(total);
}

/**
 * gross = endMinutes + endDayOffset * 1440 - startMinutes.
 *
 * An end earlier than the start is an error unless the next-day offset is set, so a
 * typo is never turned into a long shift. Shifts run from 0 through 24 hours, and the
 * unpaid breaks may not exceed the gross duration.
 */
export function calculateShift(input: ShiftInput): Result<ShiftResult> {
  const { startMinutes, endMinutes, endDayOffset } = input;
  if (!isClockMinutes(startMinutes) || !isClockMinutes(endMinutes) || (endDayOffset !== 0 && endDayOffset !== 1)) {
    return err('TIME_OUT_OF_RANGE', 'invalid_time', 'Start and end must be valid clock times.');
  }
  const grossMinutes = endMinutes + endDayOffset * MINUTES_PER_DAY - startMinutes;
  if (grossMinutes < 0) {
    return err(
      'END_BEFORE_START',
      'end_before_start',
      'The end time is earlier than the start time. If the shift ends the next day, select "Ends the next day".',
    );
  }
  if (grossMinutes > MAX_SHIFT_MINUTES) {
    return err(
      'SHIFT_TOO_LONG',
      'shift_too_long',
      'With "Ends the next day" selected this shift would be longer than 24 hours. Shifts are limited to 24 hours.',
    );
  }
  const breaks = totalBreaks(input.breakMinutes);
  if (!breaks.ok) return breaks;
  if (breaks.value > grossMinutes) {
    return err('BREAK_EXCEEDS_SHIFT', 'break_exceeds_shift', 'Unpaid breaks cannot be longer than the shift itself.');
  }
  return ok({
    grossMinutes,
    breakMinutes: breaks.value,
    netMinutes: grossMinutes - breaks.value,
    endDayOffset,
    sameClockTime: startMinutes === endMinutes,
  });
}

/**
 * Splits the gross span of a shift at midnight. Breaks are not split because the
 * tools record break lengths, not when the breaks were taken.
 */
export function splitAtMidnight(input: Pick<ShiftInput, 'startMinutes' | 'endMinutes' | 'endDayOffset'>): {
  beforeMidnightMinutes: number;
  afterMidnightMinutes: number;
} {
  if (input.endDayOffset === 0) {
    return { beforeMidnightMinutes: input.endMinutes - input.startMinutes, afterMidnightMinutes: 0 };
  }
  return { beforeMidnightMinutes: MINUTES_PER_DAY - input.startMinutes, afterMidnightMinutes: input.endMinutes };
}
