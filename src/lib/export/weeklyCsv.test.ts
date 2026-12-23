import { describe, expect, it } from 'vitest';
import type { TimecardRowInput } from '../time/timecard';
import { calculateWeek } from '../time/weekly';
import { WEEKLY_CSV_HEADER, weeklyToCsv } from './csv';

function shift(start: string, end: string, breakText = ''): TimecardRowInput {
  return { start: { text: start, meridiem: null }, end: { text: end, meridiem: null }, endNextDay: false, breakText };
}

function week(monday: TimecardRowInput[]) {
  const days = Array.from({ length: 7 }, (_, index) => (index === 0 ? monday : [shift('', '')]));
  const result = calculateWeek({ weekStart: '2026-12-21', mode: '24h', days });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const options = { mode: '24h', decimalPlaces: 2, name: '=Sam' } as const;

describe('weeklyToCsv', () => {
  it('writes a row per shift, a row per empty day and a week total that equals the column sum', () => {
    const lines = weeklyToCsv(week([shift('10:30', '14:45'), shift('17:00', '22:20', '20')]), options).trimEnd().split('\r\n');
    const cells = lines.map((line) => line.slice(1, -1).split('","'));
    expect(cells[0]).toEqual([...WEEKLY_CSV_HEADER]);
    expect(cells[1]).toEqual(['2026-12-21', 'Mon', '1', '10:30', '14:45', '0', '0', '255', '4:15', '4.25', "'=Sam"]);
    expect(cells[2]!.slice(0, 8)).toEqual(['2026-12-21', 'Mon', '2', '17:00', '22:20', '0', '20', '300']);
    expect(cells).toHaveLength(1 + 2 + 6 + 1);
    const sum = cells.slice(1, -1).reduce((total, row) => total + Number(row[7]), 0);
    expect(cells.at(-1)!.slice(0, 1).concat(cells.at(-1)![7]!)).toEqual(['Week total', String(sum)]);
    for (const row of cells) expect(row).toHaveLength(WEEKLY_CSV_HEADER.length);
  });

  it('keeps the on-screen shift number when an earlier shift is blank', () => {
    const csv = weeklyToCsv(week([shift('08:00', '09:00'), shift('', ''), shift('10:00', '11:00')]), options);
    expect(csv).toContain('"Mon","3","10:00","11:00"');
  });

  it('refuses a week with an error', () => {
    expect(() => weeklyToCsv(week([shift('10:30', '')]), options)).toThrow();
  });
});
