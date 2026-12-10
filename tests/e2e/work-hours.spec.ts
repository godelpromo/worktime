import { expect, test } from '@playwright/test';
import { calculateButton, openTool, switchTo24Hour, typeTime } from './helpers';

test.beforeEach(async ({ page }) => {
  await openTool(page, '/work-hours-calculator/');
});

test('09:00-17:30 with a 30-minute unpaid break is 8:00 net and 8.00 decimal hours', async ({ page }) => {
  await typeTime(page, 'Start time', '9:00am');
  await typeTime(page, 'End time', '5:30pm');
  await page.getByLabel('Unpaid break (minutes)').fill('30');
  await calculateButton(page).click();

  await expect(page.getByTestId('net-duration')).toHaveText('8:00');
  await expect(page.getByTestId('net-decimal')).toHaveText('8.00');
  await expect(page.getByTestId('net-minutes')).toHaveText('480');
  await expect(page.getByTestId('row-gross-duration')).toHaveText('8:30');
  await expect(page.getByTestId('row-unpaid-breaks')).toHaveText('0:30');
  const result = page.getByTestId('result');
  await expect(result.getByText('Gross: 9:00 AM to 5:30 PM on the same day is 8:30 (510 minutes).')).toBeVisible();
  await expect(result.getByText('Net: 510 − 30 = 480 minutes, which is 8:00.')).toBeVisible();
});

test('a typed am/pm suffix selects the AM/PM control and is tidied on blur', async ({ page }) => {
  await typeTime(page, 'Start time', '930a');
  await expect(page.getByRole('textbox', { name: 'Start time', exact: true })).toHaveValue('9:30');
  await expect(page.getByRole('group', { name: 'Start time: AM or PM' }).getByRole('radio', { name: 'AM' })).toBeChecked();
});

test('AM or PM is required in 12-hour entry and is never assumed', async ({ page }) => {
  await typeTime(page, 'Start time', '9:00');
  await typeTime(page, 'End time', '5:30');
  await calculateButton(page).click();

  const summary = page.getByTestId('error-summary');
  await expect(summary).toBeFocused();
  await expect(summary).toContainText('Check 2 fields');
  await expect(summary.getByRole('link', { name: 'Choose AM or PM.' })).toHaveCount(2);
  await expect(page.getByTestId('result')).toHaveCount(0);

  await page.getByRole('group', { name: 'Start time: AM or PM' }).getByRole('radio', { name: 'AM' }).check();
  await page.getByRole('group', { name: 'End time: AM or PM' }).getByRole('radio', { name: 'PM' }).check();
  await calculateButton(page).click();
  await expect(page.getByTestId('net-duration')).toHaveText('8:30');
});

test('09:00-08:00 without the next-day option is a validation error that keeps the input', async ({ page }) => {
  await switchTo24Hour(page);
  await typeTime(page, 'Start time', '09:00');
  await typeTime(page, 'End time', '08:00');
  await calculateButton(page).click();

  await expect(page.getByTestId('error-summary')).toContainText('The end time is earlier than the start time');
  const end = page.getByRole('textbox', { name: 'End time', exact: true });
  await expect(end).toHaveAttribute('aria-invalid', 'true');
  await expect(end).toHaveValue('08:00');
  await expect(page.getByRole('textbox', { name: 'Start time', exact: true })).toHaveValue('09:00');
  await expect(page.getByTestId('result')).toHaveCount(0);

  await page.getByLabel('Ends the next day').check();
  await calculateButton(page).click();
  await expect(page.getByTestId('net-duration')).toHaveText('23:00');
});

test('08:00-08:00 is 0:00 on the same day and 24:00 the next day, with an explanation', async ({ page }) => {
  await switchTo24Hour(page);
  await typeTime(page, 'Start time', '0800');
  await typeTime(page, 'End time', '0800');
  await calculateButton(page).click();
  await expect(page.getByTestId('row-gross-duration')).toHaveText('0:00');
  await expect(page.getByTestId('result').getByText(/same time on the same day, so the shift is 0:00/)).toBeVisible();

  await page.getByLabel('Ends the next day').check();
  await expect(page.getByTestId('row-gross-duration')).toHaveText('24:00');
  await expect(page.getByTestId('result').getByText(/shift is a full 24:00/)).toBeVisible();
  await expect(page.getByTestId('result').getByText(/daylight saving time/)).toBeVisible();
});

test('a 60-minute shift with 90 minutes of breaks is a validation error', async ({ page }) => {
  await switchTo24Hour(page);
  await typeTime(page, 'Start time', '09:00');
  await typeTime(page, 'End time', '10:00');
  await page.getByLabel('Unpaid break (minutes)').fill('45');
  await page.getByRole('button', { name: 'Add another break' }).click();
  await page.getByLabel('Unpaid break 2 (minutes)').fill('45');
  await calculateButton(page).click();

  await expect(page.getByTestId('error-summary')).toContainText('Unpaid breaks cannot be longer than the shift itself.');
  await expect(page.getByTestId('result')).toHaveCount(0);
});

test('breaks can be added and removed and the result follows', async ({ page }) => {
  await switchTo24Hour(page);
  await typeTime(page, 'Start time', '08:00');
  await typeTime(page, 'End time', '17:00');
  await page.getByLabel('Unpaid break (minutes)').fill('30');
  await calculateButton(page).click();
  await expect(page.getByTestId('net-duration')).toHaveText('8:30');

  await page.getByRole('button', { name: 'Add another break' }).click();
  await expect(page.getByLabel('Unpaid break 2 (minutes)')).toBeFocused();
  await page.getByLabel('Unpaid break 2 (minutes)').fill('0:15');
  await expect(page.getByTestId('net-duration')).toHaveText('8:15');
  await expect(page.getByTestId('result').getByText('Unpaid breaks: 30 + 15 = 45 minutes.')).toBeVisible();

  await page.getByRole('button', { name: 'Remove break 1' }).click();
  await expect(page.getByTestId('net-duration')).toHaveText('8:45');
  await expect(page.getByLabel('Unpaid break (minutes)')).toHaveValue('0:15');
});

test('after a result, invalid input removes it instead of leaving a stale total', async ({ page }) => {
  await switchTo24Hour(page);
  await typeTime(page, 'Start time', '09:00');
  await typeTime(page, 'End time', '17:00');
  await calculateButton(page).click();
  await expect(page.getByTestId('net-duration')).toHaveText('8:00');

  // Valid edits update live.
  await typeTime(page, 'End time', '18:00');
  await expect(page.getByTestId('net-duration')).toHaveText('9:00');

  // An invalid edit removes the result.
  await page.getByRole('textbox', { name: 'End time', exact: true }).fill('18:7');
  await expect(page.getByTestId('result')).toHaveCount(0);
  await expect(page.getByTestId('result-stale')).toBeVisible();

  await calculateButton(page).click();
  await expect(page.getByTestId('error-summary')).toContainText('Enter a time such as 9:30.');
});

test.describe('pasted and invalid values', () => {
  for (const value of ['25:00', '9:75', '=1+1', '9:00 to 5', '<b>9</b>', '９:００']) {
    test(`rejects ${JSON.stringify(value)} and preserves it for correction`, async ({ page }) => {
      await switchTo24Hour(page);
      const start = page.getByRole('textbox', { name: 'Start time', exact: true });
      await start.fill(value);
      await typeTime(page, 'End time', '17:00');
      await calculateButton(page).click();
      await expect(page.getByTestId('error-summary')).toBeVisible();
      await expect(start).toHaveAttribute('aria-invalid', 'true');
      await expect(start).toHaveValue(value.slice(0, 12));
      await expect(page.getByTestId('result')).toHaveCount(0);
    });
  }
});

test('four decimal places can be shown without changing the minute total', async ({ page }) => {
  await switchTo24Hour(page);
  await typeTime(page, 'Start time', '09:00');
  await typeTime(page, 'End time', '09:20');
  await calculateButton(page).click();
  await expect(page.getByTestId('net-decimal')).toHaveText('0.33');
  await expect(page.getByTestId('result').getByText('Decimal hours: 20 ÷ 60 ≈ 0.33 (rounded to 2 decimal places).')).toBeVisible();

  await page.getByLabel('Show four decimal places').check();
  await expect(page.getByTestId('net-decimal')).toHaveText('0.3333');
  await expect(page.getByTestId('net-minutes')).toHaveText('20');
});

test('switching between 12-hour and 24-hour entry converts what was typed', async ({ page }) => {
  await typeTime(page, 'Start time', '9:00am');
  await typeTime(page, 'End time', '5:30pm');
  await switchTo24Hour(page);
  await expect(page.getByRole('textbox', { name: 'Start time', exact: true })).toHaveValue('09:00');
  await expect(page.getByRole('textbox', { name: 'End time', exact: true })).toHaveValue('17:30');
  await calculateButton(page).click();
  await expect(page.getByTestId('net-duration')).toHaveText('8:30');
  await expect(page.getByTestId('result').getByText('Gross: 09:00 to 17:30 on the same day is 8:30 (510 minutes).')).toBeVisible();
});

test('Reset clears the inputs and the result', async ({ page }) => {
  await typeTime(page, 'Start time', '10:00pm');
  await typeTime(page, 'End time', '6:30am');
  await page.getByLabel('Unpaid break (minutes)').fill('30');
  await page.getByLabel('Ends the next day').check();
  await calculateButton(page).click();
  await expect(page.getByTestId('net-duration')).toHaveText('8:00');

  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByRole('textbox', { name: 'Start time', exact: true })).toHaveValue('');
  await expect(page.getByRole('textbox', { name: 'End time', exact: true })).toHaveValue('');
  await expect(page.getByLabel('Unpaid break (minutes)')).toHaveValue('');
  await expect(page.getByLabel('Ends the next day')).not.toBeChecked();
  await expect(page.getByTestId('result')).toHaveCount(0);
  await expect(page.getByTestId('result-empty')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Start time', exact: true })).toBeFocused();
});

test('Copy result puts the same figures on the clipboard', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Clipboard permissions can only be granted in Chromium.');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await typeTime(page, 'Start time', '9:00am');
  await typeTime(page, 'End time', '5:30pm');
  await page.getByLabel('Unpaid break (minutes)').fill('30');
  await calculateButton(page).click();
  await page.getByRole('button', { name: 'Copy result' }).click();
  await expect(page.getByText('Copied.')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe('Start 9:00 AM, end 5:30 PM (same day). Gross 8:30, unpaid breaks 0:30, net 8:00 = 8.00 hours (480 minutes).');
});

test('the whole flow works with the keyboard alone and results are announced once', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Hardware keyboard flow.');
  await page.getByRole('textbox', { name: 'Start time', exact: true }).focus();
  await page.keyboard.type('900');
  await page.keyboard.press('Tab'); // AM/PM group, focus on AM
  await page.keyboard.press('Space');
  await expect(page.getByRole('group', { name: 'Start time: AM or PM' }).getByRole('radio', { name: 'AM' })).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('textbox', { name: 'End time', exact: true })).toBeFocused();
  await page.keyboard.type('530p');
  await page.keyboard.press('Enter');

  await expect(page.getByTestId('net-duration')).toHaveText('8:30');
  const status = page.getByTestId('announcer');
  await expect(status.filter({ hasText: /Net hours 8:30, or 8\.50 decimal hours\./ })).toHaveCount(1);

  // Live edits are not announced on every keystroke.
  await page.getByLabel('Unpaid break (minutes)').fill('30');
  await expect(page.getByTestId('net-duration')).toHaveText('8:00');
  await expect(status).toHaveText(['', '']);
});
