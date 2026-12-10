/**
 * Opt-in local draft of the timecard, kept in the browser's localStorage as a
 * versioned JSON document. Nothing here sends data anywhere.
 *
 * Every function accepts the storage object so it can be tested, and every storage
 * call is wrapped: blocked, full or corrupted storage is reported, never thrown, so
 * calculations keep working.
 */

import { TIMECARD_DAYS } from '../time/limits';
import type { TimeMode } from '../time/parse';
import { isValidPeriodStart, type TimecardRowInput, type TimeFieldInput } from '../time/timecard';

export const DRAFT_KEY = 'wtt.timecard-draft';
export const DRAFT_VERSION = 1;

const MAX_FIELD_LENGTH = 32;
export const MAX_NAME_LENGTH = 80;

export interface TimecardDraft {
  version: typeof DRAFT_VERSION;
  /** ISO timestamp of the save, shown when the draft is restored. */
  savedAt: string;
  /** A valid YYYY-MM-DD period start, or blank while no valid date is entered. */
  periodStart: string;
  mode: TimeMode;
  name: string;
  rows: TimecardRowInput[];
}

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export type LoadResult =
  | { status: 'found'; draft: TimecardDraft }
  | { status: 'none' }
  | { status: 'corrupt' }
  | { status: 'unsupported' }
  | { status: 'unavailable' };

/** Returns localStorage, or null when the browser blocks it. */
export function getLocalStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = '__wtt_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function shortString(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length <= max;
}

function readTimeField(value: unknown): TimeFieldInput | null {
  if (!isRecord(value) || !shortString(value.text, MAX_FIELD_LENGTH)) return null;
  if (value.meridiem !== null && value.meridiem !== 'AM' && value.meridiem !== 'PM') return null;
  return { text: value.text, meridiem: value.meridiem };
}

function readRow(value: unknown): TimecardRowInput | null {
  if (!isRecord(value)) return null;
  const start = readTimeField(value.start);
  const end = readTimeField(value.end);
  if (!start || !end || typeof value.endNextDay !== 'boolean' || !shortString(value.breakText, MAX_FIELD_LENGTH)) return null;
  return { start, end, endNextDay: value.endNextDay, breakText: value.breakText };
}

/** Rebuilds a draft from parsed JSON, keeping only the known fields. */
function readDraft(value: unknown): TimecardDraft | null {
  if (!isRecord(value)) return null;
  if (!shortString(value.savedAt, 40) || !shortString(value.name, MAX_NAME_LENGTH)) return null;
  if (value.version !== DRAFT_VERSION) return null;
  // A blank start date is a valid draft: the person may have cleared the date and kept typing.
  if (value.periodStart !== '' && (typeof value.periodStart !== 'string' || !isValidPeriodStart(value.periodStart))) return null;
  if (value.mode !== '12h' && value.mode !== '24h') return null;
  if (!Array.isArray(value.rows) || value.rows.length !== TIMECARD_DAYS) return null;
  const rows: TimecardRowInput[] = [];
  for (const item of value.rows) {
    const row = readRow(item);
    if (!row) return null;
    rows.push(row);
  }
  return { version: DRAFT_VERSION, savedAt: value.savedAt, periodStart: value.periodStart, mode: value.mode, name: value.name, rows };
}

export function loadDraft(storage: StorageLike | null): LoadResult {
  if (!storage) return { status: 'unavailable' };
  let raw: string | null;
  try {
    raw = storage.getItem(DRAFT_KEY);
  } catch {
    return { status: 'unavailable' };
  }
  if (raw === null) return { status: 'none' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 'corrupt' };
  }
  if (isRecord(parsed) && typeof parsed.version === 'number' && parsed.version !== DRAFT_VERSION) {
    return { status: 'unsupported' };
  }
  const draft = readDraft(parsed);
  return draft ? { status: 'found', draft } : { status: 'corrupt' };
}

/**
 * Saves the draft. A draft that `loadDraft` would refuse is not written (`invalid`), so
 * a saved timesheet can always be read back.
 */
export function saveDraft(storage: StorageLike | null, draft: TimecardDraft): { status: 'saved' | 'invalid' | 'unavailable' } {
  if (!storage) return { status: 'unavailable' };
  const checked = readDraft(draft);
  if (!checked) return { status: 'invalid' };
  try {
    storage.setItem(DRAFT_KEY, JSON.stringify(checked));
    return { status: 'saved' };
  } catch {
    return { status: 'unavailable' };
  }
}

export function clearDraft(storage: StorageLike | null): { status: 'cleared' | 'unavailable' } {
  if (!storage) return { status: 'unavailable' };
  try {
    storage.removeItem(DRAFT_KEY);
    return { status: 'cleared' };
  } catch {
    return { status: 'unavailable' };
  }
}
