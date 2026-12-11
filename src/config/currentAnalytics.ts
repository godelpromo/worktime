/**
 * The measurement configuration for this build, read once from the build environment.
 * The rules themselves are in analytics.ts, which has no Astro imports and is unit tested.
 */
import { PUBLIC_DEPLOY_ENV, PUBLIC_GA4_MEASUREMENT_ID } from 'astro:env/client';
import { resolveAnalytics } from './analytics';

export const currentAnalytics = resolveAnalytics({
  deployEnv: PUBLIC_DEPLOY_ENV,
  measurementId: PUBLIC_GA4_MEASUREMENT_ID,
});
