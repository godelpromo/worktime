/**
 * Turns calculated values into the text the pages show: result rows, the step-by-step
 * breakdown, notes, and the plain-text version used by "Copy result". Keeping this in
 * one place means the screen, the clipboard and the tests all read the same numbers.
 */

import { addDays, formatDateLabel } from '../time/dateOnly';
import { formatClock, formatDayOffset, formatDecimalHours, formatDuration, isDecimalExact, type DecimalPlaces } from '../time/format';
import { TIMECARD_DAYS, TIMECARD_WEEK_DAYS } from '../time/limits';
import type { TimeMode } from '../time/parse';
import type { TimecardResult } from '../time/timecard';
import type { WeeklyResult } from '../time/weekly';
import type { ClockOutFormValue } from './clockOutForm';
import type { DurationFormValue } from './durationForm';
import type { ShiftFormValue } from './shiftForm';

const MINUS = '−';
const DIVIDE = '÷';
const APPROX = '≈';

export const DST_NOTE =
  'Times are plain clock differences that treat every day as 24 hours. If clocks change for daylight saving time during the shift, or you change time zones, the real elapsed time is different.';

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

function breakSentence(list: readonly number[], total: number): string {
  const filled = list.filter((minutes) => minutes > 0);
  if (filled.length === 0) return 'none';
  if (filled.length === 1) return plural(total, 'minute');
  return `${filled.join(' + ')} = ${plural(total, 'minute')}`;
}

function decimalStep(minutes: number, places: DecimalPlaces): string {
  const decimal = formatDecimalHours(minutes, places);
  const shown = minutes < 0 ? `${MINUS}${Math.abs(minutes)}` : String(minutes);
  return isDecimalExact(minutes, places)
    ? `Decimal hours: ${shown} ${DIVIDE} 60 = ${decimal}.`
    : `Decimal hours: ${shown} ${DIVIDE} 60 ${APPROX} ${decimal} (rounded to ${places} decimal places).`;
}

function dayPhrase(offset: number): string {
  if (offset === 0) return 'on the same day';
  if (offset === 1) return 'the next day';
  return `${offset} days later`;
}

export interface ShiftDescription {
  net: { duration: string; decimal: string; minutes: number };
  rows: { label: string; value: string }[];
  steps: string[];
  notes: string[];
  copyText: string;
  /** Short sentence announced to screen readers after Calculate. */
  summary: string;
}

export function describeShift(value: ShiftFormValue, options: { mode: TimeMode; places: DecimalPlaces }): ShiftDescription {
  const { shift, split } = value;
  const start = formatClock(value.startMinutes, options.mode);
  const end = formatClock(value.endMinutes, options.mode);
  const gross = formatDuration(shift.grossMinutes);
  const net = formatDuration(shift.netMinutes);
  const decimal = formatDecimalHours(shift.netMinutes, options.places);

  const splitText =
    shift.endDayOffset === 1
      ? `: ${formatDuration(split.beforeMidnightMinutes)} before midnight plus ${formatDuration(split.afterMidnightMinutes)} after`
      : '';
  const steps = [
    `Gross: ${start} to ${end} ${dayPhrase(shift.endDayOffset)} is ${gross} (${plural(shift.grossMinutes, 'minute')})${splitText}.`,
    `Unpaid breaks: ${breakSentence(value.breakList, shift.breakMinutes)}.`,
    `Net: ${shift.grossMinutes} ${MINUS} ${shift.breakMinutes} = ${plural(shift.netMinutes, 'minute')}, which is ${net}.`,
    decimalStep(shift.netMinutes, options.places),
  ];

  const notes: string[] = [];
  if (shift.sameClockTime && shift.endDayOffset === 0) {
    notes.push(
      'Start and end are the same time on the same day, so the shift is 0:00. If it ran a full 24 hours, select “Ends the next day”.',
    );
  }
  if (shift.sameClockTime && shift.endDayOffset === 1) {
    notes.push('Start and end are the same clock time with the end on the next day, so the shift is a full 24:00.');
  }
  if (shift.endDayOffset === 1) notes.push(DST_NOTE);

  const ascii = { ascii: true };
  return {
    net: { duration: net, decimal, minutes: shift.netMinutes },
    rows: [
      { label: 'Gross duration', value: gross },
      { label: 'Unpaid breaks', value: formatDuration(shift.breakMinutes) },
      { label: 'Net hours', value: net },
    ],
    steps,
    notes,
    copyText:
      `Start ${start}, end ${end} (${formatDayOffset(shift.endDayOffset)}). ` +
      `Gross ${gross}, unpaid breaks ${formatDuration(shift.breakMinutes)}, net ${net} = ` +
      `${formatDecimalHours(shift.netMinutes, options.places, ascii)} hours (${plural(shift.netMinutes, 'minute')}).`,
    summary: `Net hours ${net}, or ${decimal} decimal hours.`,
  };
}

export interface ClockOutDescription {
  time: string;
  day: string;
  steps: string[];
  notes: string[];
  copyText: string;
  summary: string;
}

export function describeClockOut(value: ClockOutFormValue, options: { mode: TimeMode }): ClockOutDescription {
  const { clockOut } = value;
  const start = formatClock(value.startMinutes, options.mode);
  const time = formatClock(clockOut.endMinutesOfDay, options.mode);
  const day = formatDayOffset(clockOut.endDayOffset);
  const target = formatDuration(value.targetWorkMinutes);
  const elapsed = formatDuration(clockOut.elapsedMinutes);
  const notes: string[] = [];
  if (clockOut.endDayOffset > 0) notes.push(DST_NOTE);
  return {
    time,
    day,
    steps: [
      `Target working time: ${target} (${plural(value.targetWorkMinutes, 'minute')}). This excludes unpaid breaks.`,
      `Planned unpaid breaks: ${breakSentence(value.breakList, clockOut.breakMinutes)}.`,
      `Time from clock-in to clock-out: ${value.targetWorkMinutes} + ${clockOut.breakMinutes} = ${plural(clockOut.elapsedMinutes, 'minute')}, which is ${elapsed}.`,
      `${start} + ${elapsed} = ${time} ${dayPhrase(clockOut.endDayOffset)}.`,
    ],
    notes,
    copyText: `Start ${start} + ${target} work + ${formatDuration(clockOut.breakMinutes)} unpaid breaks = clock out at ${time} (${day}).`,
    summary: `Clock out at ${time}, ${day}.`,
  };
}

export interface DurationDescription {
  total: { duration: string; decimal: string; minutes: string };
  steps: string[];
  copyText: string;
  summary: string;
}

export function describeDuration(value: DurationFormValue, options: { places: DecimalPlaces }): DurationDescription {
  const { sum, entries } = value;
  const added = entries.filter((entry) => entry.sign === '+');
  const subtracted = entries.filter((entry) => entry.sign === '-');
  const list = (items: typeof entries, total: number) =>
    items.length === 1
      ? `${formatDuration(total)} (${plural(total, 'minute')})`
      : `${items.map((item) => formatDuration(item.minutes)).join(' + ')} = ${formatDuration(total)} (${plural(total, 'minute')})`;

  const steps: string[] = [];
  steps.push(added.length > 0 ? `Added: ${list(added, sum.addedMinutes)}.` : 'Added: nothing.');
  steps.push(subtracted.length > 0 ? `Subtracted: ${list(subtracted, sum.subtractedMinutes)}.` : 'Subtracted: nothing.');
  const totalShown = sum.totalMinutes < 0 ? `${MINUS}${Math.abs(sum.totalMinutes)}` : String(sum.totalMinutes);
  const unit = Math.abs(sum.totalMinutes) === 1 ? 'minute' : 'minutes';
  steps.push(
    `Total: ${sum.addedMinutes} ${MINUS} ${sum.subtractedMinutes} = ${totalShown} ${unit}, which is ${formatDuration(sum.totalMinutes)}.`,
  );
  steps.push(decimalStep(sum.totalMinutes, options.places));

  const ascii = { ascii: true };
  const expression = entries
    .map((entry, index) => {
      const text = formatDuration(entry.minutes);
      if (index === 0) return entry.sign === '-' ? `-${text}` : text;
      return `${entry.sign} ${text}`;
    })
    .join(' ');
  return {
    total: {
      duration: formatDuration(sum.totalMinutes),
      decimal: formatDecimalHours(sum.totalMinutes, options.places),
      minutes: totalShown,
    },
    steps,
    copyText:
      `${expression} = ${formatDuration(sum.totalMinutes, ascii)} ` +
      `(${sum.totalMinutes} ${unit}, ${formatDecimalHours(sum.totalMinutes, options.places, ascii)} hours)`,
    summary: `Total ${formatDuration(sum.totalMinutes)}, or ${formatDecimalHours(sum.totalMinutes, options.places)} decimal hours.`,
  };
}

export interface TimecardDescription {
  total: { duration: string; decimal: string; minutes: number };
  weeks: [{ duration: string; decimal: string }, { duration: string; decimal: string }];
  periodLabel: string;
  copyText: string;
  summary: string;
}

/** Only for a complete timecard (no error rows). */
export function describeTimecard(result: TimecardResult, options: { places: DecimalPlaces }): TimecardDescription {
  const [week1, week2] = result.weekMinutes;
  if (result.totalMinutes === null || week1 === null || week2 === null) {
    throw new Error('Cannot describe a timecard that has errors.');
  }
  const week = (minutes: number) => ({ duration: formatDuration(minutes), decimal: formatDecimalHours(minutes, options.places) });
  const periodLabel = `${formatDateLabel(result.periodStart)} to ${formatDateLabel(addDays(result.periodStart, TIMECARD_DAYS - 1))}`;
  const total = formatDuration(result.totalMinutes);
  const decimal = formatDecimalHours(result.totalMinutes, options.places);
  return {
    total: { duration: total, decimal, minutes: result.totalMinutes },
    weeks: [week(week1), week(week2)],
    periodLabel,
    copyText:
      `Timesheet ${periodLabel}: week 1 ${formatDuration(week1)}, week 2 ${formatDuration(week2)}, ` +
      `total ${total} (${decimal} hours, ${plural(result.totalMinutes, 'minute')}).`,
    summary: `Period total ${total}, or ${decimal} decimal hours.`,
  };
}

export interface WeeklyDescription {
  total: { duration: string; decimal: string; minutes: number };
  weekLabel: string;
  copyText: string;
  summary: string;
}

export function describeWeek(result: WeeklyResult, options: { places: DecimalPlaces }): WeeklyDescription {
  if (result.totalMinutes === null) throw new Error('Cannot describe a timesheet that has errors.');
  const weekLabel = `${formatDateLabel(result.weekStart)} to ${formatDateLabel(addDays(result.weekStart, TIMECARD_WEEK_DAYS - 1))}`;
  const total = formatDuration(result.totalMinutes);
  const decimal = formatDecimalHours(result.totalMinutes, options.places);
  const days = result.days
    .filter((day) => day.shifts.some((shift) => shift.status === 'ok'))
    .map((day) => `${formatDateLabel(day.date)}: ${formatDuration(day.netMinutes ?? 0)}`);
  return {
    total: { duration: total, decimal, minutes: result.totalMinutes },
    weekLabel,
    copyText: [`Timesheet ${weekLabel}`, ...days, `Total: ${total} (${decimal} hours, ${plural(result.totalMinutes, 'minute')})`].join('\n'),
    summary: `Week total ${total}, or ${decimal} decimal hours.`,
  };
}
