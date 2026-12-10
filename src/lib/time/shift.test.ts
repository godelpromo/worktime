import { describe, expect, it } from 'vitest';
import { calculateClockOut } from './clockOut';
import { sumDurations } from './durations';
import { formatClock, formatDecimalHours, formatDuration } from './format';
import { MAX_DURATION_ENTRIES } from './limits';
import { calculateShift, splitAtMidnight } from './shift';

const t = (h: number, m = 0) => h * 60 + m;

function ok<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(`expected ok, got ${JSON.stringify(result.error)}`);
  return result.value;
}

function code(result: { ok: true; value: unknown } | { ok: false; error: { code: string } }): string {
  if (result.ok) throw new Error(`expected error, got ${JSON.stringify(result.value)}`);
  return result.error.code;
}

describe('calculateShift: plan examples', () => {
  it('09:00-17:30 with a 30-minute unpaid break is 8:00 net, 8.00 decimal hours', () => {
    const shift = ok(calculateShift({ startMinutes: t(9), endMinutes: t(17, 30), endDayOffset: 0, breakMinutes: [30] }));
    expect(shift.grossMinutes).toBe(510);
    expect(shift.breakMinutes).toBe(30);
    expect(shift.netMinutes).toBe(480);
    expect(formatDuration(shift.netMinutes)).toBe('8:00');
    expect(formatDecimalHours(shift.netMinutes)).toBe('8.00');
  });

  it('22:00-06:30 next day with a 30-minute break is 8:00 net', () => {
    const shift = ok(calculateShift({ startMinutes: t(22), endMinutes: t(6, 30), endDayOffset: 1, breakMinutes: [30] }));
    expect(shift.grossMinutes).toBe(510);
    expect(formatDuration(shift.netMinutes)).toBe('8:00');
  });

  it('09:00-08:00 with next-day disabled is a validation error', () => {
    expect(code(calculateShift({ startMinutes: t(9), endMinutes: t(8), endDayOffset: 0, breakMinutes: [] }))).toBe(
      'END_BEFORE_START',
    );
  });

  it('08:00-08:00 is 0:00 on the same day and 24:00 with next-day selected', () => {
    const same = ok(calculateShift({ startMinutes: t(8), endMinutes: t(8), endDayOffset: 0, breakMinutes: [] }));
    const next = ok(calculateShift({ startMinutes: t(8), endMinutes: t(8), endDayOffset: 1, breakMinutes: [] }));
    expect(formatDuration(same.grossMinutes)).toBe('0:00');
    expect(formatDuration(next.grossMinutes)).toBe('24:00');
    expect(same.sameClockTime).toBe(true);
    expect(next.sameClockTime).toBe(true);
  });

  it('a 60-minute shift with 90 minutes of breaks is a validation error', () => {
    expect(code(calculateShift({ startMinutes: t(9), endMinutes: t(10), endDayOffset: 0, breakMinutes: [45, 45] }))).toBe(
      'BREAK_EXCEEDS_SHIFT',
    );
  });
});

describe('calculateShift: rules', () => {
  it('rejects shifts longer than 24 hours', () => {
    expect(code(calculateShift({ startMinutes: t(9), endMinutes: t(10), endDayOffset: 1, breakMinutes: [] }))).toBe(
      'SHIFT_TOO_LONG',
    );
  });

  it('allows breaks equal to the whole shift (net zero, never negative)', () => {
    const shift = ok(calculateShift({ startMinutes: t(9), endMinutes: t(10), endDayOffset: 0, breakMinutes: [60] }));
    expect(shift.netMinutes).toBe(0);
  });

  it('sums several breaks', () => {
    const shift = ok(calculateShift({ startMinutes: t(8), endMinutes: t(17), endDayOffset: 0, breakMinutes: [15, 30, 15] }));
    expect(shift.breakMinutes).toBe(60);
    expect(shift.netMinutes).toBe(480);
  });

  it.each([[-1], [1.5], [Number.NaN], [Number.POSITIVE_INFINITY], [Number.MAX_SAFE_INTEGER + 1]])(
    'rejects break value %s',
    (bad) => {
      expect(code(calculateShift({ startMinutes: t(9), endMinutes: t(17), endDayOffset: 0, breakMinutes: [bad] }))).toBe(
        'BREAK_INVALID',
      );
    },
  );

  it.each([
    [-1, 60],
    [1440, 60],
    [60, 1440],
    [0.5, 60],
    [Number.NaN, 60],
  ])('rejects out-of-range clock minutes start=%s end=%s', (start, end) => {
    expect(code(calculateShift({ startMinutes: start, endMinutes: end, endDayOffset: 0, breakMinutes: [] }))).toBe(
      'TIME_OUT_OF_RANGE',
    );
  });

  it('rejects a day offset other than 0 or 1', () => {
    expect(
      code(calculateShift({ startMinutes: 0, endMinutes: 0, endDayOffset: 2 as unknown as 0, breakMinutes: [] })),
    ).toBe('TIME_OUT_OF_RANGE');
  });

  it('rejects more breaks than the documented limit', () => {
    const breaks = Array.from({ length: 11 }, () => 1);
    expect(code(calculateShift({ startMinutes: 0, endMinutes: 600, endDayOffset: 0, breakMinutes: breaks }))).toBe(
      'TOO_MANY_BREAKS',
    );
  });
});

describe('calculateShift: invariants', () => {
  const shifts = [
    { startMinutes: t(9), endMinutes: t(17, 30), endDayOffset: 0 as const },
    { startMinutes: t(22), endMinutes: t(6, 30), endDayOffset: 1 as const },
    { startMinutes: t(0), endMinutes: t(23, 59), endDayOffset: 0 as const },
    { startMinutes: t(12), endMinutes: t(12), endDayOffset: 1 as const },
  ];

  it('adding a zero-minute break leaves every total unchanged', () => {
    for (const shift of shifts) {
      const base = ok(calculateShift({ ...shift, breakMinutes: [20] }));
      const withZero = ok(calculateShift({ ...shift, breakMinutes: [20, 0] }));
      expect(withZero.grossMinutes).toBe(base.grossMinutes);
      expect(withZero.breakMinutes).toBe(base.breakMinutes);
      expect(withZero.netMinutes).toBe(base.netMinutes);
    }
  });

  it('increasing an unpaid break decreases net time by the same amount', () => {
    for (const shift of shifts) {
      for (const extra of [1, 7, 30, 59]) {
        const base = ok(calculateShift({ ...shift, breakMinutes: [10] }));
        const more = ok(calculateShift({ ...shift, breakMinutes: [10 + extra] }));
        expect(base.netMinutes - more.netMinutes).toBe(extra);
        expect(more.grossMinutes).toBe(base.grossMinutes);
      }
    }
  });

  it('gross is always endMinutes + offset*1440 - startMinutes, between 0 and 1440, for every valid pair', () => {
    for (let start = 0; start < 1440; start += 37) {
      for (let end = 0; end < 1440; end += 41) {
        for (const offset of [0, 1] as const) {
          const expected = end + offset * 1440 - start;
          const result = calculateShift({ startMinutes: start, endMinutes: end, endDayOffset: offset, breakMinutes: [] });
          if (expected < 0) expect(code(result)).toBe('END_BEFORE_START');
          else if (expected > 1440) expect(code(result)).toBe('SHIFT_TOO_LONG');
          else {
            const value = ok(result);
            expect(value.grossMinutes).toBe(expected);
            expect(value.netMinutes).toBe(expected);
          }
        }
      }
    }
  });
});

describe('splitAtMidnight', () => {
  it('splits an overnight shift into before- and after-midnight parts', () => {
    expect(splitAtMidnight({ startMinutes: t(22), endMinutes: t(6, 30), endDayOffset: 1 })).toEqual({
      beforeMidnightMinutes: 120,
      afterMidnightMinutes: 390,
    });
  });

  it('puts a same-day shift entirely before midnight', () => {
    expect(splitAtMidnight({ startMinutes: t(9), endMinutes: t(17), endDayOffset: 0 })).toEqual({
      beforeMidnightMinutes: 480,
      afterMidnightMinutes: 0,
    });
  });

  it('handles a shift that ends exactly at midnight', () => {
    expect(splitAtMidnight({ startMinutes: t(16), endMinutes: 0, endDayOffset: 1 })).toEqual({
      beforeMidnightMinutes: 480,
      afterMidnightMinutes: 0,
    });
  });
});

describe('calculateClockOut', () => {
  it('08:15 start, 8:00 target work, 0:45 unpaid breaks gives 17:00 (plan case)', () => {
    const out = ok(calculateClockOut({ startMinutes: t(8, 15), targetWorkMinutes: 480, breakMinutes: [45] }));
    expect(formatClock(out.endMinutesOfDay, '24h')).toBe('17:00');
    expect(out.endDayOffset).toBe(0);
    expect(out.elapsedMinutes).toBe(525);
    expect(out.breakMinutes).toBe(45);
  });

  it('22:00 start, 8:00 target work, 0:30 unpaid breaks gives 06:30 next day (plan case)', () => {
    const out = ok(calculateClockOut({ startMinutes: t(22), targetWorkMinutes: 480, breakMinutes: [30] }));
    expect(formatClock(out.endMinutesOfDay, '24h')).toBe('06:30');
    expect(out.endDayOffset).toBe(1);
  });

  it('reports the day offset rather than wrapping silently, including two days later', () => {
    const out = ok(calculateClockOut({ startMinutes: t(23), targetWorkMinutes: 1440, breakMinutes: [120] }));
    expect(out.endDayOffset).toBe(2);
    expect(formatClock(out.endMinutesOfDay, '24h')).toBe('01:00');
  });

  it('lands exactly on midnight as 00:00 next day', () => {
    const out = ok(calculateClockOut({ startMinutes: t(16), targetWorkMinutes: 480, breakMinutes: [] }));
    expect(out.endMinutesOfDay).toBe(0);
    expect(out.endDayOffset).toBe(1);
  });

  it('is consistent with calculateShift: the shift it predicts nets the target', () => {
    for (const start of [0, t(6, 45), t(13), t(21, 10)]) {
      for (const target of [0, 1, 240, 480, 615]) {
        for (const breaks of [[], [30], [15, 45]]) {
          const out = ok(calculateClockOut({ startMinutes: start, targetWorkMinutes: target, breakMinutes: breaks }));
          if (out.endDayOffset > 1) continue;
          const shift = calculateShift({
            startMinutes: start,
            endMinutes: out.endMinutesOfDay,
            endDayOffset: out.endDayOffset as 0 | 1,
            breakMinutes: breaks,
          });
          expect(ok(shift).netMinutes).toBe(target);
        }
      }
    }
  });

  it('limits planned unpaid breaks to 24 hours in total', () => {
    const atLimit = ok(calculateClockOut({ startMinutes: 0, targetWorkMinutes: 480, breakMinutes: [720, 720] }));
    expect(atLimit.breakMinutes).toBe(1440);
    expect(code(calculateClockOut({ startMinutes: 0, targetWorkMinutes: 480, breakMinutes: [720, 721] }))).toBe('BREAKS_TOO_LONG');
    // The latest possible clock-out is therefore two days after a late start.
    const latest = ok(calculateClockOut({ startMinutes: 1439, targetWorkMinutes: 1440, breakMinutes: [1440] }));
    expect(latest.endDayOffset).toBe(2);
  });

  it('rejects a target above 24 hours', () => {
    expect(code(calculateClockOut({ startMinutes: 0, targetWorkMinutes: 1441, breakMinutes: [] }))).toBe('TARGET_TOO_LONG');
  });

  it('rejects invalid values', () => {
    expect(code(calculateClockOut({ startMinutes: 1440, targetWorkMinutes: 60, breakMinutes: [] }))).toBe('TIME_OUT_OF_RANGE');
    expect(code(calculateClockOut({ startMinutes: 0, targetWorkMinutes: -1, breakMinutes: [] }))).toBe('DURATION_INVALID');
    expect(code(calculateClockOut({ startMinutes: 0, targetWorkMinutes: 60, breakMinutes: [-1] }))).toBe('BREAK_INVALID');
    expect(code(calculateClockOut({ startMinutes: 0, targetWorkMinutes: 60, breakMinutes: [1441] }))).toBe('BREAK_INVALID');
  });
});

describe('sumDurations', () => {
  it('7:45 + 8:30 - 0:15 = 16:00 (plan case)', () => {
    const sum = ok(
      sumDurations([
        { sign: '+', minutes: 465 },
        { sign: '+', minutes: 510 },
        { sign: '-', minutes: 15 },
      ]),
    );
    expect(formatDuration(sum.totalMinutes)).toBe('16:00');
    expect(sum.addedMinutes).toBe(975);
    expect(sum.subtractedMinutes).toBe(15);
  });

  it('0:15 - 0:30 = -0:15 (plan case; the general tool may go negative)', () => {
    const sum = ok(
      sumDurations([
        { sign: '+', minutes: 15 },
        { sign: '-', minutes: 30 },
      ]),
    );
    expect(sum.totalMinutes).toBe(-15);
    expect(formatDuration(sum.totalMinutes)).toBe('−0:15');
  });

  it('90 minutes is 1.50 decimal hours (plan case)', () => {
    const sum = ok(sumDurations([{ sign: '+', minutes: 90 }]));
    expect(formatDecimalHours(sum.totalMinutes)).toBe('1.50');
  });

  it('accepts durations longer than 24 hours', () => {
    const sum = ok(
      sumDurations([
        { sign: '+', minutes: 1635 },
        { sign: '+', minutes: 1635 },
      ]),
    );
    expect(formatDuration(sum.totalMinutes)).toBe('54:30');
  });

  it('adding a zero duration leaves the total unchanged', () => {
    const base = ok(sumDurations([{ sign: '+', minutes: 77 }]));
    const withZero = ok(
      sumDurations([
        { sign: '+', minutes: 77 },
        { sign: '+', minutes: 0 },
        { sign: '-', minutes: 0 },
      ]),
    );
    expect(withZero.totalMinutes).toBe(base.totalMinutes);
  });

  it('accepts exactly the documented entry limit and rejects one more', () => {
    const entries = Array.from({ length: MAX_DURATION_ENTRIES }, () => ({ sign: '+' as const, minutes: 1 }));
    expect(ok(sumDurations(entries)).totalMinutes).toBe(MAX_DURATION_ENTRIES);
    expect(code(sumDurations([...entries, { sign: '+', minutes: 1 }]))).toBe('TOO_MANY_ENTRIES');
  });

  it('rejects an empty list and invalid minutes', () => {
    expect(code(sumDurations([]))).toBe('NO_ENTRIES');
    expect(code(sumDurations([{ sign: '+', minutes: -5 }]))).toBe('DURATION_INVALID');
    expect(code(sumDurations([{ sign: '+', minutes: 1.5 }]))).toBe('DURATION_INVALID');
    expect(code(sumDurations([{ sign: '+', minutes: 600_000 }]))).toBe('DURATION_INVALID');
  });
});
