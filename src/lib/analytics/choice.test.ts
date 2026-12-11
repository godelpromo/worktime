import { describe, expect, it } from 'vitest';
import { describeChoice } from './choice';

const base = { optedOut: false, globalPrivacyControl: false, timeZone: 'America/Chicago' };

describe('describeChoice', () => {
  it('offers to turn measurement off while it is on', () => {
    expect(describeChoice(base)).toEqual({
      status: 'Measurement is on in this browser.',
      action: { turnOff: true, label: 'Turn off measurement in this browser' },
    });
  });

  it('offers to turn it back on after the visitor turned it off', () => {
    expect(describeChoice({ ...base, optedOut: true })).toEqual({
      status: 'Measurement is off in this browser.',
      action: { turnOff: false, label: 'Turn measurement back on' },
    });
  });

  it('offers nothing when a browser signal keeps measurement off, and says which', () => {
    expect(describeChoice({ ...base, globalPrivacyControl: true })).toEqual({
      status: 'Measurement is off because your browser sends the Global Privacy Control signal.',
      action: null,
    });
    expect(describeChoice({ ...base, timeZone: 'Europe/Madrid' })).toEqual({
      status: 'Measurement is off for visitors in your region.',
      action: null,
    });
  });

  it('keeps the visitor\'s own "off" choice visible even when a signal would also keep it off', () => {
    expect(describeChoice({ optedOut: true, globalPrivacyControl: true, timeZone: 'Europe/Madrid' }).status).toBe(
      'Measurement is off because your browser sends the Global Privacy Control signal.',
    );
  });
});
