/**
 * Text parsers. Clock times and durations are parsed by separate functions on purpose:
 * 27:15 is a valid duration and an invalid clock time.
 *
 * Every parser is deterministic, never guesses, and never uses floating-point
 * arithmetic to decide a result.
 */

import {
  MAX_BREAK_MINUTES,
  MAX_DECIMAL_HOURS,
  MAX_DECIMAL_PLACES,
  MAX_DURATION_HOURS,
  MAX_DURATION_MINUTES,
  MINUTES_PER_HOUR,
} from './limits';
import { err, ok, type Result } from './result';

export type TimeMode = '12h' | '24h';
export type Meridiem = 'AM' | 'PM';

export interface ClockParseOptions {
  mode: TimeMode;
  /** Value of the separate AM/PM selector, used in 12-hour mode when the text has no suffix. */
  meridiem?: Meridiem | null;
}

const MERIDIEM_SUFFIX = /^(.*?)\s*([ap])\.?(?:m\.?)?$/i;

/** Splits a typed AM/PM suffix from the rest of a time. */
export function splitMeridiem(text: string): { body: string; meridiem: Meridiem | null } {
  const trimmed = text.trim();
  const match = MERIDIEM_SUFFIX.exec(trimmed);
  if (!match) return { body: trimmed, meridiem: null };
  return { body: match[1]!.trim(), meridiem: match[2]!.toLowerCase() === 'a' ? 'AM' : 'PM' };
}

export function parseClockBody(body: string): Result<{ hour: number; minute: number }> {
  let hourText: string;
  let minuteText: string;
  const colon = /^(\d{1,2}):(\d{2})$/.exec(body);
  if (colon) {
    hourText = colon[1]!;
    minuteText = colon[2]!;
  } else if (/^\d{1,2}$/.test(body)) {
    hourText = body;
    minuteText = '00';
  } else if (/^\d{3,4}$/.test(body)) {
    hourText = body.slice(0, -2);
    minuteText = body.slice(-2);
  } else {
    return err('TIME_FORMAT', 'invalid_time', 'Enter a time such as 9:30.');
  }
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (minute > 59) {
    return err('TIME_MINUTE_RANGE', 'invalid_time', 'Minutes must be between 00 and 59.');
  }
  return ok({ hour, minute });
}

/**
 * Parses a clock time to minutes after midnight (0-1439).
 *
 * 12-hour mode requires AM or PM, either typed ("5:30 pm", "5p") or supplied by the
 * selector. 24-hour mode accepts 00:00-23:59 and rejects AM/PM. In both modes one or
 * two digits are read as a whole hour and three or four digits as hour then minutes
 * ("930" is 9:30); anything else is rejected.
 */
export function parseClockTime(text: string, options: ClockParseOptions): Result<number> {
  if (text.trim() === '') {
    return err('EMPTY', 'missing_input', 'Enter a time.');
  }
  // \s matches every Unicode space separator, including the narrow no-break space
  // that operating systems put before AM/PM when a formatted time is copied.
  const { body, meridiem: typed } = splitMeridiem(text.replace(/\s+/g, ' '));

  if (options.mode === '24h') {
    if (typed) {
      // Only blame AM/PM when the rest is a time: "pasta" also ends in a letter the suffix pattern accepts.
      const rest = parseClockBody(body);
      if (!rest.ok) return rest;
      return err(
        'MERIDIEM_NOT_ALLOWED',
        'invalid_time',
        '24-hour times do not use AM or PM. Enter a time from 00:00 to 23:59, or switch to 12-hour entry.',
      );
    }
    const parsed = parseClockBody(body);
    if (!parsed.ok) return parsed;
    if (parsed.value.hour > 23) {
      return err('TIME_HOUR_RANGE', 'invalid_time', 'Enter a time from 00:00 to 23:59.');
    }
    return ok(parsed.value.hour * MINUTES_PER_HOUR + parsed.value.minute);
  }

  const parsed = parseClockBody(body);
  if (!parsed.ok) return parsed;
  const { hour, minute } = parsed.value;
  if (hour < 1 || hour > 12) {
    return err(
      'TIME_HOUR_RANGE',
      'invalid_time',
      'In 12-hour entry the hour must be from 1 to 12. Switch to 24-hour entry for times such as 17:30.',
    );
  }
  const selected = options.meridiem ?? null;
  if (typed && selected && typed !== selected) {
    return err('MERIDIEM_CONFLICT', 'invalid_time', `The typed ${typed} does not match the selected ${selected}.`);
  }
  const meridiem = typed ?? selected;
  if (!meridiem) {
    return err('MERIDIEM_REQUIRED', 'invalid_time', 'Choose AM or PM.');
  }
  const hour24 = (hour % 12) + (meridiem === 'PM' ? 12 : 0);
  return ok(hour24 * MINUTES_PER_HOUR + minute);
}

/** Parses an h:mm duration. Hours may exceed 23; minutes must be 00-59. */
export function parseDurationText(text: string): Result<number> {
  const trimmed = text.trim();
  if (trimmed === '') {
    return err('EMPTY', 'missing_input', 'Enter a duration.');
  }
  const match = /^(\d{1,6}):(\d{2})$/.exec(trimmed);
  if (!match) {
    return err('DURATION_FORMAT', 'invalid_duration', 'Enter a duration as hours and minutes, such as 7:45.');
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59) {
    return err('DURATION_MINUTE_RANGE', 'invalid_duration', 'In h:mm form the minutes must be between 00 and 59.');
  }
  const total = hours * MINUTES_PER_HOUR + minutes;
  if (total > MAX_DURATION_MINUTES) {
    return err('DURATION_TOO_LARGE', 'limit_exceeded', `Durations are limited to ${MAX_DURATION_HOURS}:59.`);
  }
  return ok(total);
}

const WHOLE_NUMBER = /^\d+$/;

/**
 * Combines separate hours and minutes fields into total minutes. One blank field
 * counts as zero; two blank fields are reported as empty. Minutes of 60 or more
 * are allowed here because the field is a count of minutes, not the mm part of h:mm.
 */
export function parseDurationParts(hoursText: string, minutesText: string): Result<number> {
  const hoursTrimmed = hoursText.trim();
  const minutesTrimmed = minutesText.trim();
  if (hoursTrimmed === '' && minutesTrimmed === '') {
    return err('EMPTY', 'missing_input', 'Enter hours, minutes, or both.');
  }
  if ((hoursTrimmed !== '' && !WHOLE_NUMBER.test(hoursTrimmed)) || (minutesTrimmed !== '' && !WHOLE_NUMBER.test(minutesTrimmed))) {
    return err('DURATION_FORMAT', 'invalid_duration', 'Hours and minutes must be whole numbers, zero or more.');
  }
  // Long digit strings are rejected by length before they are converted to a number.
  if (hoursTrimmed.replace(/^0+/, '').length > 6 || minutesTrimmed.replace(/^0+/, '').length > 7) {
    return err('DURATION_TOO_LARGE', 'limit_exceeded', `Durations are limited to ${MAX_DURATION_HOURS}:59.`);
  }
  const total = Number(hoursTrimmed || '0') * MINUTES_PER_HOUR + Number(minutesTrimmed || '0');
  if (total > MAX_DURATION_MINUTES) {
    return err('DURATION_TOO_LARGE', 'limit_exceeded', `Durations are limited to ${MAX_DURATION_HOURS}:59.`);
  }
  return ok(total);
}

/**
 * Parses an unpaid-break entry. A whole number is minutes ("30"); a value with a
 * colon is h:mm ("0:30"). Blank is reported as EMPTY so the caller decides whether
 * blank means "no break".
 */
export function parseBreakMinutes(text: string): Result<number> {
  const trimmed = text.trim();
  if (trimmed === '') {
    return err('EMPTY', 'missing_input', 'Enter break minutes.');
  }
  let minutes: number;
  if (trimmed.includes(':')) {
    const parsed = parseDurationText(trimmed);
    if (!parsed.ok) {
      return parsed.error.code === 'DURATION_TOO_LARGE'
        ? err('DURATION_TOO_LARGE', 'limit_exceeded', 'A single break cannot be longer than 24 hours.')
        : err(parsed.error.code, 'invalid_duration', 'Enter the break as minutes, such as 30, or as h:mm, such as 0:30.');
    }
    minutes = parsed.value;
  } else if (WHOLE_NUMBER.test(trimmed)) {
    if (trimmed.replace(/^0+/, '').length > 5) {
      return err('DURATION_TOO_LARGE', 'limit_exceeded', 'A single break cannot be longer than 24 hours.');
    }
    minutes = Number(trimmed);
  } else {
    return err('DURATION_FORMAT', 'invalid_duration', 'Enter the break as minutes, such as 30, or as h:mm, such as 0:30.');
  }
  if (minutes > MAX_BREAK_MINUTES) {
    return err('DURATION_TOO_LARGE', 'limit_exceeded', 'A single break cannot be longer than 24 hours.');
  }
  return ok(minutes);
}

export interface DecimalHoursValue {
  /** Whole minutes after rounding to the nearest minute (exact half-minutes round up). */
  minutes: number;
  /** True when the decimal value was not a whole number of minutes. */
  rounded: boolean;
  /** The exact minute value before rounding, as plain decimal text such as "19.998". */
  exactMinutes: string;
  /** The input as it was understood, such as "0.3333". */
  normalized: string;
}

const DECIMAL_SCALE = 10 ** MAX_DECIMAL_PLACES;

/**
 * Parses nonnegative decimal hours with up to four decimal places and converts them
 * to whole minutes. The conversion uses integers only: hours are held in
 * ten-thousandths, so 1.15 hours is exactly 69 minutes rather than 68.999...
 */
export function parseDecimalHours(text: string): Result<DecimalHoursValue> {
  const trimmed = text.trim();
  if (trimmed === '') {
    return err('EMPTY', 'missing_input', 'Enter decimal hours.');
  }
  if (/^[\d.,]+$/.test(trimmed) && trimmed.includes(',')) {
    return err('DECIMAL_COMMA', 'invalid_decimal', 'Use a period as the decimal point and no thousands separators, such as 1.5.');
  }
  const match = /^(\d*)(?:\.(\d+))?$/.exec(trimmed);
  if (!match || (match[1] === '' && match[2] === undefined)) {
    return err('DECIMAL_FORMAT', 'invalid_decimal', 'Enter decimal hours as a number zero or more, such as 7.75.');
  }
  const wholeText = match[1]!.replace(/^0+(?=\d)/, '') || '0';
  // Zeros past the fourth place change nothing ("1.50000" from a spreadsheet), so they are dropped, not rejected.
  let fractionText = match[2] ?? '';
  while (fractionText.length > MAX_DECIMAL_PLACES && fractionText.endsWith('0')) {
    fractionText = fractionText.slice(0, -1);
  }
  if (fractionText.length > MAX_DECIMAL_PLACES) {
    return err('DECIMAL_TOO_PRECISE', 'invalid_decimal', `Enter no more than ${MAX_DECIMAL_PLACES} decimal places.`);
  }
  if (wholeText.length > String(MAX_DECIMAL_HOURS).length) {
    return err('DECIMAL_TOO_LARGE', 'limit_exceeded', `Decimal hours are limited to ${MAX_DECIMAL_HOURS}.`);
  }
  const tenThousandths = Number(wholeText) * DECIMAL_SCALE + Number(fractionText.padEnd(MAX_DECIMAL_PLACES, '0') || '0');
  if (tenThousandths > MAX_DECIMAL_HOURS * DECIMAL_SCALE) {
    return err('DECIMAL_TOO_LARGE', 'limit_exceeded', `Decimal hours are limited to ${MAX_DECIMAL_HOURS}.`);
  }
  // Minutes scaled by 10,000. At most 9,999 * 10,000 * 60, far below 2^53.
  const scaledMinutes = tenThousandths * MINUTES_PER_HOUR;
  const wholeMinutes = Math.floor(scaledMinutes / DECIMAL_SCALE);
  const remainder = scaledMinutes % DECIMAL_SCALE;
  const minutes = remainder * 2 >= DECIMAL_SCALE ? wholeMinutes + 1 : wholeMinutes;
  const exactFraction = String(remainder).padStart(MAX_DECIMAL_PLACES, '0').replace(/0+$/, '');
  return ok({
    minutes,
    rounded: remainder !== 0,
    exactMinutes: exactFraction === '' ? String(wholeMinutes) : `${wholeMinutes}.${exactFraction}`,
    normalized: fractionText === '' ? wholeText : `${wholeText}.${fractionText}`,
  });
}
