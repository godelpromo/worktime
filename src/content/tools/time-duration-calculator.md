---
title: 'Add or Subtract Time: Hours and Minutes Totals'
heading: Add or Subtract Time
updated: 2026-12-11
description: Add and subtract hours and minutes to get one total. Durations can be longer than 24 hours, and the total is shown as h:mm, minutes and decimal hours.
intro: Add up a list of durations, subtract others, and get one signed total in hours and minutes, total minutes and decimal hours.
related:
  - decimal-hours-converter
  - biweekly-timecard-calculator
  - work-hours-calculator
---

## How to use it

1. For each row choose plus or minus, then enter hours, minutes, or both.
2. Use **Add a duration** for more rows, up to 100. Blank rows are ignored.
3. Press **Calculate**. After the first result, valid changes update it as you type.

These are lengths of time, not times of day. 27 hours 15 minutes is a valid entry here, and there is no AM or PM.

## Worked example

7:45 + 8:30 − 0:15:

- Added: 7:45 + 8:30 = 16:15, or 975 minutes.
- Subtracted: 0:15, or 15 minutes.
- Total: 975 − 15 = 960 minutes, which is 16:00, or 16.00 decimal hours.

A week of daily totals, 8:10 + 7:55 + 8:00 + 8:20 + 7:45:

- Total: 2,410 minutes, which is 40:10.
- Decimal hours: 2,410 ÷ 60 ≈ 40.17.

A negative result, 0:15 − 0:30:

- Total: 15 − 30 = −15 minutes, which is −0:15, or −0.25 decimal hours.

## How the calculation works

Every row is converted to whole minutes (hours × 60 + minutes). Added rows and subtracted rows are summed separately, then the subtracted sum is taken from the added sum. The total is written as h:mm, and the decimal figure is that same minute total divided by 60.

Because the sum is done in minutes and converted once at the end, the decimal total is not affected by rounding in individual rows.

## Limits and assumptions

- Up to 100 rows, each up to 9,999 hours 59 minutes.
- Hours and minutes must be whole numbers. The minutes box accepts values over 59, so 90 minutes is fine.
- The total can be negative. The shift and timecard tools never return negative hours; this general tool does.

## Common questions

### How do I add hours and minutes together?

Add the hours and the minutes separately, then turn every 60 minutes into an hour. 3:45 + 2:30 is 5 hours 75 minutes, which is 6:15.

### Can I add clock times, such as 9:00 AM to 5:00 PM?

Not here. Use the [work hours calculator](/work-hours-calculator/) to turn a start and end time into a duration, then add durations in this tool if you need to.

### How do I enter decimal hours?

Convert them first with the [decimal hours converter](/decimal-hours-converter/). For example, 1.25 hours is 1:15.

### Why can the total be more than 24 hours?

Because it is a duration. A total of 54:30 means fifty-four and a half hours, not a time of day.
