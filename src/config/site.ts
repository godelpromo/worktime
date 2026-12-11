/**
 * Site identity. The operator name is a stand-in and the location and contact address
 * are not published yet; the owner replaces them when ready. A production build fails while any
 * placeholder remains (see `assertReadyForProduction`).
 */

export const site = {
  /** The brand, matching the owner's domain hourtidy.com (registered 2026-12-10). */
  name: 'HourTidy',
  /** True only while `name` is a working title; production builds are refused while it is. */
  nameIsWorkingTitle: false as boolean,
  tagline: 'Fast work-hour calculations and printable timesheets',
  description:
    'Free calculators for work hours, biweekly timecards, overnight shifts, clock-out times, decimal hours and time totals. Calculations run in your browser.',
  operator: {
    /**
     * Who runs the site, as shown on About, Privacy and Terms. A stand-in (the brand
     * itself) until the owner supplies a person or business name.
     */
    name: 'HourTidy',
    /** City and state/country, or a mailing address. Null leaves it off the pages. */
    location: null as string | null,
  },
  /**
   * Published mailbox for bug reports, or null while none exists; the pages then say an
   * address is being set up. Credentials for it never belong in this repository.
   */
  contactEmail: null as string | null,
  /** Shown on Privacy and Terms. Update whenever those pages change. */
  policiesUpdated: 'December 10, 2026',
  vendors: {
    /** Company that serves the site and therefore sees ordinary request data. */
    hosting: 'Cloudflare',
    /**
     * Analytics service, once one is chosen and wired to `setAnalyticsSink`.
     * While this is null the privacy page says no analytics service is used.
     */
    analytics: null as string | null,
  },
} as const;

const BRACKETED = /\[[^\]]+\]/;
/** Reserved documentation domains and top-level domains that can never receive mail. */
const RESERVED_MAIL_DOMAIN = /@(?:[^@]*\.)?(?:example\.(?:com|org|net)|example|test|invalid|localhost)$/i;

/** True for a value that is blank, still in [brackets], or an address at a reserved example domain. */
export function isPlaceholderValue(value: string): boolean {
  return value.trim() === '' || BRACKETED.test(value) || RESERVED_MAIL_DOMAIN.test(value.trim());
}

export function placeholderFields(): string[] {
  const entries: [string, string | null][] = [
    ['operator.name', site.operator.name],
    ['operator.location', site.operator.location],
    ['contactEmail', site.contactEmail],
    ['policiesUpdated', site.policiesUpdated],
  ];
  // null means "deliberately not published yet" and is allowed.
  const missing = entries.filter(([, value]) => value !== null && isPlaceholderValue(value)).map(([key]) => key);
  return site.nameIsWorkingTitle ? ['name', ...missing] : missing;
}

/** "HourTidy" or "HourTidy, Portland, Oregon", for sentences that name the operator. */
export const operatorLine = site.operator.location ? `${site.operator.name}, ${site.operator.location}` : site.operator.name;

/** Called while rendering production pages so placeholders cannot be published by accident. */
export function assertReadyForProduction(): void {
  const missing = placeholderFields();
  if (missing.length > 0) {
    throw new Error(`src/config/site.ts still has placeholder values: ${missing.join(', ')}. Fill them in before a production build.`);
  }
}
