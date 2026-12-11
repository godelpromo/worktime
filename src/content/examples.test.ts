/**
 * The worked examples on the tool pages are written by hand. These tests recompute each one
 * with the calculation engine and check that the published figures are in the page content,
 * so an example can never disagree with what the calculator shows.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  calculateClockOut,
  calculateShift,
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
