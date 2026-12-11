import { afterEach, describe, expect, it } from 'vitest';
import { ERROR_CATEGORIES } from '../time/result';
import { setAnalyticsSink, track } from './events';
import {
  CONSENT_REGIONS,
  OPT_OUT_KEY,
  clearMeasurementCookies,
  installGa4,
  measurementAllowed,
  readOptOut,
  startMeasurement,
  watchOptOut,
  toGa4Event,
  writeOptOut,
} from './ga4';

const ID = 'G-7H2KQ9LM4T';

/** The smallest window and document that the loader touches. */
function fakeBrowser(options: { timeZone?: string; gpc?: boolean; storage?: Record<string, string>; cookie?: string; hostname?: string } = {}) {
  const scripts: Array<{ src: string; async: boolean }> = [];
  const stored: Record<string, string> = { ...(options.storage ?? {}) };
  const cookieWrites: string[] = [];
  const doc = {
    createElement: () => ({ src: '', async: false }),
    head: { appendChild: (node: { src: string; async: boolean }) => void scripts.push(node) },
    get cookie() {
      return options.cookie ?? '';
    },
    set cookie(value: string) {
      cookieWrites.push(value);
    },
  };
  const events = new EventTarget();
  const win = {
    addEventListener: events.addEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
    navigator: { globalPrivacyControl: options.gpc },
    localStorage: {
      getItem: (key: string) => stored[key] ?? null,
      setItem: (key: string, value: string) => void (stored[key] = value),
      removeItem: (key: string) => void delete stored[key],
    },
    location: { hostname: options.hostname ?? 'hourtidy.com' },
    document: doc,
    timeZone: options.timeZone ?? 'America/Los_Angeles',
  } as unknown as Window & { dataLayer?: unknown[]; timeZone: string } & Record<string, unknown>;
  return { win, doc: doc as unknown as Document, scripts, stored, cookieWrites };
}

/** dataLayer entries are `arguments` objects; turn them into arrays for comparison. */
function entries(win: { dataLayer?: unknown[] }): unknown[][] {
  return (win.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>));
}

afterEach(() => setAnalyticsSink(null));

describe('measurementAllowed', () => {
  const base = { optedOut: false, globalPrivacyControl: false, timeZone: 'America/Chicago' };

  it('allows measurement for an ordinary visitor', () => {
    expect(measurementAllowed(base)).toBe(true);
    expect(measurementAllowed({ ...base, globalPrivacyControl: undefined })).toBe(true);
  });

  it('refuses when the visitor turned measurement off', () => {
    expect(measurementAllowed({ ...base, optedOut: true })).toBe(false);
  });

  it('refuses when the browser sends the Global Privacy Control signal', () => {
    expect(measurementAllowed({ ...base, globalPrivacyControl: true })).toBe(false);
  });

  it('refuses for time zones where consent would be needed first', () => {
    for (const timeZone of ['Europe/Berlin', 'Europe/London', 'Europe/Zurich', 'Atlantic/Reykjavik', 'Atlantic/Canary', 'Asia/Nicosia']) {
      expect(measurementAllowed({ ...base, timeZone }), timeZone).toBe(false);
    }
  });

  it('refuses for the EU regions outside Europe (French overseas regions and Saint Martin)', () => {
    for (const timeZone of ['America/Cayenne', 'America/Guadeloupe', 'America/Martinique', 'America/Marigot', 'Indian/Reunion', 'Indian/Mayotte']) {
      expect(measurementAllowed({ ...base, timeZone }), timeZone).toBe(false);
    }
  });

  it('allows other time zones, and an unknown time zone', () => {
    for (const timeZone of ['America/New_York', 'Asia/Tokyo', 'Australia/Sydney', 'UTC', undefined]) {
      expect(measurementAllowed({ ...base, timeZone }), String(timeZone)).toBe(true);
    }
  });
});

describe('toGa4Event', () => {
  it('maps each event to a GA4 event name and its fixed identifiers only', () => {
    expect(toGa4Event({ type: 'tool_used', tool: 'timecard' })).toEqual({ name: 'tool_used', params: { tool: 'timecard' } });
    expect(toGa4Event({ type: 'result_copied', tool: 'decimal' })).toEqual({ name: 'result_copied', params: { tool: 'decimal' } });
    expect(toGa4Event({ type: 'export_requested', tool: 'timecard', format: 'csv' })).toEqual({
      name: 'export_requested',
      params: { tool: 'timecard', format: 'csv' },
    });
    const category = ERROR_CATEGORIES[0]!;
    expect(toGa4Event({ type: 'validation_error', tool: 'overnight', category })).toEqual({
      name: 'validation_error',
      params: { tool: 'overnight', category },
    });
  });

  it('does not pass through extra properties that reach it by mistake', () => {
    const sneaky = { type: 'tool_used', tool: 'timecard', name: 'Zebra Quartz', start: '07:13' } as never;
    expect(toGa4Event(sneaky)).toEqual({ name: 'tool_used', params: { tool: 'timecard' } });
  });
});

describe('installGa4', () => {
  it('sets consent defaults before anything else, with advertising uses denied everywhere', () => {
    const { win, doc } = fakeBrowser();
    installGa4({ measurementId: ID, win, doc });
    const [first, second] = entries(win);
    expect(first).toEqual([
      'consent',
      'default',
      { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' },
    ]);
    expect(second).toEqual([
      'consent',
      'default',
      {
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        analytics_storage: 'denied',
        region: [...CONSENT_REGIONS],
      },
    ]);
  });

  it('lists the EEA countries, the United Kingdom and Switzerland as consent regions', () => {
    expect(CONSENT_REGIONS).toHaveLength(38);
    for (const code of ['GF', 'GP', 'MQ', 'MF', 'RE', 'YT']) expect(CONSENT_REGIONS).toContain(code);
    for (const code of ['DE', 'FR', 'IE', 'IS', 'LI', 'NO', 'GB', 'CH']) expect(CONSENT_REGIONS).toContain(code);
    expect(CONSENT_REGIONS).not.toContain('US');
  });

  it('configures the property with advertising features off, then loads the Google tag once', () => {
    const { win, doc, scripts } = fakeBrowser();
    installGa4({ measurementId: ID, win, doc });
    const all = entries(win);
    expect(all[2]?.[0]).toBe('js');
    expect(all[2]?.[1]).toBeInstanceOf(Date);
    expect(all[3]).toEqual(['config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false }]);
    expect(all).toHaveLength(4);
    expect(scripts).toEqual([{ src: `https://www.googletagmanager.com/gtag/js?id=${ID}`, async: true }]);
  });

  it('pushes `arguments` objects, which is the form the Google tag reads', () => {
    const { win, doc } = fakeBrowser();
    installGa4({ measurementId: ID, win, doc });
    expect(Array.isArray(win.dataLayer?.[0])).toBe(false);
    expect(Object.prototype.toString.call(win.dataLayer?.[0])).toBe('[object Arguments]');
  });

  it('returns a sender that queues events for the property', () => {
    const { win, doc } = fakeBrowser();
    const send = installGa4({ measurementId: ID, win, doc });
    send({ type: 'export_requested', tool: 'timecard', format: 'print' });
    expect(entries(win).at(-1)).toEqual(['event', 'export_requested', { tool: 'timecard', format: 'print' }]);
  });
});

describe('opt-out storage', () => {
  it('reads and writes the choice under one key that holds no personal data', () => {
    const { win, stored } = fakeBrowser();
    expect(readOptOut(win)).toBe(false);
    expect(writeOptOut(win, true)).toBe(true);
    expect(stored).toEqual({ [OPT_OUT_KEY]: '1' });
    expect(readOptOut(win)).toBe(true);
    expect(writeOptOut(win, false)).toBe(true);
    expect(stored).toEqual({});
    expect(readOptOut(win)).toBe(false);
  });

  it('treats blocked storage as "not opted out" for reading and reports a failed write', () => {
    const blocked = {
      get localStorage(): Storage {
        throw new Error('blocked');
      },
    } as unknown as Window;
    expect(readOptOut(blocked)).toBe(false);
    expect(writeOptOut(blocked, true)).toBe(false);
  });
});

describe('clearMeasurementCookies', () => {
  it('expires the Google Analytics cookies on the host and its parent domain, and leaves others alone', () => {
    const { win, doc, cookieWrites } = fakeBrowser({ cookie: '_ga=GA1.1.1.1; _ga_7H2KQ9LM4T=GS1.1; theme=dark', hostname: 'www.hourtidy.com' });
    clearMeasurementCookies(win, doc);
    const expired = (name: string, domain: string) =>
      cookieWrites.some((write) => write.startsWith(`${name}=;`) && write.includes('expires=Thu, 01 Jan 1970') && write.includes(`domain=${domain}`));
    expect(expired('_ga', '.hourtidy.com')).toBe(true);
    expect(expired('_ga', 'www.hourtidy.com')).toBe(true);
    expect(expired('_ga_7H2KQ9LM4T', '.hourtidy.com')).toBe(true);
    expect(cookieWrites.some((write) => write.startsWith('theme='))).toBe(false);
  });
});

describe('startMeasurement', () => {
  it('loads the tag and forwards tracked events for an ordinary visitor', () => {
    const { win, doc, scripts } = fakeBrowser();
    expect(startMeasurement({ measurementId: ID, win, doc, timeZone: 'America/Denver' })).toBe(true);
    expect(scripts).toHaveLength(1);
    track('tool_used', { tool: 'work-hours' });
    expect(entries(win).at(-1)).toEqual(['event', 'tool_used', { tool: 'work-hours' }]);
  });

  it.each([
    ['the visitor turned measurement off', { storage: { [OPT_OUT_KEY]: '1' } }, 'America/Denver'],
    ['the browser sends Global Privacy Control', { gpc: true }, 'America/Denver'],
    ['the time zone is in a consent region', {}, 'Europe/Paris'],
  ])('does nothing at all when %s', (_reason, options, timeZone) => {
    const { win, doc, scripts } = fakeBrowser(options);
    expect(startMeasurement({ measurementId: ID, win, doc, timeZone })).toBe(false);
    expect(scripts).toEqual([]);
    expect(win.dataLayer).toBeUndefined();
    track('tool_used', { tool: 'work-hours' });
    expect(win.dataLayer).toBeUndefined();
  });

  it('marks the property as disabled when measurement is refused, in case a tag is loaded some other way', () => {
    const { win, doc } = fakeBrowser({ gpc: true });
    startMeasurement({ measurementId: ID, win, doc, timeZone: 'America/Denver' });
    expect((win as unknown as Record<string, unknown>)[`ga-disable-${ID}`]).toBe(true);
  });

  it('removes Google Analytics cookies left from an earlier visit when measurement is refused', () => {
    const { win, doc, cookieWrites } = fakeBrowser({ gpc: true, cookie: '_ga=GA1.1.1.1; theme=dark', hostname: 'hourtidy.com' });
    startMeasurement({ measurementId: ID, win, doc, timeZone: 'America/Denver' });
    expect(cookieWrites.some((write) => write.startsWith('_ga=;') && write.includes('expires=Thu, 01 Jan 1970'))).toBe(true);
  });
});

describe('watchOptOut', () => {
  it('stops measurement in this tab when another tab turns it off', () => {
    const { win, doc, cookieWrites } = fakeBrowser({ cookie: '_ga=GA1.1.1.1', hostname: 'hourtidy.com' });
    watchOptOut(win, doc, ID);
    win.dispatchEvent(Object.assign(new Event('storage'), { key: OPT_OUT_KEY, newValue: '1' }));
    expect((win as unknown as Record<string, unknown>)[`ga-disable-${ID}`]).toBe(true);
    expect(cookieWrites.some((write) => write.startsWith('_ga=;'))).toBe(true);
  });

  it('ignores other storage changes', () => {
    const { win, doc } = fakeBrowser({ cookie: '_ga=GA1.1.1.1', hostname: 'hourtidy.com' });
    watchOptOut(win, doc, ID);
    win.dispatchEvent(Object.assign(new Event('storage'), { key: 'wtt.timecard', newValue: '{}' }));
    win.dispatchEvent(Object.assign(new Event('storage'), { key: OPT_OUT_KEY, newValue: null }));
    expect((win as unknown as Record<string, unknown>)[`ga-disable-${ID}`]).toBeUndefined();
  });
});
