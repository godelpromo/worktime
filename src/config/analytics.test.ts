import { describe, expect, it } from 'vitest';
import { resolveAnalytics } from './analytics';

describe('resolveAnalytics', () => {
  it('is off when no measurement ID is configured', () => {
    expect(resolveAnalytics({ deployEnv: 'production' })).toEqual({ active: false, measurementId: null, vendor: null });
    expect(resolveAnalytics({ deployEnv: 'production', measurementId: '' }).active).toBe(false);
  });

  it('is on in production with a well-formed GA4 measurement ID, and names the vendor', () => {
    expect(resolveAnalytics({ deployEnv: 'production', measurementId: 'G-7H2KQ9LM4T' })).toEqual({
      active: true,
      measurementId: 'G-7H2KQ9LM4T',
      vendor: 'Google Analytics',
    });
  });

  it('stays off in previews and development, so test traffic never reaches the property', () => {
    expect(resolveAnalytics({ deployEnv: 'preview', measurementId: 'G-7H2KQ9LM4T' }).active).toBe(false);
    expect(resolveAnalytics({ deployEnv: 'development', measurementId: 'G-7H2KQ9LM4T' }).active).toBe(false);
  });

  it('rejects IDs of the wrong kind or shape', () => {
    for (const measurementId of ['UA-12345678-1', 'GTM-ABC1234', 'AW-123456789', 'g-7h2kq9lm4t', 'G-', 'G-7H2K', 'G-7H2KQ9LM4T; alert(1)', ' G-7H2KQ9LM4T']) {
      expect(resolveAnalytics({ deployEnv: 'production', measurementId }).active, measurementId).toBe(false);
    }
  });

  it('rejects documentation samples, which are not real properties', () => {
    for (const measurementId of ['G-XXXXXXXXXX', 'G-0000000000', 'G-1234567890', 'G-ABCDEFGHIJ']) {
      expect(resolveAnalytics({ deployEnv: 'production', measurementId }).active, measurementId).toBe(false);
    }
  });
});
