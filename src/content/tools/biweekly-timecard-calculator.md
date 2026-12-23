---
title: 'Biweekly Timecard Calculator: 14-Day Timesheet'
heading: Biweekly Timecard Calculator
updated: 2026-12-23
description: Fill in a two-week timesheet with start and end times and unpaid breaks. Get daily totals, weekly subtotals and a period total, then print or download a CSV.
intro: A two-week timesheet. Enter each day's start, end and unpaid break to get daily totals, weekly subtotals and the period total, then print it or download a CSV.
related:
  - weekly-timesheet-calculator
  - time-duration-calculator
  - decimal-hours-converter
---

## How to use it

1. Set the **period start date**. The 14 rows are labeled from that date.
2. For each day you worked, enter the start and end times and the total unpaid break. Leave days you did not work completely blank.
3. Tick **Next day** for a shift that ended after midnight. Its hours are counted on the day it started.
4. Press **Calculate** for daily totals, the two seven-day subtotals and the period total.
5. Use **Print or save as PDF** or **Download CSV** when the totals are complete.

## Worked example

A period starting on a Monday, with ten working days of 9:00 AM to 5:00 PM and a 30-minute unpaid break:

- Each day: 8:00 gross − 0:30 = 7:30, or 450 minutes.
- Week 1: 5 × 450 = 2,250 minutes, which is 37:30.
- Week 2: 37:30.
- Period total: 4,500 minutes, which is 75:00, or 75.00 decimal hours.

## How totals are calculated

Each day is worked out the same way as a single shift: end minus start, plus 24 hours when **Next day** is ticked, minus the unpaid break. Days are added up in whole minutes. Each subtotal and the period total are then written as h:mm and converted to decimal hours once.

Decimal hours are never added from rounded daily figures. Two days of one minute each show 0.02 hours each, yet the total is 2 minutes, which is 0.03 hours, not 0.04.

## Blank and incomplete days

- A day with nothing entered is a non-working day and counts as zero.
- A day with only some fields filled in, such as an end time without a start time, is marked as an error.
- While any day has an error there is no period total, and the week containing it has no subtotal. A total that quietly skipped a day would look right and be wrong.

## Printing, PDF and CSV

- **Print or save as PDF** opens your browser's print dialog with only the timesheet: name, dates, times, breaks, totals, assumptions and signature lines. Choose "Save as PDF" as the destination to keep a file. Letter and A4 both fit on one page.
- **Download CSV** saves the same figures shown on screen: date, weekday, start, end, end-day offset, unpaid break minutes, net minutes, h:mm and decimal hours, followed by the subtotals and total. Net minutes are exact.
- Printing and CSV are available once the timesheet has no errors.

## Saving on this device

Saving is off unless you tick **Remember this timesheet on this device**. The timesheet is then stored in this browser's local storage and restored on your next visit. It is never uploaded. Clearing your browser data removes it, so treat it as a convenience, not a backup. Unticking the box or pressing **Clear saved data** deletes the saved copy.

## Limits and assumptions

- 14 days, one shift per day, with one unpaid-break total per day. Split shifts and break start and end times are not recorded.
- Each shift is limited to 24 hours.
- Dates are labels. Hours are plain clock differences with no daylight-saving or time-zone adjustment.
- No pay, overtime, or employer rounding rules are applied. The name is optional and nothing else about you is asked for.

## Common questions

### How do I total hours for a two-week pay period?

Work out each day's hours in minutes, add the days for each week, then add the two weeks together. Convert to decimal hours once, from the final minute total, so rounding on single days does not add up to an error.

### My pay period is one week or semi-monthly. Can I still use it?

Yes. Fill in only the days in your period and leave the rest blank. The two subtotals always cover days 1 to 7 and 8 to 14.

### I worked two separate shifts in one day. How do I enter that?

Use the [weekly timesheet](/weekly-timesheet-calculator/), one week at a time, to keep the times of both shifts. To stay on this page, enter the first start and the last end, and put the time between the shifts into the unpaid break. For example, 8:00 AM to 12:00 PM and 1:00 PM to 5:00 PM is 8:00 AM to 5:00 PM with a 60-minute unpaid break.

### Does it calculate overtime?

No. It reports hours. Overtime rules depend on where you work and on your agreement, so they are deliberately left out.
