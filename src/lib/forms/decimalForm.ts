import { formatDecimalHours, isDecimalExact } from '../time/format';
import { parseDecimalHours, parseDurationParts, type DecimalHoursValue } from '../time/parse';
import { fieldError, type Evaluation } from './types';

export interface TimeToDecimalValue {
  minutes: number;
  decimal2: string;
  decimal4: string;
  /** False when the two-place value is a rounding of the true value. */
  exact2: boolean;
  exact4: boolean;
}

/** Hours and minutes to decimal hours. */
export function evaluateTimeToDecimal(hours: string, minutes: string): Evaluation<TimeToDecimalValue> {
  const parsed = parseDurationParts(hours, minutes);
  if (!parsed.ok) return { ok: false, errors: [fieldError('time', parsed.error)] };
  const total = parsed.value;
  return {
    ok: true,
    value: {
      minutes: total,
      decimal2: formatDecimalHours(total, 2),
      decimal4: formatDecimalHours(total, 4),
      exact2: isDecimalExact(total, 2),
      exact4: isDecimalExact(total, 4),
    },
  };
}

/** Decimal hours to hours and minutes. */
export function evaluateDecimalToTime(text: string): Evaluation<DecimalHoursValue> {
  const parsed = parseDecimalHours(text);
  if (!parsed.ok) return { ok: false, errors: [fieldError('decimal', parsed.error)] };
  return { ok: true, value: parsed.value };
}
