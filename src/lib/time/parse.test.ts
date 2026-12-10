import { describe, expect, it } from 'vitest';
import { formatDuration } from './format';
import {
  parseBreakMinutes,
  parseClockTime,
  parseDecimalHours,
  parseDurationParts,
  parseDurationText,
} from './parse';

function okValue<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(`expected ok, got ${JSON.stringify(result.error)}`);
  return result.value;
}

function errCode(result: { ok: true; value: unknown } | { ok: false; error: { code: string } }): string {
  if (result.ok) throw new Error(`expected error, got ${JSON.stringify(result.value)}`);
  return result.error.code;
}

describe('parseClockTime in 12-hour mode', () => {
  it('parses 12:00 AM as 00:00 and 12:00 PM as 12:00 (plan case)', () => {
    expect(okValue(parseClockTime('12:00 AM', { mode: '12h' }))).toBe(0);
    expect(okValue(parseClockTime('12:00 PM', { mode: '12h' }))).toBe(720);
  });

  it('parses ordinary times with a typed AM/PM suffix', () => {
    expect(okValue(parseClockTime('9:00 AM', { mode: '12h' }))).toBe(540);
    expect(okValue(parseClockTime('5:30pm', { mode: '12h' }))).toBe(1050);
    expect(okValue(parseClockTime('11:59 p.m.', { mode: '12h' }))).toBe(1439);
    expect(okValue(parseClockTime('12:01 am', { mode: '12h' }))).toBe(1);
    expect(okValue(parseClockTime('9p', { mode: '12h' }))).toBe(1260);
  });

  it('takes AM/PM from the separate selector when the text has none', () => {
    expect(okValue(parseClockTime('9:15', { mode: '12h', meridiem: 'AM' }))).toBe(555);
    expect(okValue(parseClockTime('9:15', { mode: '12h', meridiem: 'PM' }))).toBe(1275);
  });

  it('requires AM or PM instead of guessing', () => {
    expect(errCode(parseClockTime('9:00', { mode: '12h' }))).toBe('MERIDIEM_REQUIRED');
    expect(errCode(parseClockTime('9:00', { mode: '12h', meridiem: null }))).toBe('MERIDIEM_REQUIRED');
  });

  it('rejects a typed suffix that contradicts the selector', () => {
    expect(errCode(parseClockTime('9:00 PM', { mode: '12h', meridiem: 'AM' }))).toBe('MERIDIEM_CONFLICT');
  });

  it('accepts a typed suffix that agrees with the selector', () => {
    expect(okValue(parseClockTime('9:00 PM', { mode: '12h', meridiem: 'PM' }))).toBe(1260);
  });

  it('rejects hours outside 1-12', () => {
    expect(errCode(parseClockTime('0:30 AM', { mode: '12h' }))).toBe('TIME_HOUR_RANGE');
    expect(errCode(parseClockTime('13:00 PM', { mode: '12h' }))).toBe('TIME_HOUR_RANGE');
  });

  it('accepts compact digits: one or two digits are hours, three or four end in minutes', () => {
    expect(okValue(parseClockTime('9', { mode: '12h', meridiem: 'AM' }))).toBe(540);
    expect(okValue(parseClockTime('930', { mode: '12h', meridiem: 'AM' }))).toBe(570);
    expect(okValue(parseClockTime('1145', { mode: '12h', meridiem: 'PM' }))).toBe(1425);
  });

  it('accepts pasted values that use non-breaking or narrow spaces before AM/PM', () => {
    expect(okValue(parseClockTime('9:00 AM', { mode: '12h' }))).toBe(540);
    expect(okValue(parseClockTime('  9:00 PM  ', { mode: '12h' }))).toBe(1260);
  });
});

describe('parseClockTime in 24-hour mode', () => {
  it('accepts 00:00 through 23:59', () => {
    expect(okValue(parseClockTime('00:00', { mode: '24h' }))).toBe(0);
    expect(okValue(parseClockTime('09:00', { mode: '24h' }))).toBe(540);
    expect(okValue(parseClockTime('9:05', { mode: '24h' }))).toBe(545);
    expect(okValue(parseClockTime('23:59', { mode: '24h' }))).toBe(1439);
    expect(okValue(parseClockTime('1730', { mode: '24h' }))).toBe(1050);
  });

  it('rejects 24:00 and 27:15 as clock times', () => {
    expect(errCode(parseClockTime('24:00', { mode: '24h' }))).toBe('TIME_HOUR_RANGE');
    expect(errCode(parseClockTime('27:15', { mode: '24h' }))).toBe('TIME_HOUR_RANGE');
  });

  it('rejects invalid minutes', () => {
    expect(errCode(parseClockTime('12:60', { mode: '24h' }))).toBe('TIME_MINUTE_RANGE');
    expect(errCode(parseClockTime('0975', { mode: '24h' }))).toBe('TIME_MINUTE_RANGE');
  });

  it('rejects AM/PM in 24-hour mode', () => {
    expect(errCode(parseClockTime('9:00 PM', { mode: '24h' }))).toBe('MERIDIEM_NOT_ALLOWED');
  });

  it('ignores the 12-hour selector value', () => {
    expect(okValue(parseClockTime('21:00', { mode: '24h', meridiem: 'AM' }))).toBe(1260);
  });
});

describe('parseClockTime rejects invalid and pasted junk', () => {
  it.each([
    ['', 'EMPTY'],
    ['   ', 'EMPTY'],
    ['abc', 'TIME_FORMAT'],
    ['9:5', 'TIME_FORMAT'],
    ['9:005', 'TIME_FORMAT'],
    ['9.30', 'TIME_FORMAT'],
    ['-9:00', 'TIME_FORMAT'],
    ['9:00:00', 'TIME_FORMAT'],
    ['12345', 'TIME_FORMAT'],
    ['=9:00', 'TIME_FORMAT'],
    ['９:００', 'TIME_FORMAT'],
    ['1e3', 'TIME_FORMAT'],
    ['9:00 to 5:00', 'TIME_FORMAT'],
  ])('%j -> %s', (text, code) => {
    expect(errCode(parseClockTime(text, { mode: '24h' }))).toBe(code);
  });
});

describe('parseDurationText', () => {
  it('accepts durations longer than a day, unlike clock times', () => {
    expect(okValue(parseDurationText('27:15'))).toBe(1635);
  });

  it('parses h:mm', () => {
    expect(okValue(parseDurationText('0:45'))).toBe(45);
    expect(okValue(parseDurationText('8:00'))).toBe(480);
    expect(okValue(parseDurationText('100:00'))).toBe(6000);
  });

  it('rejects minutes of 60 or more in h:mm form', () => {
    expect(errCode(parseDurationText('1:60'))).toBe('DURATION_MINUTE_RANGE');
  });

  it.each(['', '45', '1:5', '-1:00', '1:00:00', 'abc', '1.5', ':30'])('rejects %j', (text) => {
    expect(parseDurationText(text).ok).toBe(false);
  });

  it('rejects durations above the documented maximum', () => {
    expect(okValue(parseDurationText('9999:59'))).toBe(599_999);
    expect(errCode(parseDurationText('10000:00'))).toBe('DURATION_TOO_LARGE');
  });
});

describe('parseDurationParts', () => {
  it('combines hours and minutes fields', () => {
    expect(okValue(parseDurationParts('7', '45'))).toBe(465);
    expect(okValue(parseDurationParts('27', '15'))).toBe(1635);
  });

  it('treats one blank field as zero', () => {
    expect(okValue(parseDurationParts('8', ''))).toBe(480);
    expect(okValue(parseDurationParts('', '90'))).toBe(90);
    expect(okValue(parseDurationParts('0', '0'))).toBe(0);
  });

  it('reports both fields blank as empty', () => {
    expect(errCode(parseDurationParts('', '  '))).toBe('EMPTY');
  });

  it.each([
    ['1.5', '0'],
    ['-1', '0'],
    ['1', '-5'],
    ['1', '2.5'],
    ['abc', '0'],
    ['1e2', '0'],
    ['1', '=5'],
  ])('rejects hours %j minutes %j', (h, m) => {
    expect(errCode(parseDurationParts(h, m))).toBe('DURATION_FORMAT');
  });

  it('rejects totals above the documented maximum', () => {
    expect(errCode(parseDurationParts('10000', '0'))).toBe('DURATION_TOO_LARGE');
    expect(errCode(parseDurationParts('9999', '60'))).toBe('DURATION_TOO_LARGE');
    expect(errCode(parseDurationParts('99999999999999999999', '0'))).toBe('DURATION_TOO_LARGE');
  });
});

describe('parseBreakMinutes', () => {
  it('reads a whole number as minutes', () => {
    expect(okValue(parseBreakMinutes('30'))).toBe(30);
    expect(okValue(parseBreakMinutes('0'))).toBe(0);
    expect(okValue(parseBreakMinutes(' 90 '))).toBe(90);
  });

  it('reads h:mm when a colon is present', () => {
    expect(okValue(parseBreakMinutes('0:45'))).toBe(45);
    expect(okValue(parseBreakMinutes('1:15'))).toBe(75);
  });

  it.each(['-5', '30.5', '30m', 'half', '1:75', '=30', '1e2'])('rejects %j', (text) => {
    expect(parseBreakMinutes(text).ok).toBe(false);
  });

  it('reports blank as empty so callers decide what blank means', () => {
    expect(errCode(parseBreakMinutes(''))).toBe('EMPTY');
  });

  it('rejects a single break longer than 24 hours', () => {
    expect(okValue(parseBreakMinutes('1440'))).toBe(1440);
    expect(errCode(parseBreakMinutes('1441'))).toBe('DURATION_TOO_LARGE');
  });
});

describe('parseDecimalHours', () => {
  it('converts 1.25 hours to 75 minutes with no rounding (plan case)', () => {
    const value = okValue(parseDecimalHours('1.25'));
    expect(value.minutes).toBe(75);
    expect(value.rounded).toBe(false);
    expect(value.exactMinutes).toBe('75');
  });

  it('rounds 0.3333 hours to 20 minutes and discloses it (plan case)', () => {
    const value = okValue(parseDecimalHours('0.3333'));
    expect(value.minutes).toBe(20);
    expect(value.rounded).toBe(true);
    expect(value.exactMinutes).toBe('19.998');
  });

  it('accepts whole numbers, leading-dot and up to four decimal places', () => {
    expect(okValue(parseDecimalHours('8')).minutes).toBe(480);
    expect(okValue(parseDecimalHours('.5')).minutes).toBe(30);
    expect(okValue(parseDecimalHours('7.75')).minutes).toBe(465);
    expect(okValue(parseDecimalHours('0.0001')).minutes).toBe(0);
    expect(okValue(parseDecimalHours('0.1')).minutes).toBe(6);
    expect(okValue(parseDecimalHours('007.50')).minutes).toBe(450);
  });

  it('resolves exact half-minute ties upward', () => {
    // 0.025 h = 1.5 min exactly; 0.0083 h = 0.498 min.
    const tie = okValue(parseDecimalHours('0.025'));
    expect(tie.minutes).toBe(2);
    expect(tie.rounded).toBe(true);
    expect(tie.exactMinutes).toBe('1.5');
    expect(okValue(parseDecimalHours('0.0083')).minutes).toBe(0);
    expect(okValue(parseDecimalHours('0.0084')).minutes).toBe(1);
  });

  it('is exact where floating point is not (0.1 + 0.2 style inputs)', () => {
    // 1.15 * 60 is 68.99999999999999 in binary floating point.
    const value = okValue(parseDecimalHours('1.15'));
    expect(value.minutes).toBe(69);
    expect(value.rounded).toBe(false);
  });

  it('rejects more than four decimal places', () => {
    expect(errCode(parseDecimalHours('0.33333'))).toBe('DECIMAL_TOO_PRECISE');
    expect(errCode(parseDecimalHours('1.00001'))).toBe('DECIMAL_TOO_PRECISE');
  });

  it('accepts extra trailing zeros, which spreadsheets add and which change nothing', () => {
    expect(okValue(parseDecimalHours('1.50000'))).toMatchObject({ minutes: 90, rounded: false, normalized: '1.5000' });
    expect(okValue(parseDecimalHours('7.500000')).minutes).toBe(450);
    expect(okValue(parseDecimalHours('0.333300'))).toMatchObject({ minutes: 20, rounded: true, normalized: '0.3333' });
    expect(okValue(parseDecimalHours('2.000000'))).toMatchObject({ minutes: 120, normalized: '2.0000' });
  });

  it('reads 1.25 as 1:15 exactly and 0.3333 as about 0:20', () => {
    const exact = okValue(parseDecimalHours('1.25'));
    expect(formatDuration(exact.minutes)).toBe('1:15');
    expect(exact.rounded).toBe(false);
    const rounded = okValue(parseDecimalHours('0.3333'));
    expect(formatDuration(rounded.minutes)).toBe('0:20');
    expect(rounded.rounded).toBe(true);
    expect(rounded.exactMinutes).toBe('19.998');
  });

  it('rejects comma decimals with a specific code rather than guessing the locale', () => {
    expect(errCode(parseDecimalHours('1,5'))).toBe('DECIMAL_COMMA');
    expect(errCode(parseDecimalHours('1,234.5'))).toBe('DECIMAL_COMMA');
  });

  it.each(['', 'abc', '-1.5', '+1.5', '1.', '.', '1e3', '0x10', '1.2.3', '1 5', 'Infinity', 'NaN', '=1.5'])(
    'rejects %j',
    (text) => {
      expect(parseDecimalHours(text).ok).toBe(false);
    },
  );

  it('rejects values above the documented maximum', () => {
    expect(okValue(parseDecimalHours('9999')).minutes).toBe(599_940);
    expect(errCode(parseDecimalHours('9999.0001'))).toBe('DECIMAL_TOO_LARGE');
    expect(errCode(parseDecimalHours('123456789012345678901234567890'))).toBe('DECIMAL_TOO_LARGE');
  });
});

describe('error messages name the real problem', () => {
  it('in 24-hour entry, blames AM/PM only when the rest is a time', () => {
    expect(errCode(parseClockTime('5pm', { mode: '24h' }))).toBe('MERIDIEM_NOT_ALLOWED');
    expect(errCode(parseClockTime('17:30 PM', { mode: '24h' }))).toBe('MERIDIEM_NOT_ALLOWED');
    for (const junk of ['pasta', 'asap', 'ap', 'a', 'pm']) {
      expect(errCode(parseClockTime(junk, { mode: '24h' })), junk).toBe('TIME_FORMAT');
    }
  });

  it('a break typed as h:mm above the limit gets the break message, not the duration one', () => {
    const result = parseBreakMinutes('10000:00');
    expect(errCode(result)).toBe('DURATION_TOO_LARGE');
    if (!result.ok) expect(result.error.message).toBe('A single break cannot be longer than 24 hours.');
  });
});
