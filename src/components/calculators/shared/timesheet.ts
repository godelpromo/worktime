/** Small browser-side helpers the weekly and biweekly timesheets share. */
import { addDays, isValidDateOnly, toDateOnly, weekdayIndex } from '../../../lib/time/dateOnly';
import { formatClock } from '../../../lib/time/format';
import type { TimeMode } from '../../../lib/time/parse';
import type { TimecardRowResult } from '../../../lib/time/timecard';

/** The most recent Monday on this device's calendar, as a date-only label. */
export function mostRecentMonday(): string {
  const now = new Date();
  const today = toDateOnly(now.getFullYear(), now.getMonth() + 1, now.getDate());
  if (!isValidDateOnly(today)) return '';
  return addDays(today, -((weekdayIndex(today) + 6) % 7));
}

export function downloadCsv(csv: string, fileName: string): void {
  // The byte-order mark makes spreadsheet programs read the file as UTF-8.
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function endLabel(row: Extract<TimecardRowResult, { status: 'ok' }>, mode: TimeMode): string {
  return `${formatClock(row.endMinutes, mode)}${row.endDayOffset === 1 ? ' (next day)' : ''}`;
}
