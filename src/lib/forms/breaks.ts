import { parseBreakMinutes } from '../time/parse';
import { fieldError, type BreakFieldInput, type FieldError } from './types';

/** Parses the filled break fields. Blank fields mean "no break" and are skipped. */
export function readBreaks(breaks: readonly BreakFieldInput[]): {
  minutes: number[];
  errors: FieldError[];
  firstFilledId: string | null;
} {
  const minutes: number[] = [];
  const errors: FieldError[] = [];
  let firstFilledId: string | null = null;
  for (const item of breaks) {
    if (item.text.trim() === '') continue;
    firstFilledId ??= item.id;
    const parsed = parseBreakMinutes(item.text);
    if (parsed.ok) minutes.push(parsed.value);
    else errors.push(fieldError(`break:${item.id}`, parsed.error));
  }
  return { minutes, errors, firstFilledId };
}
