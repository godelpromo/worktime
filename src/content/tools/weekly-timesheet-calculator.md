---
title: 'Weekly Timesheet Calculator with Split Shifts'
heading: Weekly Timesheet Calculator
updated: 2026-12-23
description: Add up a week of work hours, including days with two or more separate shifts. Get a total for each shift, day and week, then print it or download a CSV.
intro: A seven-day timesheet for weeks that do not fit one shift a day. Add as many as four shifts to any day and get shift, day and week totals.
related:
  - biweekly-timecard-calculator
  - overnight-shift-calculator
  - decimal-hours-converter
---

## How to use it

1. Set the **week start date**. It can be any day, so match it to your employer's week.
2. Enter the start time, end time and unpaid break for each shift. Leave days you did not work blank.
3. For a second shift on the same day, press **Add a shift** under that day and enter its own times.
4. Tick **Next day** for a shift that ends after midnight. Its hours count on the day it started.
5. Press **Calculate**, then print the sheet, save it as a PDF or download the CSV.

## Worked example

A restaurant week with two split days:

| Day | Shift | Unpaid break | Hours |
| --- | --- | --- | --- |
| Tuesday | 10:30 AM to 2:45 PM | none | 4:15 |
| Tuesday | 5:00 PM to 10:20 PM | none | 5:20 |
| Wednesday | 4:00 PM to 11:30 PM | 30 min | 7:00 |
| Friday | 11:00 AM to 3:00 PM | none | 4:00 |
| Friday | 5:30 PM to 12:15 AM next day | 15 min | 6:30 |

- Tuesday: 255 + 320 = 575 minutes, which is 9:35.
- Friday: 240 + 390 = 630 minutes, which is 10:30.
- Week: 575 + 420 + 630 = 1,625 minutes, which is 27:05, or 27.08 decimal hours.

The 2 hours 15 minutes between Tuesday's shifts never enter the sum. You do not need to work out the gap or enter it as a break.

## A gap between shifts, or an unpaid break?

Both leave the same number of hours, so the choice is about what the record shows. Two shifts keep all four clock times, which is what you want if someone may compare the sheet with punch records. One long shift with a big break shows only the first and last time.

As a rule of thumb, use a break for a meal in the middle of a shift, and a second shift when you clocked out, left and clocked back in later. A gap of 20 minutes or less is usually a paid rest break in the United States, so do not split the shift for one. See [which breaks to subtract](/guides/paid-and-unpaid-breaks/).

## How totals are calculated

Each shift is the end time minus the start time, plus 24 hours if it ends the next day, minus its unpaid break. The minutes of a day's shifts are added for the day total, and all shifts are added for the week total. Decimal hours are worked out once from each total, not added up from rounded shifts.

## Overlapping shifts

Two shifts that share any minutes would count that time twice, so an overlap is an error. The check also runs across midnight: if Monday's shift ends at 6:00 AM on Tuesday, a Tuesday shift cannot start at 5:30 AM. One shift may start at the exact minute another ends.

## Limits and assumptions

- Seven days, up to four shifts a day, each up to 24 hours long.
- Shifts are entered in the order they were worked.
- The timesheet is not saved. The [biweekly timecard](/biweekly-timecard-calculator/) has an optional save on your own device, with one shift per day.
- Times are plain clock differences. Daylight-saving changes and time zones are not taken into account.
- No pay, overtime, split-shift premium or rounding rules are applied.

## Common questions

### How do I add up hours for a split shift?

Work out each part on its own and add the minutes. 10:30 AM to 2:45 PM is 4:15 and 5:00 PM to 10:20 PM is 5:20, so the day is 9:35. The time between the two parts is left out.

### Can my week start on a Sunday?

Yes. Choose any date as the week start and the seven days follow from it.

### Which week does a Saturday night shift belong to?

This sheet counts a shift on the day it started, so a shift from Saturday night to Sunday morning stays in the week that contains the Saturday. Some employers divide the hours at midnight instead. If yours does, enter two shifts: one that ends at 12:00 AM with **Next day** ticked, and one that starts at 12:00 AM on the following day. When the following day is in the next week, it goes on that week's sheet.

### Can I print an empty copy to fill in by hand?

Use the [printable timesheets](/printable-timesheets/), which include a weekly sheet with room for two shifts a day.
