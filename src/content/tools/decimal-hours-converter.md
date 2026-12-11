---
title: 'Decimal Hours Converter: Minutes to Decimal'
heading: Decimal Hours Converter
updated: 2026-12-11
description: Convert hours and minutes to decimal hours, or decimal hours back to hours and minutes. Shows two and four decimal places and says when a value was rounded.
intro: Convert between hours and minutes (7:45) and decimal hours (7.75) in either direction. Any rounding is stated beside the result.
related:
  - time-duration-calculator
  - work-hours-calculator
  - biweekly-timecard-calculator
---

## How to use it

- **Hours and minutes to decimal:** enter hours, minutes, or both, and press **Convert to decimal**. Minutes may be more than 59, so you can enter 90 minutes directly.
- **Decimal to hours and minutes:** enter a decimal number of hours with up to four decimal places, using a period as the decimal point, and press **Convert to h:mm**.

## Worked examples

- 90 minutes is 90 ÷ 60 = 1.50 hours.
- 7:45 is 465 minutes, and 465 ÷ 60 = 7.75 hours exactly.
- 7:20 is 440 minutes, and 440 ÷ 60 = 7.3333…, shown as 7.33 (two places) or 7.3333 (four places). Both are rounded.
- 1.25 hours is 1.25 × 60 = 75 minutes, which is 1:15 exactly.
- 0.3333 hours is 0.3333 × 60 = 19.998 minutes, shown as about 0:20. The converter tells you it rounded to the nearest whole minute.

## How the conversion works

To go from time to decimal, the total minutes are divided by 60. To go from decimal to time, the decimal hours are multiplied by 60 and rounded to the nearest whole minute. An exact half minute rounds up.

The arithmetic is done with whole numbers rather than binary fractions, so a value such as 1.15 hours converts to exactly 69 minutes.

## Precision and rounding

- Results show two decimal places, with four places alongside.
- One minute is 0.0167 hours, so two decimal places cannot represent every minute exactly. Twenty minutes is 0.33 at two places, and 0.33 hours converts back to 19.8 minutes. When precision matters, keep the minutes.
- Add times first and convert the total once. Converting each line and adding the rounded decimals can give a different answer: two entries of 1 minute are 0.02 each, but 2 minutes is 0.03, not 0.04.

## Limits

- Decimal input accepts up to four decimal places and values up to 9,999 hours.
- Use a period as the decimal point. Commas are rejected rather than guessed at, because 1,5 and 1,500 mean different things in different places.
- Negative values are not accepted here. The [add or subtract time](/time-duration-calculator/) tool can produce negative totals.

## Common questions

### How do I convert minutes to decimal hours?

Divide the minutes by 60. 45 minutes is 45 ÷ 60 = 0.75 hours, so 7 hours 45 minutes is 7.75 hours. To go back, multiply the decimal part by 60: 0.75 × 60 = 45 minutes.

### What is 15 minutes in decimal hours?

15 minutes is 0.25 hours. The other quarter hours are 30 minutes, which is 0.50, and 45 minutes, which is 0.75. The minutes-to-decimal table on this page lists other common values.

### Is 7.5 hours the same as 7:50?

No. 7.5 hours is seven and a half hours, which is 7:30. 7:50 is 7 hours 50 minutes, which is 7.83 decimal hours.

### Why is my decimal slightly different from my employer's?

Some systems round to two places, some keep more, and some round time to fixed steps such as six minutes (0.1 hour). This converter shows exact minutes and standard rounding only.
