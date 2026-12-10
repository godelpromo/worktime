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

  it('lists every field the owner still has to supply, including the working-title name', () => {
    // This repository ships with placeholders only; the list shrinks as the owner fills them in.
    const missing = placeholderFields();
    for (const [key, value] of [
      ['operator.name', site.operator.name],
      ['operator.location', site.operator.location],
      ['contactEmail', site.contactEmail],
      ['policiesUpdated', site.policiesUpdated],
    ] as const) {
      expect(missing.includes(key), key).toBe(isPlaceholderValue(value));
    }
    expect(missing.includes('name')).toBe(site.nameIsWorkingTitle);
  });
});
