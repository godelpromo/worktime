import { describe, expect, it } from 'vitest';
import { resolveAds } from './ads';

const approved = {
  deployEnv: 'production',
  enabled: true,
  consentConfirmed: true,
  client: 'ca-pub-4821907365120984',
  slotBelowTool: '1111111111',
  slotInContent: '2222222222',
};

describe('resolveAds', () => {
  it('is off by default', () => {
    expect(resolveAds({ deployEnv: 'production', enabled: false }).active).toBe(false);
    expect(resolveAds({ deployEnv: 'preview', enabled: false }).active).toBe(false);
  });

  it('is on only in production with the flag and a well-formed publisher ID', () => {
    const ads = resolveAds(approved);
    expect(ads.active).toBe(true);
    expect(ads.client).toBe('ca-pub-4821907365120984');
    expect(ads.slots).toEqual({ 'below-tool': '1111111111', 'in-content': '2222222222' });
  });

  it('stays off until the owner confirms that the consent message is set up', () => {
    expect(resolveAds({ ...approved, consentConfirmed: false }).active).toBe(false);
    const { consentConfirmed: _omitted, ...withoutConfirmation } = approved;
    expect(resolveAds(withoutConfirmation).active).toBe(false);
  });

  it('stays off in previews and development even when the flag is set', () => {
    expect(resolveAds({ ...approved, deployEnv: 'preview' }).active).toBe(false);
    expect(resolveAds({ ...approved, deployEnv: 'development' }).active).toBe(false);
  });

  it('stays off when the publisher ID is missing or malformed', () => {
    expect(resolveAds({ ...approved, client: undefined }).active).toBe(false);
    expect(resolveAds({ ...approved, client: 'pub-123' }).active).toBe(false);
    expect(resolveAds({ ...approved, client: 'ca-pub-XXXXXXXX' }).active).toBe(false);
  });

  it('omits a placement whose slot ID is missing or malformed', () => {
    const ads = resolveAds({ ...approved, slotInContent: undefined });
    expect(ads.active).toBe(true);
    expect(ads.slots).toEqual({ 'below-tool': '1111111111' });
  });

  it('stays off when no placement has a valid slot, so the ad script never loads without a reserved slot', () => {
    expect(resolveAds({ ...approved, slotInContent: undefined, slotBelowTool: 'abc' })).toEqual({ active: false, client: null, slots: {} });
    expect(resolveAds({ ...approved, slotInContent: undefined, slotBelowTool: undefined }).active).toBe(false);
  });

  it.each(['ca-pub-0000000000000000', 'ca-pub-1234567890123456', 'ca-pub-1111111111111111', 'ca-pub-9999999999'])(
    'treats the sample publisher ID %s as not configured',
    (client) => {
      expect(resolveAds({ ...approved, client }).active).toBe(false);
    },
  );
});
