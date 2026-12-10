import { parseClockTime, type TimeMode } from '../time/parse';
import { calculateShift, splitAtMidnight, type ShiftResult } from '../time/shift';
import type { TimeFieldInput } from '../time/timecard';
import { readBreaks } from './breaks';
import { fieldError, type BreakFieldInput, type Evaluation, type FieldError } from './types';

export interface ShiftFormInput {
  start: TimeFieldInput;
  end: TimeFieldInput;
  endNextDay: boolean;
  breaks: BreakFieldInput[];
}

export interface ShiftFormValue {
  startMinutes: number;
  endMinutes: number;
  shift: ShiftResult;
  /** Individual break lengths that were used, in entry order. */
  breakList: number[];
  split: { beforeMidnightMinutes: number; afterMidnightMinutes: number };
}

/** Used by the work-hours and overnight-shift calculators. */
export function evaluateShiftForm(form: ShiftFormInput, mode: TimeMode): Evaluation<ShiftFormValue> {
  const errors: FieldError[] = [];

  const start = parseClockTime(form.start.text, { mode, meridiem: form.start.meridiem });
  if (!start.ok) errors.push(fieldError('start', start.error, start.error.code === 'EMPTY' ? 'Enter a start time.' : undefined));

  const end = parseClockTime(form.end.text, { mode, meridiem: form.end.meridiem });
  if (!end.ok) errors.push(fieldError('end', end.error, end.error.code === 'EMPTY' ? 'Enter an end time.' : undefined));

  const breaks = readBreaks(form.breaks);
  errors.push(...breaks.errors);

  if (!start.ok || !end.ok || errors.length > 0) return { ok: false, errors };

  const endDayOffset = form.endNextDay ? 1 : 0;
  const shift = calculateShift({
    startMinutes: start.value,
    endMinutes: end.value,
    endDayOffset,
    breakMinutes: breaks.minutes,
  });
  if (!shift.ok) {
    const breakProblem = shift.error.code === 'BREAK_EXCEEDS_SHIFT' || shift.error.code === 'TOO_MANY_BREAKS';
    const field = breakProblem && breaks.firstFilledId ? `break:${breaks.firstFilledId}` : 'end';
    return { ok: false, errors: [fieldError(field, shift.error)] };
  }
  return {
    ok: true,
    value: {
      startMinutes: start.value,
      endMinutes: end.value,
      shift: shift.value,
      breakList: breaks.minutes,
      split: splitAtMidnight({ startMinutes: start.value, endMinutes: end.value, endDayOffset }),
    },
  };
}
