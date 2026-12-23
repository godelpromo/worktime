/**
 * Result and error types shared by the calculation engine.
 *
 * `ErrorCategory` is the fixed, low-detail vocabulary that may be sent to analytics.
 * `ErrorCode` is more specific and is used by the interfaces and tests. Neither ever
 * carries the user's input.
 */

export type ErrorCategory =
  | 'missing_input'
  | 'invalid_time'
  | 'invalid_duration'
  | 'invalid_decimal'
  | 'invalid_date'
  | 'end_before_start'
  | 'shift_too_long'
  | 'break_exceeds_shift'
  | 'limit_exceeded'
  | 'incomplete_row'
  | 'shift_overlap';

export const ERROR_CATEGORIES: readonly ErrorCategory[] = [
  'missing_input',
  'invalid_time',
  'invalid_duration',
  'invalid_decimal',
  'invalid_date',
  'end_before_start',
  'shift_too_long',
  'break_exceeds_shift',
  'limit_exceeded',
  'incomplete_row',
  'shift_overlap',
];

export type ErrorCode =
  | 'EMPTY'
  | 'TIME_FORMAT'
  | 'TIME_HOUR_RANGE'
  | 'TIME_MINUTE_RANGE'
  | 'TIME_OUT_OF_RANGE'
  | 'MERIDIEM_REQUIRED'
  | 'MERIDIEM_NOT_ALLOWED'
  | 'MERIDIEM_CONFLICT'
  | 'DURATION_FORMAT'
  | 'DURATION_MINUTE_RANGE'
  | 'DURATION_TOO_LARGE'
  | 'DURATION_INVALID'
  | 'DECIMAL_FORMAT'
  | 'DECIMAL_COMMA'
  | 'DECIMAL_TOO_PRECISE'
  | 'DECIMAL_TOO_LARGE'
  | 'END_BEFORE_START'
  | 'SHIFT_TOO_LONG'
  | 'BREAK_INVALID'
  | 'BREAK_EXCEEDS_SHIFT'
  | 'TOO_MANY_BREAKS'
  | 'BREAKS_TOO_LONG'
  | 'TARGET_TOO_LONG'
  | 'NO_ENTRIES'
  | 'TOO_MANY_ENTRIES'
  | 'TOO_MANY_ROWS'
  | 'DATE_INVALID'
  | 'ROW_INCOMPLETE'
  | 'SHIFT_OVERLAP';

export interface TimeError {
  code: ErrorCode;
  category: ErrorCategory;
  /** Plain-language message that is safe to show beside the field. */
  message: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: TimeError };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function err(code: ErrorCode, category: ErrorCategory, message: string): { ok: false; error: TimeError } {
  return { ok: false, error: { code, category, message } };
}
