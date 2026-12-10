import { describe, expect, it } from 'vitest';
import { resolveAds } from './ads';

const approved = {
  deployEnv: 'production',
  enabled: true,
  client: 'ca-pub-1234567890123456',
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
    expect(ads.client).toBe('ca-pub-1234567890123456');
    expect(ads.slots).toEqual({ 'below-tool': '1111111111', 'in-content': '2222222222' });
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
    const ads = resolveAds({ ...approved, slotInContent: undefined, slotBelowTool: 'abc' });
    expect(ads.active).toBe(true);
    expect(ads.slots).toEqual({});
  });
});
