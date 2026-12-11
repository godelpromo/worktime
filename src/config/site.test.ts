import { describe, expect, it } from 'vitest';
import { isPlaceholderValue, placeholderFields, site } from './site';

describe('placeholder detection', () => {
  it.each(['[Operator name]', 'Acme [City]', 'bugs@example.com', 'bugs@example.org', 'bugs@EXAMPLE.net', 'me@mail.example', 'me@sub.example.com', 'x@site.test', 'x@nowhere.invalid', ''])(
    'treats %j as a placeholder',
    (value) => {
      expect(isPlaceholderValue(value)).toBe(true);
    },
  );

  it.each(['Jordan Rivera', 'Portland, Oregon', 'bugs@worktimetools.com', 'hello@myexample.com', 'December 10, 2026'])(
    'accepts the real value %j',
    (value) => {
      expect(isPlaceholderValue(value)).toBe(false);
    },
  );

  it('finds no placeholders left in the site details, so a production build is allowed', () => {
    const missing = placeholderFields();
    for (const [key, value] of [
      ['operator.name', site.operator.name],
      ['operator.location', site.operator.location],
      ['contactEmail', site.contactEmail],
      ['policiesUpdated', site.policiesUpdated],
    ] as const) {
      // null means "not published yet", which is allowed; only a filled-in placeholder blocks a build.
      expect(missing.includes(key), key).toBe(value !== null && isPlaceholderValue(value));
    }
    expect(missing).toEqual([]);
    expect(missing.includes('name')).toBe(site.nameIsWorkingTitle);
  });
});
