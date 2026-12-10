/**
 * CSV export for the timecard. The file is built from the same calculated result the
 * page shows, so displayed and exported totals cannot differ.
 */

import { weekdayShortName } from '../time/dateOnly';
import { formatClock, formatDecimalHours, formatDuration, type DecimalPlaces } from '../time/format';
import type { TimeMode } from '../time/parse';
import type { TimecardResult } from '../time/timecard';

/**
 * Spreadsheet programs treat a cell that starts with =, +, - or @ (also after leading
 * spaces, a tab or a carriage return) as a formula. User-supplied text that starts
 * that way is prefixed with an apostrophe so it is read as plain text.
 */
export function neutralizeFormula(text: string): string {
  return /^[\s]*[=+\-@]/.test(text) || /^[\t\r]/.test(text) ? `'${text}` : text;
}

/** Quotes a field and doubles embedded quotes (RFC 4180). Every field is quoted. */
export function csvField(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export interface TimecardCsvOptions {
  mode: TimeMode;
  decimalPlaces: DecimalPlaces;
  /** Optional name typed by the user. */
  name: string;
}

export const TIMECARD_CSV_HEADER = [
  'date',
  'weekday',
  'start',
  'end',
  'end_day_offset',
  'unpaid_break_minutes',
  'net_minutes',
  'net_h_mm',
  'decimal_hours',
  'name',
] as const;

/**
 * One header row, one row per day, then week subtotals and the period total.
 * `net_minutes` is the exact value; `decimal_hours` is rounded from each row's or
 * total's own minutes, never by adding rounded rows.
 */
export function timecardToCsv(result: TimecardResult, options: TimecardCsvOptions): string {
  if (!result.complete || result.totalMinutes === null || result.weekMinutes[0] === null || result.weekMinutes[1] === null) {
    throw new Error('Cannot export a timecard that has errors.');
  }
  const name = neutralizeFormula(options.name.trim());
  const totals = (minutes: number) => [
    minutes,
    formatDuration(minutes, { ascii: true }),
    formatDecimalHours(minutes, options.decimalPlaces, { ascii: true }),
  ];
  const records: (string | number)[][] = [[...TIMECARD_CSV_HEADER]];

  for (const row of result.rows) {
    if (row.status === 'ok') {
      records.push([
        row.date,
        weekdayShortName(row.date),
        formatClock(row.startMinutes, options.mode),
        formatClock(row.endMinutes, options.mode),
        row.endDayOffset,
        row.breakMinutes,
        ...totals(row.netMinutes),
        name,
      ]);
    } else {
      records.push([row.date, weekdayShortName(row.date), '', '', '', '', ...totals(0), name]);
    }
  }
  records.push(['Week 1 subtotal', '', '', '', '', '', ...totals(result.weekMinutes[0]), name]);
  records.push(['Week 2 subtotal', '', '', '', '', '', ...totals(result.weekMinutes[1]), name]);
  records.push(['Period total', '', '', '', '', '', ...totals(result.totalMinutes), name]);

  return records.map((record) => record.map(csvField).join(',')).join('\r\n') + '\r\n';
}
