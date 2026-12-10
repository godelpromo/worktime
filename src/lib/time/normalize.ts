/** Tidies a typed clock time when the user leaves the field. It never changes the meaning. */

import { formatClock } from './format';
import { parseClockBody, parseClockTime, splitMeridiem, type Meridiem, type TimeMode } from './parse';

/**
 * Rewrites a readable entry in a consistent form: "930" becomes "9:30" (or "09:30" in
 * 24-hour mode) and a typed AM/PM suffix is returned separately so the selector can
 * show it. Text that is not a valid time for the mode is returned unchanged.
 */
export function normalizeTimeText(text: string, mode: TimeMode): { text: string; meridiem: Meridiem | null } {
  const unchanged = { text, meridiem: null };
  if (text.trim() === '') return unchanged;
  const { body, meridiem } = splitMeridiem(text.replace(/\s+/g, ' '));
  const parsed = parseClockBody(body);
  if (!parsed.ok) return unchanged;
  const { hour, minute } = parsed.value;
  const mm = String(minute).padStart(2, '0');
  if (mode === '24h') {
    if (meridiem || hour > 23) return unchanged;
    return { text: `${String(hour).padStart(2, '0')}:${mm}`, meridiem: null };
  }
  if (hour < 1 || hour > 12) return unchanged;
  return { text: `${hour}:${mm}`, meridiem };
}

/**
 * Carries an entry across a switch between 12-hour and 24-hour entry. An entry that
 * was valid in the old mode is rewritten for the new one; anything else keeps its
 * text so nothing the user typed is lost.
 */
export function convertTimeField(
  value: { text: string; meridiem: Meridiem | null },
  from: TimeMode,
  to: TimeMode,
): { text: string; meridiem: Meridiem | null } {
  if (from === to) return value;
  const parsed = parseClockTime(value.text, { mode: from, meridiem: value.meridiem });
  if (!parsed.ok) return { text: value.text, meridiem: to === '24h' ? null : value.meridiem };
  const formatted = formatClock(parsed.value, to);
  if (to === '24h') return { text: formatted, meridiem: null };
  const { body, meridiem } = splitMeridiem(formatted);
  return { text: body, meridiem };
}
