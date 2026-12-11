/**
 * Measurement feature flag. Google Analytics is loaded only when the build is the
 * production site and a real GA4 measurement ID is configured. Development, automated
 * tests and preview builds can never send data to the property.
 */

export interface AnalyticsEnvironment {
  deployEnv: string;
  measurementId?: string | undefined;
}

export interface AnalyticsConfig {
  active: boolean;
  measurementId: string | null;
  /** Name shown on the Privacy page, or null when no analytics service is used. */
  vendor: string | null;
}

export const ANALYTICS_VENDOR = 'Google Analytics';

const MEASUREMENT_ID = /^G-[A-Z0-9]{8,12}$/;

/** Documentation samples such as G-XXXXXXXXXX or G-1234567890 are not real properties. */
function isSampleId(measurementId: string): boolean {
  const body = measurementId.slice('G-'.length);
  return /^(.)\1+$/.test(body) || '1234567890123'.startsWith(body) || 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.startsWith(body);
}

export function resolveAnalytics(env: AnalyticsEnvironment): AnalyticsConfig {
  const off: AnalyticsConfig = { active: false, measurementId: null, vendor: null };
  if (env.deployEnv !== 'production') return off;
  const id = env.measurementId;
  if (!id || !MEASUREMENT_ID.test(id) || isSampleId(id)) return off;
  return { active: true, measurementId: id, vendor: ANALYTICS_VENDOR };
}
