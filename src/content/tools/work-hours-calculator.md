---
title: 'Work Hours Calculator: Hours Worked Minus Breaks'
heading: Work Hours Calculator
updated: 2026-12-11
description: Enter a start time, an end time and unpaid breaks to get the hours worked in one shift, in hours and minutes and in decimal hours, with every step shown.
intro: Work out the hours for one shift. Enter when you started, when you finished and any unpaid breaks, and get the net time in hours and minutes and in decimal hours.
related:
  - biweekly-timecard-calculator
  - overnight-shift-calculator
  - clock-out-calculator
---

## How to use it

1. Choose 12-hour or 24-hour entry. The choice is remembered on this device.
2. Type the start and end times. Digits alone are enough: `930` is read as 9:30 and `1730` as 17:30. In 12-hour entry, choose AM or PM for each time. Nothing is assumed for you.
3. If the shift ran past midnight, select **Ends the next day**.
4. Enter each unpaid break in minutes (`30`) or as hours and minutes (`0:30`). Add a line per break or enter one total. Leave paid breaks out, because they do not reduce working time.
5. Press **Calculate**. After the first result, valid changes update it as you type.

## Worked example

A shift from 9:00 AM to 5:30 PM with a 30-minute unpaid lunch:

- Gross: 9:00 AM to 5:30 PM is 8:30, or 510 minutes.
- Unpaid breaks: 30 minutes.
- Net: 510 − 30 = 480 minutes, which is 8:00.
- Decimal hours: 480 ÷ 60 = 8.00.

A second shift, from 7:45 AM to 4:20 PM with unpaid breaks of 15 and 45 minutes:

- Gross: 8:35, or 515 minutes.
- Unpaid breaks: 15 + 45 = 60 minutes.
- Net: 515 − 60 = 455 minutes, which is 7:35.
- Decimal hours: 455 ÷ 60 ≈ 7.58 (7.5833 to four places).

## How the calculation works

Each time is converted to minutes after midnight. The gross duration is the end minus the start, plus 1,440 minutes when the shift ends the next day. Unpaid breaks are added together and subtracted, leaving the net time as a whole number of minutes.

The hours-and-minutes result is that minute total written as h:mm. The decimal result is the same minute total divided by 60 and rounded to two places, or four if you ask for them. The minute total is always shown, so you can see the exact figure behind a rounded decimal.

## Limits and assumptions

- One shift, from zero up to 24 hours. Identical start and end times mean 0:00 on the same day, or 24:00 when the shift ends the next day.
- An end time earlier than the start time is an error unless **Ends the next day** is selected. A likely typo is never turned into a long shift.
- Unpaid breaks cannot add up to more than the shift.
- Only durations are calculated. There is no pay, overtime, or rounding to quarter hours.
- Times are plain clock differences. Daylight-saving changes and time zones are not taken into account.

## Common questions

### How do I calculate hours worked in a shift?

Subtract the start time from the end time, then subtract unpaid breaks. For 9:00 AM to 5:30 PM with a 30-minute lunch, that is 8:30 minus 0:30, which is 8:00, or 8.00 decimal hours. If the shift ends the next day, add 24 hours to the end time first.

### Does the calculator round to the nearest quarter hour?

No. It keeps exact minutes. If your employer rounds punches, apply their rule yourself; rounding rules differ between workplaces and are outside what this tool does.

### Why is an end time before the start time an error?

Because it is ambiguous. 9:00 to 8:00 could be a 23-hour shift or a mistyped time. Selecting **Ends the next day** tells the calculator which one you mean.

### What is the difference between 7:35 and 7.58?

They are the same amount of time written two ways, with the decimal rounded. 7:35 is 7 hours 35 minutes. 7.58 is the decimal form rounded to two places (7.5833 exactly), which payroll systems often want. Use the [decimal hours converter](/decimal-hours-converter/) to move between them.

### Can I total a whole week or pay period?

Use the [biweekly timecard calculator](/biweekly-timecard-calculator/) for up to 14 days with weekly subtotals, or [add durations](/time-duration-calculator/) you already know.
