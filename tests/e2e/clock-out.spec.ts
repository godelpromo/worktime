import { expect, test } from '@playwright/test';
import { calculateButton, openTool, switchTo24Hour, typeTime } from './helpers';

test.beforeEach(async ({ page }) => {
  await openTool(page, '/clock-out-calculator/');
});

test('08:15 start, 8:00 target and 0:45 unpaid breaks gives 17:00', async ({ page }) => {
  await switchTo24Hour(page);
  await typeTime(page, 'Start time', '08:15');
  await page.getByLabel('Hours').fill('8');
  await page.getByLabel('Minutes', { exact: true }).fill('0');
  await page.getByLabel('Unpaid break (minutes)').fill('45');
  await calculateButton(page).click();

  await expect(page.getByTestId('clock-out-time')).toHaveText('17:00');
  await expect(page.getByTestId('clock-out-day')).toHaveText('same day');
  const result = page.getByTestId('result');
  await expect(result.getByText('Target working time: 8:00 (480 minutes). This excludes unpaid breaks.')).toBeVisible();
  await expect(result.getByText('08:15 + 8:45 = 17:00 on the same day.')).toBeVisible();
});

test('22:00 start, 8:00 target and 0:30 unpaid breaks gives 06:30 next day', async ({ page }) => {
  await typeTime(page, 'Start time', '10:00pm');
  await page.getByLabel('Unpaid break (minutes)').fill('0:30');
  await calculateButton(page).click();

  await expect(page.getByTestId('clock-out-time')).toHaveText('6:30 AM');
  await expect(page.getByTestId('clock-out-day')).toHaveText('next day');
  await expect(page.getByTestId('result').getByText('10:00 PM + 8:30 = 6:30 AM the next day.')).toBeVisible();
  await expect(page.getByTestId('result').getByText(/daylight saving time/)).toBeVisible();
});

test('the page explains that the target excludes unpaid breaks before any calculation', async ({ page }) => {
  await expect(page.getByText('The time you want to be credited with. It does not include unpaid breaks.')).toBeVisible();
});

test('several breaks and a minutes-only target are added in whole minutes', async ({ page }) => {
  await typeTime(page, 'Start time', '7:30am');
  await page.getByLabel('Hours').fill('7');
  await page.getByLabel('Minutes', { exact: true }).fill('36');
  await page.getByLabel('Unpaid break (minutes)').fill('30');
  await page.getByRole('button', { name: 'Add another break' }).click();
  await page.getByLabel('Unpaid break 2 (minutes)').fill('15');
  await calculateButton(page).click();
  await expect(page.getByTestId('clock-out-time')).toHaveText('3:51 PM');
  await expect(page.getByTestId('clock-out-day')).toHaveText('same day');
});

test('missing start, empty target and a bad break are each reported', async ({ page }) => {
  await page.getByLabel('Hours').fill('');
  await page.getByLabel('Minutes', { exact: true }).fill('');
  await page.getByLabel('Unpaid break (minutes)').fill('-5');
  await calculateButton(page).click();
  const summary = page.getByTestId('error-summary');
  await expect(summary).toContainText('Check 3 fields');
  await expect(summary).toContainText('Enter a start time.');
  await expect(summary).toContainText('Enter the working time you want to reach.');
  await expect(page.getByTestId('result')).toHaveCount(0);
});

test('a target above 24 hours is rejected', async ({ page }) => {
  await typeTime(page, 'Start time', '8:00am');
  await page.getByLabel('Hours').fill('25');
  await calculateButton(page).click();
  await expect(page.getByTestId('error-summary')).toContainText('limited to 24 hours');
});

test('Reset restores the default 8:00 target', async ({ page }) => {
  await typeTime(page, 'Start time', '8:00am');
  await page.getByLabel('Hours').fill('6');
  await calculateButton(page).click();
  await expect(page.getByTestId('clock-out-time')).toHaveText('2:00 PM');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByLabel('Hours')).toHaveValue('8');
  await expect(page.getByRole('textbox', { name: 'Start time', exact: true })).toHaveValue('');
  await expect(page.getByTestId('result')).toHaveCount(0);
});
