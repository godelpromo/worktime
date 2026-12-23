/** Documented bounds for the calculation engine. The methodology page lists these. */

export const MINUTES_PER_HOUR = 60;
export const MINUTES_PER_DAY = 1440;

/** A shift may run from zero through 24 hours. */
export const MAX_SHIFT_MINUTES = MINUTES_PER_DAY;

/** A single unpaid break may not be longer than a day. */
export const MAX_BREAK_MINUTES = MINUTES_PER_DAY;

/** Unpaid breaks that can be listed for one shift. */
export const MAX_BREAKS_PER_SHIFT = 10;

/** The clock-out calculator accepts a target of up to 24 working hours. */
export const MAX_TARGET_WORK_MINUTES = MINUTES_PER_DAY;

/** Planned unpaid breaks in the clock-out calculator may not add up to more than a day. */
export const MAX_PLANNED_BREAK_MINUTES = MINUTES_PER_DAY;

/** Entries accepted by the add/subtract duration calculator. */
export const MAX_DURATION_ENTRIES = 100;

/** Largest single duration: 9,999 hours 59 minutes. */
export const MAX_DURATION_HOURS = 9999;
export const MAX_DURATION_MINUTES = MAX_DURATION_HOURS * MINUTES_PER_HOUR + 59;

/** Largest decimal-hours value accepted by the converter. */
export const MAX_DECIMAL_HOURS = 9999;

/** Decimal hours are accepted to this many places. */
export const MAX_DECIMAL_PLACES = 4;

/** Rows in the biweekly timecard. */
export const TIMECARD_DAYS = 14;
export const TIMECARD_WEEK_DAYS = 7;

/** Shifts that can be entered for one day of the weekly timesheet. */
export const MAX_SHIFTS_PER_DAY = 4;

/** Calendar years accepted for a timecard period start. */
export const MIN_YEAR = 1900;
export const MAX_YEAR = 2200;
