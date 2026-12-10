/**
 * Advertising feature flag. Ads are off unless the build is the production site, the
 * flag is on, the owner has confirmed the consent setup, a real publisher ID is
 * configured, and at least one ad slot has an ID. Development, automated tests and
 * preview builds can never load an ad script.
 */

export type AdPlacement = 'below-tool' | 'in-content';

export interface AdsEnvironment {
  deployEnv: string;
  enabled: boolean;
  /** The owner's confirmation that a certified consent message is configured with the ad network. */
  consentConfirmed?: boolean | undefined;
  client?: string | undefined;
  slotBelowTool?: string | undefined;
  slotInContent?: string | undefined;
}

export interface AdsConfig {
  active: boolean;
  client: string | null;
  slots: Partial<Record<AdPlacement, string>>;
}

const PUBLISHER_ID = /^ca-pub-\d{10,20}$/;
const SLOT_ID = /^\d{6,20}$/;

/** Documentation samples such as ca-pub-0000000000000000 or ca-pub-1234567890123456 are not real accounts. */
function isSampleId(client: string): boolean {
  const digits = client.slice('ca-pub-'.length);
  return /^(\d)\1+$/.test(digits) || '12345678901234567890'.startsWith(digits);
}

export function resolveAds(env: AdsEnvironment): AdsConfig {
  const off: AdsConfig = { active: false, client: null, slots: {} };
  if (env.deployEnv !== 'production' || !env.enabled || env.consentConfirmed !== true) return off;
  if (!env.client || !PUBLISHER_ID.test(env.client) || isSampleId(env.client)) return off;
  const slots: AdsConfig['slots'] = {};
  if (env.slotBelowTool && SLOT_ID.test(env.slotBelowTool)) slots['below-tool'] = env.slotBelowTool;
  if (env.slotInContent && SLOT_ID.test(env.slotInContent)) slots['in-content'] = env.slotInContent;
  // Without a reserved slot the ad script could only place automatic ads, which the
  // layout does not control, so the script is not loaded at all.
  if (Object.keys(slots).length === 0) return off;
  return { active: true, client: env.client, slots };
}
