/** Add/subtract arithmetic for a list of durations. The total may be negative. */

import { MAX_DURATION_ENTRIES, MAX_DURATION_MINUTES } from './limits';
import { err, ok, type Result } from './result';

export interface DurationEntry {
  sign: '+' | '-';
  /** A nonnegative whole number of minutes. Durations are not clock times and may exceed 24 hours. */
  minutes: number;
}

export interface DurationSum {
  totalMinutes: number;
  addedMinutes: number;
  subtractedMinutes: number;
  count: number;
}

export function sumDurations(entries: readonly DurationEntry[]): Result<DurationSum> {
  if (entries.length === 0) {
    return err('NO_ENTRIES', 'missing_input', 'Enter at least one duration.');
  }
  if (entries.length > MAX_DURATION_ENTRIES) {
    return err('TOO_MANY_ENTRIES', 'limit_exceeded', `Enter no more than ${MAX_DURATION_ENTRIES} durations.`);
  }
  let addedMinutes = 0;
  let subtractedMinutes = 0;
  for (const entry of entries) {
    if (!Number.isSafeInteger(entry.minutes) || entry.minutes < 0 || entry.minutes > MAX_DURATION_MINUTES) {
      return err('DURATION_INVALID', 'invalid_duration', 'Each duration must be a whole number of minutes, zero or more.');
    }
    if (entry.sign === '-') subtractedMinutes += entry.minutes;
    else addedMinutes += entry.minutes;
  }
  return ok({
    totalMinutes: addedMinutes - subtractedMinutes,
    addedMinutes,
    subtractedMinutes,
    count: entries.length,
  });
}
