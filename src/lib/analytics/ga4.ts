/**
 * Google Analytics 4, connected to the four-event vocabulary in events.ts.
 *
 * What this module guarantees:
 * - Nothing is loaded and nothing is sent for a visitor who turned measurement off,
 *   whose browser sends Global Privacy Control, or whose time zone is in a region
 *   where consent would be needed first (there is no consent banner).
 * - Advertising uses of the data are denied for everyone.
 * - Only the events built by events.ts are sent, plus the page view that the Google
 *   tag records on load. Page addresses never contain calculator inputs.
 * - A blocked or failing Google script cannot break a tool: every call here only
 *   pushes onto a plain array.
 */

import { setAnalyticsSink, type AnalyticsEvent } from './events';

/** localStorage key for the visitor's "measurement off" choice. Holds the value "1" only. */
export const OPT_OUT_KEY = 'wtt.measurement-off';

/**
 * EEA member states, the United Kingdom and Switzerland (ISO 3166-1 alpha-2), plus the
 * EU's outermost regions that carry their own codes (French Guiana, Guadeloupe,
 * Martinique, Saint Martin, Réunion, Mayotte).
 */
export const CONSENT_REGIONS = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV',
  'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH',
  'GF', 'GP', 'MQ', 'MF', 'RE', 'YT',
] as const;

/** Time zones outside the Europe/ prefix that belong to the consent regions, plus older aliases. */
const CONSENT_TIME_ZONES = new Set([
  'Atlantic/Reykjavik', 'Atlantic/Canary', 'Atlantic/Madeira', 'Atlantic/Azores', 'Atlantic/Jan_Mayen',
  'Arctic/Longyearbyen', 'Africa/Ceuta', 'Asia/Nicosia', 'Asia/Famagusta',
  'America/Cayenne', 'America/Guadeloupe', 'America/Martinique', 'America/Marigot', 'Indian/Reunion', 'Indian/Mayotte',
  'GB', 'GB-Eire', 'Eire', 'Iceland', 'Poland', 'Portugal', 'CET', 'MET', 'EET', 'WET',
]);

/** True for a time zone in a region where consent would be needed before measuring. */
export function inConsentRegion(timeZone: string | undefined): boolean {
  if (!timeZone) return false;
  return timeZone.startsWith('Europe/') || CONSENT_TIME_ZONES.has(timeZone);
}

export interface VisitorSignals {
  optedOut: boolean;
  globalPrivacyControl: boolean | undefined;
  timeZone: string | undefined;
}

/** True only when none of the visitor's signals asks for measurement to stay off. */
export function measurementAllowed(signals: VisitorSignals): boolean {
  if (signals.optedOut) return false;
  if (signals.globalPrivacyControl === true) return false;
  return !inConsentRegion(signals.timeZone);
}

export interface Ga4Event {
  name: string;
  params: Record<string, string>;
}

/** Copies the fixed identifiers of an event, field by field, and nothing else. */
export function toGa4Event(event: AnalyticsEvent): Ga4Event {
  switch (event.type) {
    case 'tool_used':
    case 'result_copied':
      return { name: event.type, params: { tool: event.tool } };
    case 'export_requested':
      return { name: event.type, params: { tool: event.tool, format: event.format } };
    case 'validation_error':
      return { name: event.type, params: { tool: event.tool, category: event.category } };
  }
}

type TagWindow = Window & { dataLayer?: unknown[] } & Record<string, unknown>;

function storageOf(win: Window): Storage | null {
  try {
    return win.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readOptOut(win: Window): boolean {
  try {
    return storageOf(win)?.getItem(OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

/** Saves or clears the choice. Returns false when the browser blocks storage. */
export function writeOptOut(win: Window, off: boolean): boolean {
  try {
    const storage = storageOf(win);
    if (!storage) return false;
    if (off) storage.setItem(OPT_OUT_KEY, '1');
    else storage.removeItem(OPT_OUT_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Expires the cookies Google Analytics set (`_ga` and `_ga_<property>`), on this host and its parent domains. */
export function clearMeasurementCookies(win: Window, doc: Document): void {
  const names = doc.cookie
    .split(';')
    .map((pair) => pair.split('=')[0]?.trim() ?? '')
    .filter((name) => name === '_ga' || name.startsWith('_ga_'));
  if (names.length === 0) return;
  const labels = win.location.hostname.split('.');
  const domains = [''];
  for (let index = 0; index <= labels.length - 2; index += 1) {
    const suffix = labels.slice(index).join('.');
    domains.push(`; domain=${suffix}`, `; domain=.${suffix}`);
  }
  for (const name of names) {
    for (const domain of domains) {
      doc.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`;
    }
  }
}

/** Tells an already loaded Google tag to stop sending for this property. */
export function disableProperty(win: Window, measurementId: string): void {
  (win as TagWindow)[`ga-disable-${measurementId}`] = true;
}

export interface Ga4Options {
  measurementId: string;
  win: Window;
  doc: Document;
}

/**
 * Queues the consent defaults and the property configuration, then adds the Google tag
 * script. Returns the function that queues one event.
 */
export function installGa4({ measurementId, win, doc }: Ga4Options): (event: AnalyticsEvent) => void {
  const tagWindow = win as TagWindow;
  const dataLayer = (tagWindow.dataLayer = tagWindow.dataLayer ?? []);
  // The Google tag reads `arguments` objects, not arrays.
  const gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments);
  } as (...args: unknown[]) => void;

  const adsDenied = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
  gtag('consent', 'default', { ...adsDenied, analytics_storage: 'granted' });
  // For visitors in a consent region whose time zone did not give them away: Google applies
  // the more specific regional default, so no analytics cookie is set there. It does not stop
  // the tag from sending cookieless pings; only the time-zone check above stops all sending.
  gtag('consent', 'default', { ...adsDenied, analytics_storage: 'denied', region: [...CONSENT_REGIONS] });
  gtag('js', new Date());
  gtag('config', measurementId, { allow_google_signals: false, allow_ad_personalization_signals: false });

  const script = doc.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  doc.head.appendChild(script);

  return (event) => {
    const { name, params } = toGa4Event(event);
    gtag('event', name, params);
  };
}

function browserTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

/** Reads the three signals from the browser. Pass `timeZone` to override the browser's own (tests). */
export function visitorSignals(win: Window, timeZone: string | undefined = browserTimeZone()): VisitorSignals {
  return {
    optedOut: readOptOut(win),
    globalPrivacyControl: (win.navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl,
    timeZone,
  };
}

export interface StartOptions {
  measurementId: string;
  win?: Window;
  doc?: Document;
  timeZone?: string | undefined;
}

/**
 * Starts measurement for this page view if the visitor's signals allow it, and connects
 * the event layer to it. Returns whether measurement started.
 */
export function startMeasurement(options: StartOptions): boolean {
  const win = options.win ?? window;
  const doc = options.doc ?? document;
  const signals = 'timeZone' in options ? visitorSignals(win, options.timeZone) : visitorSignals(win);
  if (!measurementAllowed(signals)) {
    disableProperty(win, options.measurementId);
    // Cookies from a visit before the visitor opted out, turned on GPC or travelled.
    clearMeasurementCookies(win, doc);
    return false;
  }
  setAnalyticsSink(installGa4({ measurementId: options.measurementId, win, doc }));
  return true;
}

/**
 * Applies a "measurement off" choice made in another tab to this one: stops the tag already
 * on this page and removes its cookies, so the other tab's choice is not undone by this one.
 */
export function watchOptOut(win: Window, doc: Document, measurementId: string): void {
  win.addEventListener('storage', (event) => {
    if (event.key !== OPT_OUT_KEY || event.newValue !== '1') return;
    disableProperty(win, measurementId);
    clearMeasurementCookies(win, doc);
  });
}
