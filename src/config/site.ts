/**
 * Site identity. The site is run by one person, not a business; the location is not
 * published. A production build fails while any placeholder remains
 * (see `assertReadyForProduction`).
 */

export const site = {
  /** The brand, matching the owner's domain hourtidy.com (registered 2026-12-10). */
  name: 'HourTidy',
  /** True only while `name` is a working title; production builds are refused while it is. */
  nameIsWorkingTitle: false as boolean,
  tagline: 'Fast work-hour calculations and printable timesheets',
  description:
    'Free calculators for work hours, weekly and biweekly timesheets, overnight shifts, clock-out times, decimal hours and time totals. They run in your browser.',
  operator: {
    /** Who runs the site, as shown on About, Privacy and Terms. The owner confirmed on 2026-12-14 that there is no business. */
    name: 'Justin Felt',
    /** True when the operator is a person rather than a company; the pages then call the site a personal project. */
    isIndividual: true as boolean,
    /** City and state/country only, never a street address. Null leaves it off the pages. */
    location: null as string | null,
  },
  /**
   * Published mailbox for bug reports, or null while none exists; the pages then say an
   * address is being set up. hello@hourtidy.com is a Cloudflare Email Routing address that
   * forwards to the owner. Credentials for it never belong in this repository.
   */
  contactEmail: 'hello@hourtidy.com' as string | null,
  /** Shown on Privacy and Terms. Update whenever those pages change. */
  /** Date on the Privacy page. */
  policiesUpdated: 'December 14, 2026',
  /** Date on the Terms page. */
  termsUpdated: 'December 23, 2026',
  vendors: {
    /** Company that serves the site and therefore sees ordinary request data. */
    hosting: 'Cloudflare',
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
    ['termsUpdated', site.termsUpdated],
  ];
  // null means "deliberately not published yet" and is allowed.
  const missing = entries.filter(([, value]) => value !== null && isPlaceholderValue(value)).map(([key]) => key);
  return site.nameIsWorkingTitle ? ['name', ...missing] : missing;
}

/** "Justin Felt" or "Justin Felt, Portland, Oregon", for sentences that name the operator. */
export const operatorLine = site.operator.location ? `${site.operator.name}, ${site.operator.location}` : site.operator.name;

/**
 * "Justin Felt, an individual" (or "…, an individual based in Portland, Oregon"), for
 * sentences that name the operator; a business operator gets `operatorLine` unchanged.
 */
export const operatorIntro = site.operator.isIndividual
  ? `${site.operator.name}, an individual${site.operator.location ? ` based in ${site.operator.location}` : ''}`
  : operatorLine;

/** The sentence that says who runs the site, used on About and Terms. */
export const operatorSentence = site.operator.isIndividual
  ? `${site.name} is a personal project run by ${operatorIntro}. It is not a company.`
  : `${site.name} is operated by ${operatorLine}.`;

/** Called while rendering production pages so placeholders cannot be published by accident. */
export function assertReadyForProduction(): void {
  const missing = placeholderFields();
  if (missing.length > 0) {
    throw new Error(`src/config/site.ts still has placeholder values: ${missing.join(', ')}. Fill them in before a production build.`);
  }
}
