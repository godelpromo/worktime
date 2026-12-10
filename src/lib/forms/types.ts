/** Shared shapes for turning form text into a calculated result or field errors. */

import type { ErrorCategory, TimeError } from '../time/result';

export interface FieldError {
  /** Identifies the form control, such as "start" or "break:b2". */
  field: string;
  message: string;
  category: ErrorCategory;
}

export type Evaluation<T> = { ok: true; value: T } | { ok: false; errors: FieldError[] };

export interface BreakFieldInput {
  id: string;
  text: string;
}

export function fieldError(field: string, error: TimeError, message = error.message): FieldError {
  return { field, message, category: error.category };
}
