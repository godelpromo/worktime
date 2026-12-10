import { describe, expect, it } from 'vitest';
import { TIMECARD_DAYS } from '../time/limits';
import { blankRowInput, calculateTimecard, type TimecardRowInput } from '../time/timecard';
import { csvField, neutralizeFormula, timecardToCsv } from './csv';

function row(start: string, end: string, breakText = '', endNextDay = false): TimecardRowInput {
  return { start: { text: start, meridiem: null }, end: { text: end, meridiem: null }, endNextDay, breakText };
}

function card(filled: TimecardRowInput[]) {
  const result = calculateTimecard({
    periodStart: '2026-12-14',
    mode: '24h',
    rows: Array.from({ length: TIMECARD_DAYS }, (_, i) => filled[i] ?? blankRowInput()),
  });
  if (!result.ok) throw new Error('expected ok');
  return result.value;
}

function parseCsv(csv: string): string[][] {
  // Minimal RFC 4180 reader for the tests.
  const out: string[][] = [];
  let field = '';
  let record: string[] = [];
  let quoted = false;
  for (let i = 0; i < csv.length; i += 1) {
    const ch = csv[i]!;
    if (quoted) {
      if (ch === '"' && csv[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      record.push(field);
      field = '';
    } else if (ch === '\r' && csv[i + 1] === '\n') {
      record.push(field);
      out.push(record);
      record = [];
      field = '';
      i += 1;
    } else field += ch;
  }
  if (field !== '' || record.length > 0) {
    record.push(field);
    out.push(record);
  }
  return out;
}

describe('csvField', () => {
  it('quotes every field and doubles embedded quotes', () => {
    expect(csvField('plain')).toBe('"plain"');
    expect(csvField('a "quoted" word')).toBe('"a ""quoted"" word"');
    expect(csvField('comma, separated')).toBe('"comma, separated"');
    expect(csvField('line\nbreak')).toBe('"line\nbreak"');
    expect(csvField(480)).toBe('"480"');
  });
});

describe('neutralizeFormula', () => {
  it.each([
    ['=SUM(A1:A9)', "'=SUM(A1:A9)"],
    ['+1+1', "'+1+1"],
    ['-2+3', "'-2+3"],
    ['@cmd', "'@cmd"],
    ['\tTabbed', "'\tTabbed"],
    ['\r=1', "'\r=1"],
    ['  =HYPERLINK("x")', '\'  =HYPERLINK("x")'],
  ])('prefixes %j', (input, expected) => {
    expect(neutralizeFormula(input)).toBe(expected);
  });

  it('leaves ordinary names alone', () => {
    expect(neutralizeFormula('Alex Morgan')).toBe('Alex Morgan');
    expect(neutralizeFormula("O'Brien-Smith")).toBe("O'Brien-Smith");
    expect(neutralizeFormula('')).toBe('');
  });
});

describe('timecardToCsv', () => {
  it('exports the header, 14 dated rows and three summary rows with CRLF line endings', () => {
    const csv = timecardToCsv(card([row('09:00', '17:30', '30')]), { mode: '24h', decimalPlaces: 2, name: '' });
    expect(csv.endsWith('\r\n')).toBe(true);
    const records = parseCsv(csv);
    expect(records).toHaveLength(1 + 14 + 3);
    expect(records[0]).toEqual([
      'date', 'weekday', 'start', 'end', 'end_day_offset', 'unpaid_break_minutes', 'net_minutes', 'net_h_mm', 'decimal_hours', 'name',
    ]);
    expect(records[1]).toEqual(['2026-12-14', 'Mon', '09:00', '17:30', '0', '30', '480', '8:00', '8.00', '']);
    expect(records[2]).toEqual(['2026-12-15', 'Tue', '', '', '', '', '0', '0:00', '0.00', '']);
    expect(records[15]![0]).toBe('Week 1 subtotal');
    expect(records[16]![0]).toBe('Week 2 subtotal');
    expect(records[17]![0]).toBe('Period total');
  });

  it('keeps the unrounded total: two one-minute rows export 2 minutes and 0.03 hours', () => {
    const csv = timecardToCsv(card([row('09:00', '09:01'), row('09:00', '09:01')]), { mode: '24h', decimalPlaces: 2, name: '' });
    const records = parseCsv(csv);
    expect(records[1]![8]).toBe('0.02');
    expect(records[2]![8]).toBe('0.02');
    const total = records[17]!;
    expect(total[6]).toBe('2');
    expect(total[7]).toBe('0:02');
    expect(total[8]).toBe('0.03');
  });

  it('exports overnight rows with a day offset of 1 and 12-hour times when that mode is shown', () => {
    const csv = timecardToCsv(card([row('22:00', '06:30', '30', true)]), { mode: '12h', decimalPlaces: 4, name: '' });
    const records = parseCsv(csv);
    expect(records[1]).toEqual(['2026-12-14', 'Mon', '10:00 PM', '6:30 AM', '1', '30', '480', '8:00', '8.0000', '']);
  });

  it('neutralizes formula prefixes in the optional name and survives quotes and commas', () => {
    const csv = timecardToCsv(card([row('09:00', '17:00')]), { mode: '24h', decimalPlaces: 2, name: '=HYPERLINK("http://x","y"), Inc' });
    const records = parseCsv(csv);
    expect(records[1]![9]).toBe('\'=HYPERLINK("http://x","y"), Inc');
    expect(records[17]![9]).toBe('\'=HYPERLINK("http://x","y"), Inc');
    expect(csv).not.toMatch(/,"=/);
  });

  it('refuses to export an incomplete timecard', () => {
    expect(() => timecardToCsv(card([row('', '17:00')]), { mode: '24h', decimalPlaces: 2, name: '' })).toThrow();
  });
});
