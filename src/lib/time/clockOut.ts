/** Clock-out arithmetic: start + target working time + unpaid breaks. */

import { MAX_PLANNED_BREAK_MINUTES, MAX_TARGET_WORK_MINUTES, MINUTES_PER_DAY } from './limits';
import { err, ok, type Result } from './result';
import { isClockMinutes, totalBreaks } from './shift';

export interface ClockOutInput {
  startMinutes: number;
  /** Working time to reach, excluding unpaid breaks. */
  targetWorkMinutes: number;
  /** Planned unpaid breaks, in minutes. */
  breakMinutes: readonly number[];
}

export interface ClockOutResult {
  /** Clock-out time, in minutes after midnight on the end day. */
  endMinutesOfDay: number;
  /** Whole days after the start day: 0 same day, 1 next day, 2 two days later (the most the limits allow). */
  endDayOffset: number;
  /** Total of the unpaid breaks. */
  breakMinutes: number;
  /** Target working time plus unpaid breaks. */
  elapsedMinutes: number;
}

export function calculateClockOut(input: ClockOutInput): Result<ClockOutResult> {
  const { startMinutes, targetWorkMinutes } = input;
  if (!isClockMinutes(startMinutes)) {
    return err('TIME_OUT_OF_RANGE', 'invalid_time', 'The start must be a valid clock time.');
  }
  if (!Number.isSafeInteger(targetWorkMinutes) || targetWorkMinutes < 0) {
    return err('DURATION_INVALID', 'invalid_duration', 'The target must be a whole number of minutes, zero or more.');
  }
  if (targetWorkMinutes > MAX_TARGET_WORK_MINUTES) {
    return err('TARGET_TOO_LONG', 'limit_exceeded', 'The target working time is limited to 24 hours.');
  }
  const breaks = totalBreaks(input.breakMinutes);
  if (!breaks.ok) return breaks;
  if (breaks.value > MAX_PLANNED_BREAK_MINUTES) {
    return err('BREAKS_TOO_LONG', 'limit_exceeded', 'Planned unpaid breaks are limited to 24 hours in total.');
  }
  const elapsedMinutes = targetWorkMinutes + breaks.value;
  const end = startMinutes + elapsedMinutes;
  return ok({
    endMinutesOfDay: end % MINUTES_PER_DAY,
    endDayOffset: Math.floor(end / MINUTES_PER_DAY),
    breakMinutes: breaks.value,
    elapsedMinutes,
  });
}
