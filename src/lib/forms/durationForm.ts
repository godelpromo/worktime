import { sumDurations, type DurationSum } from '../time/durations';
import { MAX_DURATION_ENTRIES } from '../time/limits';
import { parseDurationParts } from '../time/parse';
import { fieldError, type Evaluation, type FieldError } from './types';

export interface DurationRowInput {
  id: string;
  sign: '+' | '-';
  hours: string;
  minutes: string;
}

export interface DurationFormValue {
  /** The rows that were used, in order. Blank rows are left out. */
  entries: { id: string; sign: '+' | '-'; minutes: number }[];
  sum: DurationSum;
}

export function isBlankDurationRow(row: DurationRowInput): boolean {
  return row.hours.trim() === '' && row.minutes.trim() === '';
}

export function evaluateDurationForm(rows: readonly DurationRowInput[]): Evaluation<DurationFormValue> {
  const firstId = rows[0]?.id ?? 'none';
  if (rows.length > MAX_DURATION_ENTRIES) {
    return {
      ok: false,
      errors: [{ field: `row:${firstId}`, message: `Enter no more than ${MAX_DURATION_ENTRIES} durations.`, category: 'limit_exceeded' }],
    };
  }
  const errors: FieldError[] = [];
  const entries: DurationFormValue['entries'] = [];
  for (const row of rows) {
    if (isBlankDurationRow(row)) continue;
    const parsed = parseDurationParts(row.hours, row.minutes);
    if (parsed.ok) entries.push({ id: row.id, sign: row.sign, minutes: parsed.value });
    else errors.push(fieldError(`row:${row.id}`, parsed.error));
  }
  if (errors.length > 0) return { ok: false, errors };
  const sum = sumDurations(entries);
  if (!sum.ok) return { ok: false, errors: [fieldError(`row:${firstId}`, sum.error)] };
  return { ok: true, value: { entries, sum: sum.value } };
}
