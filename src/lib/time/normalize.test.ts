import { describe, expect, it } from 'vitest';
import { isDecimalExact } from './format';
import { convertTimeField, normalizeTimeText } from './normalize';

describe('normalizeTimeText', () => {
  it('rewrites compact digits as h:mm in 12-hour mode and lifts a typed suffix out', () => {
    expect(normalizeTimeText('930', '12h')).toEqual({ text: '9:30', meridiem: null });
    expect(normalizeTimeText('9', '12h')).toEqual({ text: '9:00', meridiem: null });
    expect(normalizeTimeText('5:30pm', '12h')).toEqual({ text: '5:30', meridiem: 'PM' });
    expect(normalizeTimeText(' 12 a.m. ', '12h')).toEqual({ text: '12:00', meridiem: 'AM' });
  });

  it('zero-pads the hour in 24-hour mode', () => {
    expect(normalizeTimeText('9:05', '24h')).toEqual({ text: '09:05', meridiem: null });
    expect(normalizeTimeText('1730', '24h')).toEqual({ text: '17:30', meridiem: null });
    expect(normalizeTimeText('0', '24h')).toEqual({ text: '00:00', meridiem: null });
  });

  it('leaves text it cannot read untouched so the user can correct it', () => {
    expect(normalizeTimeText('25:00', '24h')).toEqual({ text: '25:00', meridiem: null });
    expect(normalizeTimeText('13:00', '12h')).toEqual({ text: '13:00', meridiem: null });
    expect(normalizeTimeText('9:75', '12h')).toEqual({ text: '9:75', meridiem: null });
    expect(normalizeTimeText('soon', '12h')).toEqual({ text: 'soon', meridiem: null });
    expect(normalizeTimeText('9:00 PM', '24h')).toEqual({ text: '9:00 PM', meridiem: null });
    expect(normalizeTimeText('', '12h')).toEqual({ text: '', meridiem: null });
  });
});

describe('isDecimalExact', () => {
  it('reports whether the displayed decimal equals the minutes exactly', () => {
    expect(isDecimalExact(480, 2)).toBe(true);
    expect(isDecimalExact(45, 2)).toBe(true);
    expect(isDecimalExact(3, 2)).toBe(true);
    expect(isDecimalExact(20, 2)).toBe(false);
    expect(isDecimalExact(20, 4)).toBe(false);
    expect(isDecimalExact(1, 4)).toBe(false);
    expect(isDecimalExact(-45, 2)).toBe(true);
  });
});

describe('convertTimeField', () => {
  it('converts a readable 12-hour entry to 24-hour text', () => {
    expect(convertTimeField({ text: '5:30', meridiem: 'PM' }, '12h', '24h')).toEqual({ text: '17:30', meridiem: null });
    expect(convertTimeField({ text: '12', meridiem: 'AM' }, '12h', '24h')).toEqual({ text: '00:00', meridiem: null });
  });

  it('converts a readable 24-hour entry to 12-hour text and selector', () => {
    expect(convertTimeField({ text: '17:30', meridiem: null }, '24h', '12h')).toEqual({ text: '5:30', meridiem: 'PM' });
    expect(convertTimeField({ text: '0005', meridiem: null }, '24h', '12h')).toEqual({ text: '12:05', meridiem: 'AM' });
  });

  it('keeps entries it cannot read, and blanks, exactly as typed', () => {
    expect(convertTimeField({ text: '5:30', meridiem: null }, '12h', '24h')).toEqual({ text: '5:30', meridiem: null });
    expect(convertTimeField({ text: '25:00', meridiem: null }, '24h', '12h')).toEqual({ text: '25:00', meridiem: null });
    expect(convertTimeField({ text: '', meridiem: 'PM' }, '12h', '24h')).toEqual({ text: '', meridiem: null });
    expect(convertTimeField({ text: '9:00', meridiem: 'AM' }, '12h', '12h')).toEqual({ text: '9:00', meridiem: 'AM' });
  });
});
