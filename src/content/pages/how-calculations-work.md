---
title: How Calculations Work
heading: How calculations work
updated: 2026-12-23
description: The exact rules behind every calculator on this site, including time parsing, overnight shifts, unpaid breaks, decimal rounding, calendar dates and limits.
---

Every tool on this site uses one shared calculation module. This page describes its rules, so you can check any result by hand.

## Minutes are the unit

All working time is held as a whole number of minutes. Totals are added in minutes first and only then shown as hours and minutes (h:mm) or as decimal hours. The exact minute total is always displayed next to a decimal figure.

## Reading clock times

- **12-hour entry** needs AM or PM for every time. 12:00 AM is midnight (00:00) and 12:00 PM is noon. The hour must be 1 to 12.
- **24-hour entry** accepts 00:00 to 23:59. AM and PM are rejected in this mode, and 24:00 is not a valid time.
- One or two digits are read as a whole hour, and three or four digits as hours then minutes: `9` is 9:00, `930` is 9:30 and `1730` is 17:30.
- Minutes above 59, extra characters and anything else that cannot be read with certainty are rejected. The calculators do not guess.

Clock times and durations are read by different rules. `27:15` is a valid duration of 27 hours 15 minutes. It is not a valid time of day.

## Shift length

gross minutes = end + (1,440 if the shift ends the next day) − start

- An end time earlier than the start time is an error unless you select the next-day option. This stops a typing mistake from becoming a 23-hour shift.
- A shift can be from zero to 24 hours long. The same start and end time means 0:00 on the same day, or 24:00 with the next-day option.
- With the next-day option selected, an end time later than the start time would be more than 24 hours and is rejected.

## Unpaid breaks

Breaks are entered as lengths: whole minutes (`30`) or hours and minutes (`0:30`). Enter only unpaid time. The breaks are added together and subtracted from the gross minutes:

net minutes = gross minutes − unpaid break minutes

Breaks cannot total more than the shift, so net time is never negative. The tools record how long breaks were, not when they happened.

## Several shifts in one day

The [weekly timesheet](/weekly-timesheet-calculator/) accepts up to four shifts a day. Each is worked out on its own and the minutes are added, so the time between shifts is never counted. A shift that starts before an earlier one has ended is an error, including when the earlier one began the day before, because the shared minutes would be counted twice. The biweekly timecard takes one shift a day.

## Clock-out time

clock-out = start + target working time + unpaid breaks

The target is working time, so it excludes unpaid breaks. When the result passes midnight, it is shown with its day: same day, next day, or two days later.

## Adding and subtracting durations

Each duration is converted to minutes (hours × 60 + minutes). Added and subtracted durations are summed separately and the difference is the total. This is the only tool that can return a negative result.

## Decimal hours

- **Display:** decimal hours = minutes ÷ 60, rounded to two decimal places by default or four on request. Halves round away from zero.
- **Totals:** a total's decimal value is calculated from the total minutes. Rounded row values are never added together. Two rows of one minute each are 0.02 hours each, and their 2-minute total is 0.03 hours, not 0.04.
- **Input:** decimal hours are accepted with up to four decimal places and a period as the decimal point. They are multiplied by 60 and rounded to the nearest whole minute, with exact half minutes rounding up. When rounding happens, the result says so and shows the unrounded minutes. For example, 0.3333 hours is 19.998 minutes, shown as about 0:20.
- The arithmetic uses whole numbers, so results do not pick up binary floating-point errors.

## Dates on the timecard

Timecard dates are calendar labels. They are worked out with date-only arithmetic that does not involve a clock or a time zone, so your device's location or settings cannot shift a date. An overnight shift is counted on the day it started.

## Daylight saving time and time zones

All tools calculate nominal wall-clock differences and treat every day as 24 hours. They do not correct for daylight-saving changes or for travel between time zones. If you worked through a clock change, the real elapsed time differs from the result by the size of the change, usually one hour, and you need to adjust for it yourself. Doing this correctly needs full dates and a time zone, which these tools do not ask for.

## Limits

| Item | Limit |
| --- | --- |
| Shift length | 0 to 24 hours |
| One unpaid break | up to 24 hours (1,440 minutes) |
| Breaks listed for one shift | up to 10 |
| Clock-out target working time | up to 24 hours |
| Clock-out planned unpaid breaks | up to 24 hours in total |
| Rows in the add or subtract tool | up to 100 |
| One duration | up to 9,999 hours 59 minutes |
| Decimal hours input | up to 9,999 hours, four decimal places |
| Weekly timesheet | 7 days, up to four shifts per day |
| Biweekly timecard | 14 days, one shift per day |
| Timecard dates | years 1900 to 2200 |

## What is not calculated

There are no pay, wage, tax, overtime or premium calculations, and no rounding of punches to quarter hours or other steps. Those rules vary by employer, contract and place. The tools report durations; they are not a payroll system and are not legal or payroll advice.

## Where the calculations run

Calculations run in your browser. The times, breaks, dates and names you enter are not sent to a server and are not included in any measurement data. The [privacy page](/privacy/) explains what the optional timesheet save keeps on your device and what other data the site may process.

## How it is checked

The calculation module has automated tests for each rule and worked example on this site, including overnight shifts, 12:00 AM and 12:00 PM, equal start and end times, breaks longer than a shift, rounding of totals, and incomplete timecard rows. If you find a result that looks wrong, please [report it](/contact/).
