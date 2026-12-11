/**
 * The ads configuration for this build, read once from the build environment. Astro
 * files import this; the rules themselves are in ads.ts, which has no Astro imports
 * and is unit tested.
 *
 * Before turning ads on: consent mode state is shared by every Google tag on a page.
 * src/lib/analytics/ga4.ts denies ad storage and personalization for measured visitors and
 * sets no defaults at all for visitors it does not measure. The ad network's certified
 * consent message has to take over consent for both groups, so revisit ga4.ts then.
 */
import {
  PUBLIC_ADSENSE_CLIENT,
  PUBLIC_ADSENSE_SLOT_BELOW_TOOL,
  PUBLIC_ADSENSE_SLOT_IN_CONTENT,
  PUBLIC_ADS_CONSENT_CONFIRMED,
  PUBLIC_ADS_ENABLED,
  PUBLIC_DEPLOY_ENV,
} from 'astro:env/client';
import { resolveAds } from './ads';

export const currentAds = resolveAds({
  deployEnv: PUBLIC_DEPLOY_ENV,
  enabled: PUBLIC_ADS_ENABLED,
  consentConfirmed: PUBLIC_ADS_CONSENT_CONFIRMED,
  client: PUBLIC_ADSENSE_CLIENT,
  slotBelowTool: PUBLIC_ADSENSE_SLOT_BELOW_TOOL,
  slotInContent: PUBLIC_ADSENSE_SLOT_IN_CONTENT,
});
