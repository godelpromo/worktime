/**
 * Site identity. Everything here is a placeholder until the owner chooses a brand and
 * supplies the real operator and contact details. A production build fails while any
 * placeholder remains (see `assertReadyForProduction`).
 */

export const site = {
  /** Working title. Replace with the chosen brand before launch. */
  name: 'Work-Time Toolbox',
  tagline: 'Fast work-hour calculations and printable timesheets',
  description:
    'Free calculators for work hours, biweekly timecards, overnight shifts, clock-out times, decimal hours and time totals. Calculations run in your browser.',
  operator: {
    /** The person or business that runs the site, as it should appear on About, Privacy and Terms. */
    name: '[Operator name]',
    /** City and state/country, or a mailing address if the operator wants one published. */
    location: '[Operator location]',
  },
  /** Mailbox for bug reports. Credentials for it never belong in this repository. */
  contactEmail: 'bugs@example.com',
  /** Shown on Privacy and Terms. Update whenever those pages change. */
  policiesUpdated: '[Date policies were last reviewed]',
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

const PLACEHOLDER = /\[[^\]]+\]|@example\.com$/;

export function placeholderFields(): string[] {
  const entries: [string, string][] = [
    ['operator.name', site.operator.name],
    ['operator.location', site.operator.location],
    ['contactEmail', site.contactEmail],
    ['policiesUpdated', site.policiesUpdated],
  ];
  return entries.filter(([, value]) => PLACEHOLDER.test(value)).map(([key]) => key);
}

/** Called while rendering production pages so placeholders cannot be published by accident. */
export function assertReadyForProduction(): void {
  const missing = placeholderFields();
  if (missing.length > 0) {
    throw new Error(`src/config/site.ts still has placeholder values: ${missing.join(', ')}. Fill them in before a production build.`);
  }
}
