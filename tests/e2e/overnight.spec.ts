import { expect, test } from '@playwright/test';
import { calculateButton, openTool, switchTo24Hour, typeTime } from './helpers';

test.beforeEach(async ({ page }) => {
  await openTool(page, '/overnight-shift-calculator/');
});

test('the next-day end is selected by default and can be changed', async ({ page }) => {
  await expect(page.getByLabel('Ends the next day')).toBeChecked();
  await page.getByLabel('Ends the next day').uncheck();
  await expect(page.getByLabel('Ends the next day')).not.toBeChecked();
});

test('22:00-06:30 next day with a 30-minute break is 8:00 net, split at midnight', async ({ page }) => {
  await typeTime(page, 'Start time', '10:00pm');
  await typeTime(page, 'End time', '6:30am');
  await page.getByLabel('Unpaid break (minutes)').fill('30');
  await calculateButton(page).click();

  await expect(page.getByTestId('net-duration')).toHaveText('8:00');
  await expect(page.getByTestId('net-decimal')).toHaveText('8.00');
  await expect(page.getByTestId('row-gross-duration')).toHaveText('8:30');
  await expect(page.getByTestId('before-midnight')).toHaveText('2:00');
  await expect(page.getByTestId('after-midnight')).toHaveText('6:30');
  await expect(page.getByTestId('start-label')).toHaveText('Day 1, 10:00 PM');
  await expect(page.getByTestId('end-label')).toHaveText('Day 2 (next day), 6:30 AM');
  const result = page.getByTestId('result');
  await expect(
    result.getByText('Gross: 10:00 PM to 6:30 AM the next day is 8:30 (510 minutes): 2:00 before midnight plus 6:30 after.'),
  ).toBeVisible();
  await expect(result.getByText(/daylight saving time/)).toBeVisible();
});

test('choosing a start day names both days, wrapping from Saturday to Sunday', async ({ page }) => {
  await switchTo24Hour(page);
  await typeTime(page, 'Start time', '23:15');
  await typeTime(page, 'End time', '07:45');
  await page.getByLabel('Unpaid break (minutes)').fill('45');
  await page.getByLabel('Start day (optional)').selectOption({ label: 'Saturday' });
  await calculateButton(page).click();

  await expect(page.getByTestId('start-label')).toHaveText('Saturday, 23:15');
  await expect(page.getByTestId('end-label')).toHaveText('Sunday, 07:45');
  await expect(page.getByTestId('net-duration')).toHaveText('7:45');
  await expect(page.getByTestId('net-decimal')).toHaveText('7.75');
  await expect(page.getByTestId('before-midnight')).toHaveText('0:45');
  await expect(page.getByTestId('after-midnight')).toHaveText('7:45');
});

test('a shift ending exactly at midnight is entered as 12:00 AM the next day', async ({ page }) => {
  await typeTime(page, 'Start time', '4:00pm');
  await typeTime(page, 'End time', '12:00am');
  await calculateButton(page).click();
  await expect(page.getByTestId('net-duration')).toHaveText('8:00');
  await expect(page.getByTestId('before-midnight')).toHaveText('8:00');
  await expect(page.getByTestId('after-midnight')).toHaveText('0:00');
});

test('with next-day selected, an end later than the start is rejected as longer than 24 hours', async ({ page }) => {
  await switchTo24Hour(page);
  await typeTime(page, 'Start time', '09:00');
  await typeTime(page, 'End time', '17:00');
  await calculateButton(page).click();
  await expect(page.getByTestId('error-summary')).toContainText('longer than 24 hours');
  await expect(page.getByTestId('result')).toHaveCount(0);

  await page.getByLabel('Ends the next day').uncheck();
  await calculateButton(page).click();
  await expect(page.getByTestId('net-duration')).toHaveText('8:00');
  await expect(page.getByTestId('end-label')).toHaveText('Day 1 (same day), 17:00');
  await expect(page.getByTestId('before-midnight')).toHaveCount(0);
});

test('without next-day, an end before the start is an error rather than a guess', async ({ page }) => {
  await switchTo24Hour(page);
  await page.getByLabel('Ends the next day').uncheck();
  await typeTime(page, 'Start time', '22:00');
  await typeTime(page, 'End time', '06:30');
  await calculateButton(page).click();
  await expect(page.getByTestId('error-summary')).toContainText('The end time is earlier than the start time');
});
