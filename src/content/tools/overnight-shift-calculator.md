---
title: 'Overnight Shift Calculator: Hours Across Midnight'
heading: Overnight Shift Calculator
updated: 2026-12-11
description: Calculate hours for a night shift that crosses midnight. See the start and end day, time before and after midnight, unpaid breaks, and net hours in decimal.
intro: For shifts that start on one day and end on the next. The end is treated as next-day by default, and the result shows how much of the shift fell before and after midnight.
related:
  - work-hours-calculator
  - clock-out-calculator
  - biweekly-timecard-calculator
---

## How to use it

1. Type the start and end times. In 12-hour entry choose AM or PM for each.
2. **Ends the next day** is already selected, because that is what an overnight shift means. Clear it if the shift turns out to start and end on the same day.
3. Optionally pick the start day so the result names both days, for example Friday and Saturday.
4. Enter unpaid breaks in minutes or as h:mm, then press **Calculate**.

## Worked example

A shift from 10:00 PM to 6:30 AM the next day with a 30-minute unpaid break:

- Before midnight: 10:00 PM to midnight is 2:00.
- After midnight: midnight to 6:30 AM is 6:30.
- Gross: 2:00 + 6:30 = 8:30, or 510 minutes.
- Net: 510 − 30 = 480 minutes, which is 8:00, or 8.00 decimal hours.

A second shift, from 11:15 PM to 7:45 AM with a 45-minute unpaid break:

- Before midnight: 0:45. After midnight: 7:45.
- Gross: 8:30, or 510 minutes.
- Net: 510 − 45 = 465 minutes, which is 7:45, or 7.75 decimal hours.

## How midnight is handled

A clock time on its own does not say which day it belongs to, so the calculator needs to be told. With **Ends the next day** selected, 24 hours (1,440 minutes) are added to the end time before the start is subtracted:

gross = end + 1,440 − start

For 10:00 PM to 6:30 AM that is 390 + 1,440 − 1,320 = 510 minutes.

A shift that ends exactly at midnight ends at 12:00 AM (00:00) on the next day. For example, 4:00 PM to 12:00 AM next day is 8:00, all of it before midnight.

## Limits and assumptions

- Shifts are limited to 24 hours. If the end time is later than the start time and **Ends the next day** is selected, the shift would be longer than 24 hours and is rejected.
- The before- and after-midnight figures split the gross shift. Breaks are not assigned to either side, because only their length is entered, not when they were taken.
- Times are plain clock differences using 24-hour days. On the night clocks change for daylight saving time, the real elapsed time is an hour more or less than shown. Time zones are not considered either.
- No night-shift premiums, pay or overtime are calculated.

## Common questions

### How do I calculate hours for a shift that crosses midnight?

Add 24 hours to the end time, then subtract the start time. 10:00 PM to 6:30 AM is 30:30 − 22:00 = 8:30. Then subtract any unpaid breaks.

### Which day do the hours belong to?

This tool reports one shift and the two calendar days it touches. How an employer assigns overnight hours to a workday or pay period is their policy. In the [biweekly timecard](/biweekly-timecard-calculator/), an overnight shift is counted on the day it started.

### My shift ends at midnight. What do I enter?

Enter 12:00 AM (or 00:00 in 24-hour entry) as the end time and keep **Ends the next day** selected.

### What happens when the clocks change?

Nothing is adjusted. If you worked through a daylight-saving change, add or subtract the hour yourself according to what actually happened.

### What if the shift does not cross midnight after all?

Clear **Ends the next day**, or use the [work hours calculator](/work-hours-calculator/), which starts with it cleared.
