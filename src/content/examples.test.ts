/**
 * The worked examples on the tool pages are written by hand. These tests recompute each one
 * with the calculation engine and check that the published figures are in the page content,
 * so an example can never disagree with what the calculator shows.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  calculateClockOut,
  calculateShift,
  calculateWeek,
  formatClock,
  formatDecimalHours,
  formatDuration,
  parseDecimalHours,
  splitAtMidnight,
  sumDurations,
} from '../lib/time';

function content(slug: string): string {
  return readFileSync(new URL(`./tools/${slug}.md`, import.meta.url), 'utf8');
}

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: { message: string } }): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

const at = (hour: number, minute: number) => hour * 60 + minute;

describe('worked examples match the engine', () => {
  it('work hours: 9:00 AM to 5:30 PM with a 30 minute break', () => {
    const page = content('work-hours-calculator');
    const shift = unwrap(calculateShift({ startMinutes: at(9, 0), endMinutes: at(17, 30), endDayOffset: 0, breakMinutes: [30] }));
    expect(page).toContain(`is ${formatDuration(shift.grossMinutes)}, or ${shift.grossMinutes} minutes`);
    expect(page).toContain(`${shift.grossMinutes} − 30 = ${shift.netMinutes} minutes, which is ${formatDuration(shift.netMinutes)}.`);
    expect(page).toContain(`${shift.netMinutes} ÷ 60 = ${formatDecimalHours(shift.netMinutes, 2)}.`);
  });

  it('work hours: 7:45 AM to 4:20 PM with 15 and 45 minute breaks', () => {
    const page = content('work-hours-calculator');
    const shift = unwrap(calculateShift({ startMinutes: at(7, 45), endMinutes: at(16, 20), endDayOffset: 0, breakMinutes: [15, 45] }));
    expect(page).toContain(`Gross: ${formatDuration(shift.grossMinutes)}, or ${shift.grossMinutes} minutes.`);
    expect(page).toContain(`15 + 45 = ${shift.breakMinutes} minutes.`);
    expect(page).toContain(`${shift.grossMinutes} − ${shift.breakMinutes} = ${shift.netMinutes} minutes, which is ${formatDuration(shift.netMinutes)}.`);
    expect(page).toContain(
      `${shift.netMinutes} ÷ 60 ≈ ${formatDecimalHours(shift.netMinutes, 2)} (${formatDecimalHours(shift.netMinutes, 4)} to four places).`,
    );
  });

  it('overnight: 10:00 PM to 6:30 AM with a 30 minute break', () => {
    const page = content('overnight-shift-calculator');
    const input = { startMinutes: at(22, 0), endMinutes: at(6, 30), endDayOffset: 1 as const, breakMinutes: [30] };
    const shift = unwrap(calculateShift(input));
    const split = splitAtMidnight(input);
    const [before, after] = Object.values(split) as [number, number];
    expect(page).toContain(`midnight is ${formatDuration(before)}.`);
    expect(page).toContain(`6:30 AM is ${formatDuration(after)}.`);
    expect(page).toContain(
      `Gross: ${formatDuration(before)} + ${formatDuration(after)} = ${formatDuration(shift.grossMinutes)}, or ${shift.grossMinutes} minutes.`,
    );
    expect(page).toContain(
      `Net: ${shift.grossMinutes} − 30 = ${shift.netMinutes} minutes, which is ${formatDuration(shift.netMinutes)}, or ${formatDecimalHours(shift.netMinutes, 2)} decimal hours.`,
    );
  });

  it('overnight: 11:15 PM to 7:45 AM with a 45 minute break', () => {
    const page = content('overnight-shift-calculator');
    const input = { startMinutes: at(23, 15), endMinutes: at(7, 45), endDayOffset: 1 as const, breakMinutes: [45] };
    const shift = unwrap(calculateShift(input));
    const [before, after] = Object.values(splitAtMidnight(input)) as [number, number];
    expect(page).toContain(`Before midnight: ${formatDuration(before)}. After midnight: ${formatDuration(after)}.`);
    expect(page).toContain(
      `Net: ${shift.grossMinutes} − 45 = ${shift.netMinutes} minutes, which is ${formatDuration(shift.netMinutes)}, or ${formatDecimalHours(shift.netMinutes, 2)} decimal hours.`,
    );
  });

  it('clock-out: the three examples', () => {
    const page = content('clock-out-calculator');
    const day = unwrap(calculateClockOut({ startMinutes: at(8, 15), targetWorkMinutes: 480, breakMinutes: [45] }));
    expect(page).toContain(`480 + 45 = ${day.elapsedMinutes} minutes, which is ${formatDuration(day.elapsedMinutes)}.`);
    expect(page).toContain(`8:15 AM + ${formatDuration(day.elapsedMinutes)} = ${formatClock(day.endMinutesOfDay, '12h')} on the same day.`);
    expect(day.endDayOffset).toBe(0);

    const night = unwrap(calculateClockOut({ startMinutes: at(22, 0), targetWorkMinutes: 480, breakMinutes: [30] }));
    expect(page).toContain(`480 + 30 = ${night.elapsedMinutes} minutes, which is ${formatDuration(night.elapsedMinutes)}.`);
    expect(page).toContain(`10:00 PM + ${formatDuration(night.elapsedMinutes)} = ${formatClock(night.endMinutesOfDay, '12h')} the next day.`);
    expect(night.endDayOffset).toBe(1);

    const target = unwrap(parseDecimalHours('7.6'));
    expect(page).toContain(`7.6 hours is ${formatDuration(target.minutes)}.`);
    const decimal = unwrap(calculateClockOut({ startMinutes: at(7, 30), targetWorkMinutes: target.minutes, breakMinutes: [30, 15] }));
    expect(page).toContain(`${target.minutes} + 45 = ${decimal.elapsedMinutes} minutes, which is ${formatDuration(decimal.elapsedMinutes)}.`);
    expect(page).toContain(`7:30 AM + ${formatDuration(decimal.elapsedMinutes)} = ${formatClock(decimal.endMinutesOfDay, '12h')} on the same day.`);
  });

  it('decimal converter examples', () => {
    const page = content('decimal-hours-converter');
    expect(page).toContain(`90 ÷ 60 = ${formatDecimalHours(90, 2)} hours.`);
    expect(page).toContain(`465 ÷ 60 = ${formatDecimalHours(465, 2)} hours exactly.`);
    expect(page).toContain(`shown as ${formatDecimalHours(440, 2)} (two places) or ${formatDecimalHours(440, 4)} (four places).`);
    const exact = unwrap(parseDecimalHours('1.25'));
    expect(exact.rounded).toBe(false);
    expect(page).toContain(`${exact.minutes} minutes, which is ${formatDuration(exact.minutes)} exactly.`);
    const rounded = unwrap(parseDecimalHours('0.3333'));
    expect(rounded.rounded).toBe(true);
    expect(page).toContain(`shown as about ${formatDuration(rounded.minutes)}.`);
  });

  it('duration calculator examples', () => {
    const page = content('time-duration-calculator');
    const mixed = unwrap(
      sumDurations([
        { minutes: at(7, 45), sign: '+' },
        { minutes: at(8, 30), sign: '+' },
        { minutes: 15, sign: '-' },
      ]),
    );
    expect(page).toContain(
      `975 − 15 = ${mixed.totalMinutes} minutes, which is ${formatDuration(mixed.totalMinutes)}, or ${formatDecimalHours(mixed.totalMinutes, 2)} decimal hours.`,
    );
    const week = unwrap(
      sumDurations([at(8, 10), at(7, 55), at(8, 0), at(8, 20), at(7, 45)].map((minutes) => ({ minutes, sign: '+' as const }))),
    );
    expect(page).toContain(`Total: ${week.totalMinutes.toLocaleString('en-US')} minutes, which is ${formatDuration(week.totalMinutes)}.`);
    expect(page).toContain(`÷ 60 ≈ ${formatDecimalHours(week.totalMinutes, 2)}.`);
    const negative = unwrap(
      sumDurations([
        { minutes: 15, sign: '+' },
        { minutes: 30, sign: '-' },
      ]),
    );
    expect(page).toContain(
      `15 − 30 = −15 minutes, which is ${formatDuration(negative.totalMinutes)}, or ${formatDecimalHours(negative.totalMinutes, 2)} decimal hours.`,
    );
  });

  it('biweekly timecard example', () => {
    const page = content('biweekly-timecard-calculator');
    const day = unwrap(calculateShift({ startMinutes: at(9, 0), endMinutes: at(17, 0), endDayOffset: 0, breakMinutes: [30] }));
    expect(page).toContain(`${formatDuration(day.grossMinutes)} gross − 0:30 = ${formatDuration(day.netMinutes)}, or ${day.netMinutes} minutes.`);
    const week = day.netMinutes * 5;
    expect(page).toContain(`5 × ${day.netMinutes} = ${week.toLocaleString('en-US')} minutes, which is ${formatDuration(week)}.`);
    expect(page).toContain(
      `Period total: ${(week * 2).toLocaleString('en-US')} minutes, which is ${formatDuration(week * 2)}, or ${formatDecimalHours(week * 2, 2)} decimal hours.`,
    );
  });

  it('answer-first questions', () => {
    const shift = unwrap(calculateShift({ startMinutes: at(9, 0), endMinutes: at(17, 30), endDayOffset: 0, breakMinutes: [30] }));
    expect(content('work-hours-calculator')).toContain(
      `that is ${formatDuration(shift.grossMinutes)} minus 0:30, which is ${formatDuration(shift.netMinutes)}, or ${formatDecimalHours(shift.netMinutes, 2)} decimal hours.`,
    );

    const decimal = content('decimal-hours-converter');
    expect(decimal).toContain(`45 ÷ 60 = ${formatDecimalHours(45, 2)} hours, so 7 hours 45 minutes is ${formatDecimalHours(465, 2)} hours.`);
    expect(decimal).toContain(`15 minutes is ${formatDecimalHours(15, 2)} hours.`);
    expect(decimal).toContain(`30 minutes, which is ${formatDecimalHours(30, 2)}, and 45 minutes, which is ${formatDecimalHours(45, 2)}.`);

    const night = unwrap(calculateShift({ startMinutes: at(22, 0), endMinutes: at(6, 30), endDayOffset: 1, breakMinutes: [] }));
    expect(content('overnight-shift-calculator')).toContain(`10:00 PM to 6:30 AM is 30:30 − 22:00 = ${formatDuration(night.grossMinutes)}.`);

    const day = unwrap(calculateClockOut({ startMinutes: at(8, 0), targetWorkMinutes: 480, breakMinutes: [30] }));
    expect(content('clock-out-calculator')).toContain(`you clock out at ${formatClock(day.endMinutesOfDay, '12h')}.`);

    const total = unwrap(sumDurations([at(3, 45), at(2, 30)].map((minutes) => ({ minutes, sign: '+' as const }))));
    expect(content('time-duration-calculator')).toContain(`3:45 + 2:30 is 5 hours 75 minutes, which is ${formatDuration(total.totalMinutes)}.`);
  });
});

describe('weekly timesheet, guides and printable sheets', () => {
  const file = (path: string) => readFileSync(new URL(`./${path}.md`, import.meta.url), 'utf8');
  const field = (text: string) => ({ text: text.replace(/ [AP]M$/, ''), meridiem: (/PM$/.test(text) ? 'PM' : 'AM') as 'AM' | 'PM' });
  /** Table rows as cells, without the header and rule lines. */
  const tableRows = (markdown: string, first: RegExp) =>
    markdown
      .split('\n')
      .filter((line) => first.test(line))
      .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));

  it('weekly: the restaurant week', () => {
    const page = content('weekly-timesheet-calculator');
    const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const rows = tableRows(page, /^\| (Tuesday|Wednesday|Friday) \|/);
    expect(rows).toHaveLength(5);
    const days = names.map((name) =>
      rows
        .filter((row) => row[0] === name)
        .map((row) => {
          const [start, end] = row[1]!.replace(' next day', '').split(' to ') as [string, string];
          return { start: field(start), end: field(end), endNextDay: row[1]!.includes('next day'), breakText: row[2]!.replace(/none| min/, '') };
        }),
    );
    const week = unwrap(calculateWeek({ weekStart: '2026-12-21', mode: '12h', days }));
    const shifts = week.days.flatMap((day) => day.shifts);
    expect(shifts.map((shift) => (shift.status === 'ok' ? formatDuration(shift.netMinutes) : 'error'))).toEqual(rows.map((row) => row[3]));
    for (const day of [1, 4]) {
      const minutes = week.days[day]!.netMinutes!;
      expect(page).toContain(`= ${minutes} minutes, which is ${formatDuration(minutes)}.`);
    }
    expect(page).toContain(
      `= ${week.totalMinutes!.toLocaleString('en-US')} minutes, which is ${formatDuration(week.totalMinutes!)}, or ${formatDecimalHours(week.totalMinutes!)} decimal hours.`,
    );
  });

  it('rounding: the week table and its totals', () => {
    const page = file('guides/timesheet-rounding');
    const minutes = (text: string) => {
      const [, hour, minute] = /^(\d+):(\d+)/.exec(text)!;
      return (Number(hour) % 12) * 60 + Number(minute);
    };
    const nearest = (value: number) => Math.round(value / 15) * 15;
    const span = (text: string, adjust: (value: number) => number) => {
      const [start, end] = text.split(' to ') as [string, string];
      return adjust(minutes(end) + 720) - adjust(minutes(start)) - 30;
    };
    const rows = tableRows(page, /^\| (Mon|Tue|Wed|Thu|Fri) \|/);
    expect(rows).toHaveLength(5);
    let exact = 0;
    let rounded = 0;
    for (const [day, punches, exactText, roundedCell] of rows as [string, string, string, string][]) {
      const [, roundedText, roundedPunches] = /^(\S+) \((.+)\)$/.exec(roundedCell) as unknown as [string, string, string];
      expect(formatDuration(span(punches, (value) => value)), day).toBe(exactText);
      expect(formatDuration(span(punches, nearest)), day).toBe(roundedText);
      expect(formatDuration(span(roundedPunches, (value) => value)), day).toBe(roundedText);
      exact += span(punches, (value) => value);
      rounded += span(punches, nearest);
    }
    expect(page).toContain(`| **Week** | | **${formatDuration(exact)}** | **${formatDuration(rounded)}** |`);
    expect(page).toContain(`gains ${rounded - exact} minutes`);
    // Someone on the clock 8:53 to 5:07 loses 14 minutes a day.
    expect(span('8:53 to 5:07', (value) => value) - span('8:53 to 5:07', nearest)).toBe(14);
    expect(nearest(8 * 60 + 14)).toBe(8 * 60 + 15);
  });

  it('pay periods: weekday counts for each half of every month in 2027', () => {
    const page = file('guides/biweekly-vs-semi-monthly');
    const rows = tableRows(page, /^\| (January|February|March|April|May|June|July|August|September|October|November|December) \|/);
    expect(rows).toHaveLength(12);
    let year = 0;
    rows.forEach((row, month) => {
      const last = new Date(Date.UTC(2027, month + 1, 0)).getUTCDate();
      const halves = [0, 0];
      for (let day = 1; day <= last; day += 1) {
        const weekday = new Date(Date.UTC(2027, month, day)).getUTCDay();
        if (weekday > 0 && weekday < 6) halves[day <= 15 ? 0 : 1]! += 1;
      }
      expect(row.slice(1), row[0]).toEqual([`${halves[0]} days`, String(halves[0]! * 8), `${halves[1]} days`, String(halves[1]! * 8)]);
      year += halves[0]! + halves[1]!;
    });
    expect(page).toContain(`${year} weekdays, or ${(year * 8).toLocaleString('en-US')} hours`);
    expect(page).toContain(`yearly average is ${(year * 8) / 24}.`);
    expect(new Date(Date.UTC(2027, 3, 15)).getUTCDay()).toBe(4);
    expect(new Date(Date.UTC(2027, 0, 1 + 26 * 14)).toISOString().slice(0, 10)).toBe('2027-12-31');
    expect(new Date(Date.UTC(2027, 0, 1)).getUTCDay()).toBe(5);
  });

  it('breaks: the worked day', () => {
    const shift = unwrap(calculateShift({ startMinutes: at(8, 30), endMinutes: at(17, 15), endDayOffset: 0, breakMinutes: [45] }));
    expect(file('guides/paid-and-unpaid-breaks')).toContain(
      `${shift.grossMinutes} − 45 = ${shift.netMinutes} minutes, which is ${formatDuration(shift.netMinutes)}.`,
    );
  });

  it('printable sheets: the hand sum and the quick decimals', () => {
    const page = file('pages/printable-timesheets');
    const total = at(7, 45) + at(8, 20) + at(7, 50);
    expect(page).toContain(`Total: ${formatDuration(total)}, or ${formatDecimalHours(total)} decimal hours.`);
    const pairs = tableRows(page, /^\| \d+ \|/).flatMap((row) => [row.slice(0, 2), row.slice(2)]);
    expect(pairs).toHaveLength(12);
    for (const [minutes, decimal] of pairs) expect(formatDecimalHours(Number(minutes)), minutes).toBe(decimal);
  });

  it('every guide states when its sources were checked and links them over https', () => {
    for (const name of readdirSync(new URL('./guides/', import.meta.url))) {
      const text = file(`guides/${name.replace('.md', '')}`);
      expect(text, name).toMatch(/^checked: \d{4}-\d{2}-\d{2}$/m);
      const urls = [...text.matchAll(/^ {4}url: (.+)$/gm)].map((match) => match[1]!);
      expect(urls.length, name).toBeGreaterThan(0);
      for (const url of urls) expect(url, name).toMatch(/^https:\/\//);
    }
  });
});
