import { describe, expect, it } from 'vitest';
import { TIMECARD_DAYS } from '../time/limits';
import { blankRowInput } from '../time/timecard';
import { DRAFT_KEY, MAX_NAME_LENGTH, clearDraft, loadDraft, saveDraft, type StorageLike, type TimecardDraft } from './timecardDraft';

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const throwingStorage: StorageLike = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
  removeItem: () => {
    throw new Error('SecurityError');
  },
};

function draft(overrides: Partial<TimecardDraft> = {}): TimecardDraft {
  const rows = Array.from({ length: TIMECARD_DAYS }, () => blankRowInput());
  rows[0] = { start: { text: '9:00', meridiem: 'AM' }, end: { text: '5:30', meridiem: 'PM' }, endNextDay: false, breakText: '30' };
  return { version: 1, savedAt: '2026-12-10T18:00:00.000Z', periodStart: '2026-12-14', mode: '12h', name: 'Alex', rows, ...overrides };
}

describe('timecard draft storage', () => {
  it('round-trips a draft', () => {
    const storage = memoryStorage();
    expect(saveDraft(storage, draft())).toEqual({ status: 'saved' });
    expect(loadDraft(storage)).toEqual({ status: 'found', draft: draft() });
  });

  it('stores a versioned JSON document under the documented key', () => {
    const storage = memoryStorage();
    saveDraft(storage, draft());
    expect(JSON.parse(storage.data.get(DRAFT_KEY)!).version).toBe(1);
  });

  it('reports no draft when nothing is saved', () => {
    expect(loadDraft(memoryStorage())).toEqual({ status: 'none' });
  });

  it('reports unavailable storage instead of throwing', () => {
    expect(loadDraft(null)).toEqual({ status: 'unavailable' });
    expect(loadDraft(throwingStorage)).toEqual({ status: 'unavailable' });
    expect(saveDraft(null, draft())).toEqual({ status: 'unavailable' });
    expect(saveDraft(throwingStorage, draft())).toEqual({ status: 'unavailable' });
    expect(clearDraft(throwingStorage)).toEqual({ status: 'unavailable' });
  });

  it.each([
    ['not json', '{not json'],
    ['a JSON string', '"hello"'],
    ['null', 'null'],
    ['wrong row count', JSON.stringify({ ...draft(), rows: draft().rows.slice(0, 3) })],
    ['bad row shape', JSON.stringify({ ...draft(), rows: draft().rows.map(() => ({ start: 5 })) })],
    ['bad meridiem', JSON.stringify({ ...draft(), rows: draft().rows.map((r) => ({ ...r, start: { text: '9', meridiem: 'XM' } })) })],
    ['bad date', JSON.stringify({ ...draft(), periodStart: '2026-02-31' })],
    ['bad mode', JSON.stringify({ ...draft(), mode: '36h' })],
    ['oversized text', JSON.stringify({ ...draft(), name: 'x'.repeat(5000) })],
    ['oversized field', JSON.stringify({ ...draft(), rows: draft().rows.map((r) => ({ ...r, breakText: '1'.repeat(500) })) })],
  ])('reports a corrupt draft for %s', (_label, raw) => {
    expect(loadDraft(memoryStorage({ [DRAFT_KEY]: raw }))).toEqual({ status: 'corrupt' });
  });

  it('reports an unsupported version separately so newer data is not misread', () => {
    const raw = JSON.stringify({ ...draft(), version: 2 });
    expect(loadDraft(memoryStorage({ [DRAFT_KEY]: raw }))).toEqual({ status: 'unsupported' });
  });

  it.each([
    ['a missing version', (({ version: _version, ...rest }) => rest)(draft())],
    ['a version stored as text', { ...draft(), version: '1' }],
    ['a null version', { ...draft(), version: null }],
  ])('reports a corrupt draft for %s', (_label, value) => {
    expect(loadDraft(memoryStorage({ [DRAFT_KEY]: JSON.stringify(value) }))).toEqual({ status: 'corrupt' });
  });

  it('round-trips a draft whose start date is blank, so entries are kept while the date is being changed', () => {
    const storage = memoryStorage();
    expect(saveDraft(storage, draft({ periodStart: '' }))).toEqual({ status: 'saved' });
    expect(loadDraft(storage)).toEqual({ status: 'found', draft: draft({ periodStart: '' }) });
  });

  it.each([
    ['a name over the limit', draft({ name: 'x'.repeat(MAX_NAME_LENGTH + 1) })],
    ['an invalid date', draft({ periodStart: '2026-02-31' })],
    ['an oversized field', draft({ rows: draft().rows.map((r) => ({ ...r, breakText: '1'.repeat(33) })) })],
  ])('refuses to save a draft it could not load again: %s', (_label, value) => {
    const storage = memoryStorage();
    expect(saveDraft(storage, value)).toEqual({ status: 'invalid' });
    expect(storage.data.has(DRAFT_KEY)).toBe(false);
  });

  it('ignores unknown extra properties rather than keeping them', () => {
    const raw = JSON.stringify({ ...draft(), employer: 'ACME', rows: draft().rows.map((r) => ({ ...r, note: 'x' })) });
    const loaded = loadDraft(memoryStorage({ [DRAFT_KEY]: raw }));
    expect(loaded).toEqual({ status: 'found', draft: draft() });
  });

  it('clears the saved draft', () => {
    const storage = memoryStorage();
    saveDraft(storage, draft());
    expect(clearDraft(storage)).toEqual({ status: 'cleared' });
    expect(loadDraft(storage)).toEqual({ status: 'none' });
  });
});
