/**
 * Formatting. All output is built from integers with fixed rules, never with
 * locale-dependent number or date formatting, so the same minutes always print
 * the same text on every device.
 */

import { MINUTES_PER_DAY, MINUTES_PER_HOUR } from './limits';
import type { TimeMode } from './parse';

export interface SignOptions {
  /** Use the ASCII hyphen-minus instead of the typographic minus sign. */
  ascii?: boolean;
}

export type DecimalPlaces = 2 | 4;

const MINUS = '−';

function assertWholeMinutes(minutes: number): void {
  if (!Number.isSafeInteger(minutes)) {
    throw new RangeError('Minutes must be a whole number.');
  }
}

function sign(minutes: number, options?: SignOptions): string {
  if (minutes >= 0) return '';
  return options?.ascii ? '-' : MINUS;
}

/** Formats whole minutes as h:mm. Hours are not capped at 24. */
export function formatDuration(minutes: number, options?: SignOptions): string {
  assertWholeMinutes(minutes);
  const absolute = Math.abs(minutes);
  const hours = Math.floor(absolute / MINUTES_PER_HOUR);
  const rest = absolute % MINUTES_PER_HOUR;
  return `${sign(minutes, options)}${hours}:${String(rest).padStart(2, '0')}`;
}

/**
 * Formats whole minutes as decimal hours, rounded half away from zero to two (default)
 * or four places. The rounding is done on integers: minutes * 10^places / 60.
 * Always pass a total in minutes; never add up already-rounded decimals.
 */
export function formatDecimalHours(minutes: number, places: DecimalPlaces = 2, options?: SignOptions): string {
  assertWholeMinutes(minutes);
  const scale = 10 ** places;
  const scaled = Math.abs(minutes) * scale;
  let units = Math.floor(scaled / MINUTES_PER_HOUR);
  if ((scaled % MINUTES_PER_HOUR) * 2 >= MINUTES_PER_HOUR) units += 1;
  const whole = Math.floor(units / scale);
  const fraction = String(units % scale).padStart(places, '0');
  // A negative value that rounds to zero is still shown with its sign so the
  // direction of the total is not lost.
  return `${sign(minutes, options)}${whole}.${fraction}`;
}

/** True when the decimal-hours text at this precision equals the minutes exactly (no rounding). */
export function isDecimalExact(minutes: number, places: DecimalPlaces): boolean {
  assertWholeMinutes(minutes);
  return (Math.abs(minutes) * 10 ** places) % MINUTES_PER_HOUR === 0;
}

/** Formats minutes after midnight (0-1439) as a clock time. */
export function formatClock(minutesOfDay: number, mode: TimeMode): string {
  if (!Number.isInteger(minutesOfDay) || minutesOfDay < 0 || minutesOfDay >= MINUTES_PER_DAY) {
    throw new RangeError('Clock minutes must be from 0 to 1439.');
  }
  const hour = Math.floor(minutesOfDay / MINUTES_PER_HOUR);
  const minute = String(minutesOfDay % MINUTES_PER_HOUR).padStart(2, '0');
  if (mode === '24h') {
    return `${String(hour).padStart(2, '0')}:${minute}`;
  }
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** Describes a day offset relative to the start day. */
export function formatDayOffset(offset: number): string {
  if (offset === 0) return 'same day';
  if (offset === 1) return 'next day';
  return `${offset} days later`;
}
