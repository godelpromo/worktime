import { calculateClockOut, type ClockOutResult } from '../time/clockOut';
import { parseClockTime, parseDurationParts, type TimeMode } from '../time/parse';
import type { TimeFieldInput } from '../time/timecard';
import { readBreaks } from './breaks';
import { fieldError, type BreakFieldInput, type Evaluation, type FieldError } from './types';

export interface ClockOutFormInput {
  start: TimeFieldInput;
  targetHours: string;
  targetMinutes: string;
  breaks: BreakFieldInput[];
}

export interface ClockOutFormValue {
  startMinutes: number;
  targetWorkMinutes: number;
  breakList: number[];
  clockOut: ClockOutResult;
}

export function evaluateClockOutForm(form: ClockOutFormInput, mode: TimeMode): Evaluation<ClockOutFormValue> {
  const errors: FieldError[] = [];

  const start = parseClockTime(form.start.text, { mode, meridiem: form.start.meridiem });
  if (!start.ok) errors.push(fieldError('start', start.error, start.error.code === 'EMPTY' ? 'Enter a start time.' : undefined));

  const target = parseDurationParts(form.targetHours, form.targetMinutes);
  if (!target.ok) {
    errors.push(
      fieldError('target', target.error, target.error.code === 'EMPTY' ? 'Enter the working time you want to reach.' : undefined),
    );
  }

  const breaks = readBreaks(form.breaks);
  errors.push(...breaks.errors);

  if (!start.ok || !target.ok || errors.length > 0) return { ok: false, errors };

  const clockOut = calculateClockOut({
    startMinutes: start.value,
    targetWorkMinutes: target.value,
    breakMinutes: breaks.minutes,
  });
  if (!clockOut.ok) {
    const aboutBreaks = clockOut.error.code === 'TOO_MANY_BREAKS' || clockOut.error.code === 'BREAKS_TOO_LONG';
    const field = aboutBreaks && breaks.firstFilledId ? `break:${breaks.firstFilledId}` : 'target';
    return { ok: false, errors: [fieldError(field, clockOut.error)] };
  }
  return {
    ok: true,
    value: { startMinutes: start.value, targetWorkMinutes: target.value, breakList: breaks.minutes, clockOut: clockOut.value },
  };
}
