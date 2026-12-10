import { expect, test } from '@playwright/test';
import { openTool } from './helpers';

test.beforeEach(async ({ page }) => {
  await openTool(page, '/decimal-hours-converter/');
});

test('90 minutes converts to 1.50 hours with no rounding', async ({ page }) => {
  const form = page.getByRole('region', { name: 'Hours and minutes to decimal hours' });
  await form.getByLabel('Minutes').fill('90');
  await form.getByRole('button', { name: 'Convert to decimal' }).click();
  await expect(page.getByTestId('decimal-2')).toHaveText('1.50');
  await expect(page.getByTestId('decimal-4')).toHaveText('1.5000');
  await expect(page.getByTestId('to-decimal-exact')).toHaveText('1:30 (90 minutes)');
  await expect(page.getByTestId('to-decimal-rounding')).toContainText('No rounding was needed');
});

test('7 hours 20 minutes shows both precisions and says they are rounded', async ({ page }) => {
  const form = page.getByRole('region', { name: 'Hours and minutes to decimal hours' });
  await form.getByLabel('Hours').fill('7');
  await form.getByLabel('Minutes').fill('20');
  await form.getByRole('button', { name: 'Convert to decimal' }).click();
  await expect(page.getByTestId('decimal-2')).toHaveText('7.33');
  await expect(page.getByTestId('decimal-4')).toHaveText('7.3333');
  await expect(page.getByTestId('to-decimal-rounding')).toContainText('Rounded');
});

test('1.25 decimal hours converts to 1:15 exactly', async ({ page }) => {
  const form = page.getByRole('region', { name: 'Decimal hours to hours and minutes' });
  await form.getByLabel('Decimal hours').fill('1.25');
  await form.getByRole('button', { name: 'Convert to h:mm' }).click();
  await expect(page.getByTestId('time-value')).toHaveText('1:15');
  await expect(page.getByTestId('time-minutes')).toHaveText('75');
  await expect(page.getByTestId('to-time-rounding')).toContainText('No rounding was needed');
});

test('0.3333 decimal hours is about 0:20 and the rounding is disclosed', async ({ page }) => {
  const form = page.getByRole('region', { name: 'Decimal hours to hours and minutes' });
  await form.getByLabel('Decimal hours').fill('0.3333');
  await form.getByRole('button', { name: 'Convert to h:mm' }).click();
  await expect(page.getByTestId('time-value')).toHaveText('0:20');
  await expect(page.getByTestId('to-time-rounding')).toContainText('Rounded: 0.3333 × 60 = 19.998 minutes');
});

test.describe('invalid decimal input', () => {
  for (const [value, message] of [
    ['1,5', 'Use a period as the decimal point'],
    ['0.33333', 'no more than 4 decimal places'],
    ['-2', 'Enter decimal hours as a number zero or more'],
    ['abc', 'Enter decimal hours as a number zero or more'],
    ['10000', 'limited to 9999'],
  ] as const) {
    test(`${value} is rejected with a specific message`, async ({ page }) => {
      const form = page.getByRole('region', { name: 'Decimal hours to hours and minutes' });
      await form.getByLabel('Decimal hours').fill(value);
      await form.getByRole('button', { name: 'Convert to h:mm' }).click();
      await expect(form.getByTestId('error-summary')).toContainText(message);
      await expect(form.getByLabel('Decimal hours')).toHaveValue(value);
      await expect(page.getByTestId('to-time-result')).toHaveCount(0);
    });
  }
});

test('the two converters keep separate results and errors', async ({ page }) => {
  const toDecimal = page.getByRole('region', { name: 'Hours and minutes to decimal hours' });
  const toTime = page.getByRole('region', { name: 'Decimal hours to hours and minutes' });
  await toDecimal.getByLabel('Minutes').fill('45');
  await toDecimal.getByRole('button', { name: 'Convert to decimal' }).click();
  await toTime.getByRole('button', { name: 'Convert to h:mm' }).click();
  await expect(page.getByTestId('decimal-2')).toHaveText('0.75');
  await expect(toTime.getByTestId('error-summary')).toContainText('Enter decimal hours.');
  await expect(toDecimal.getByTestId('error-summary')).toHaveCount(0);
});

test('the reference table is in the HTML and agrees with the converter', async ({ page }) => {
  const table = page.getByRole('table');
  await expect(table.getByRole('row', { name: /^15 0\.25 0\.2500 Exact$/ })).toBeVisible();
  await expect(table.getByRole('row', { name: /^20 0\.33 0\.3333 Rounded$/ })).toBeVisible();
  await expect(table.getByRole('row', { name: /^1 0\.02 0\.0167 Rounded$/ })).toBeVisible();
  await expect(table.getByRole('row', { name: /^60 1\.00 1\.0000 Exact$/ })).toBeVisible();
});
