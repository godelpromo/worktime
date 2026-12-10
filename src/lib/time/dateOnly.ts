/**
 * Calendar-date arithmetic on YYYY-MM-DD labels.
 *
 * Timecard dates are labels, not instants. Nothing here creates a Date object or
 * reads a time zone, so a device's locale or zone cannot shift a displayed date.
 */

import { MAX_YEAR, MIN_YEAR } from './limits';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

interface Ymd {
  year: number;
  month: number;
  day: number;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function parse(text: string): Ymd | null {
  const match = ISO_DATE.exec(text);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_YEAR || year > MAX_YEAR) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

function requireDate(text: string): Ymd {
  const date = parse(text);
  if (!date) throw new RangeError('Expected a valid YYYY-MM-DD date.');
  return date;
}

/** Days since 1970-01-01 in the proleptic Gregorian calendar (Howard Hinnant's algorithm). */
function toDayNumber({ year, month, day }: Ymd): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146097 + dayOfEra - 719468;
}

function fromDayNumber(dayNumber: number): Ymd {
  const z = dayNumber + 719468;
  const era = Math.floor(z / 146097);
  const dayOfEra = z - era * 146097;
  const yearOfEra = Math.floor(
    (dayOfEra - Math.floor(dayOfEra / 1460) + Math.floor(dayOfEra / 36524) - Math.floor(dayOfEra / 146096)) / 365,
  );
  const dayOfYear = dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const mp = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0);
  return { year, month, day };
}

export function toDateOnly(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** True for a real calendar date written as YYYY-MM-DD within the supported years. */
export function isValidDateOnly(text: string): boolean {
  return parse(text) !== null;
}

/** Adds whole days to a calendar date. */
export function addDays(date: string, days: number): string {
  const result = fromDayNumber(toDayNumber(requireDate(date)) + days);
  return toDateOnly(result.year, result.month, result.day);
}

/** 0 for Sunday through 6 for Saturday. */
export function weekdayIndex(date: string): number {
  // 1970-01-01 was a Thursday (index 4).
  return (((toDayNumber(requireDate(date)) + 4) % 7) + 7) % 7;
}

export function weekdayShortName(date: string): string {
  return WEEKDAYS[weekdayIndex(date)]!;
}

/** A fixed English label such as "Mon, Dec 14, 2026". */
export function formatDateLabel(date: string): string {
  const { year, month, day } = requireDate(date);
  return `${weekdayShortName(date)}, ${MONTHS[month - 1]} ${day}, ${year}`;
}
