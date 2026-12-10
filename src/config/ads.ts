/**
 * Advertising feature flag. Ads are off unless the build is the production site, the
 * flag is on, and a real publisher ID is configured. Development, automated tests and
 * preview builds can never load an ad script.
 */

export type AdPlacement = 'below-tool' | 'in-content';

export interface AdsEnvironment {
  deployEnv: string;
  enabled: boolean;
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

export function resolveAds(env: AdsEnvironment): AdsConfig {
  const off: AdsConfig = { active: false, client: null, slots: {} };
  if (env.deployEnv !== 'production' || !env.enabled) return off;
  if (!env.client || !PUBLISHER_ID.test(env.client)) return off;
  const slots: AdsConfig['slots'] = {};
  if (env.slotBelowTool && SLOT_ID.test(env.slotBelowTool)) slots['below-tool'] = env.slotBelowTool;
  if (env.slotInContent && SLOT_ID.test(env.slotInContent)) slots['in-content'] = env.slotInContent;
  return { active: true, client: env.client, slots };
}
