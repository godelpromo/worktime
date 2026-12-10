import { expect, test, type Page } from '@playwright/test';
import { calculateButton, openTool } from './helpers';

async function fillRow(page: Page, number: number, sign: '+' | '-', hours: string, minutes: string) {
  const row = page.getByRole('group', { name: `Duration ${number}`, exact: true });
  await row.getByRole('radio', { name: sign === '+' ? 'Add' : 'Subtract' }).check();
  await row.getByLabel('Hours').fill(hours);
  await row.getByLabel('Minutes').fill(minutes);
}

test.beforeEach(async ({ page }) => {
  await openTool(page, '/time-duration-calculator/');
});

test('7:45 + 8:30 - 0:15 = 16:00', async ({ page }) => {
  await fillRow(page, 1, '+', '7', '45');
  await fillRow(page, 2, '+', '8', '30');
  await page.getByRole('button', { name: 'Add a duration' }).click();
  await fillRow(page, 3, '-', '0', '15');
  await calculateButton(page).click();

  await expect(page.getByTestId('total-duration')).toHaveText('16:00');
  await expect(page.getByTestId('total-minutes')).toHaveText('960');
  await expect(page.getByTestId('total-decimal')).toHaveText('16.00');
  await expect(page.getByTestId('result').getByText('Total: 975 − 15 = 960 minutes, which is 16:00.')).toBeVisible();
});

test('0:15 - 0:30 = -0:15, a negative total', async ({ page }) => {
  await fillRow(page, 1, '+', '', '15');
  await fillRow(page, 2, '-', '', '30');
  await calculateButton(page).click();
  await expect(page.getByTestId('total-duration')).toHaveText('−0:15');
  await expect(page.getByTestId('total-minutes')).toHaveText('−15');
  await expect(page.getByTestId('total-decimal')).toHaveText('−0.25');
});

test('durations may exceed 24 hours and minutes may exceed 59', async ({ page }) => {
  await fillRow(page, 1, '+', '27', '15');
  await fillRow(page, 2, '+', '', '90');
  await calculateButton(page).click();
  await expect(page.getByTestId('total-duration')).toHaveText('28:45');
  await expect(page.getByTestId('total-decimal')).toHaveText('28.75');
});

test('rows can be added and removed, and blank rows are ignored', async ({ page }) => {
  await fillRow(page, 1, '+', '1', '');
  await calculateButton(page).click();
  await expect(page.getByTestId('total-duration')).toHaveText('1:00');

  await page.getByRole('button', { name: 'Add a duration' }).click();
  await expect(page.getByRole('group', { name: 'Duration 3', exact: true }).getByLabel('Hours')).toBeFocused();
  await fillRow(page, 3, '+', '2', '30');
  await expect(page.getByTestId('total-duration')).toHaveText('3:30');

  await page.getByRole('button', { name: 'Remove duration 1' }).click();
  await expect(page.getByTestId('total-duration')).toHaveText('2:30');
  await expect(page.getByRole('group', { name: /^Duration \d+$/ })).toHaveCount(2);
});

test('invalid rows are reported by number and nothing is totalled', async ({ page }) => {
  await fillRow(page, 1, '+', '1.5', '');
  await fillRow(page, 2, '+', '2', '');
  await calculateButton(page).click();
  await expect(page.getByTestId('error-summary')).toContainText('Duration 1: Hours and minutes must be whole numbers, zero or more.');
  await expect(page.getByTestId('result')).toHaveCount(0);
});

test('an empty list asks for at least one duration', async ({ page }) => {
  await calculateButton(page).click();
  await expect(page.getByTestId('error-summary')).toContainText('Enter at least one duration.');
});

test('Reset returns to two blank rows', async ({ page }) => {
  await fillRow(page, 1, '+', '5', '');
  await page.getByRole('button', { name: 'Add a duration' }).click();
  await page.getByRole('button', { name: 'Add a duration' }).click();
  await calculateButton(page).click();
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByRole('group', { name: /^Duration \d+$/ })).toHaveCount(2);
  await expect(page.getByRole('group', { name: 'Duration 1', exact: true }).getByLabel('Hours')).toHaveValue('');
  await expect(page.getByTestId('result')).toHaveCount(0);
});

test('the list stops at the documented 100-row limit', async ({ page }) => {
  const add = page.getByRole('button', { name: 'Add a duration' });
  for (let i = 0; i < 98; i += 1) await add.click();
  await expect(page.getByRole('group', { name: /^Duration \d+$/ })).toHaveCount(100);
  await expect(add).toBeDisabled();
  await expect(page.getByText('You have reached the 100-row limit.')).toBeVisible();
});
