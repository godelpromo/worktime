import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { calculateButton, expectNoHorizontalScroll, openTool, switchTo24Hour } from './helpers';

const PATH = '/weekly-timesheet-calculator/';
const TUESDAY = 'Tue, Dec 22, 2026';

const shift = (page: Page, name: string) => page.getByRole('group', { name, exact: true });

async function fill(page: Page, name: string, start: string, end: string, breakText = '') {
  const row = shift(page, name);
  await row.getByRole('textbox', { name: 'Start', exact: true }).fill(start);
  await row.getByRole('textbox', { name: 'End', exact: true }).fill(end);
  if (breakText) await row.getByLabel('Unpaid break').fill(breakText);
}

async function splitTuesday(page: Page) {
  await page.getByRole('button', { name: `Add a shift on ${TUESDAY}` }).click();
  await fill(page, `${TUESDAY} Shift 1`, '10:30', '14:45');
  await fill(page, `${TUESDAY} Shift 2`, '17:00', '22:20');
}

test.beforeEach(async ({ page }) => {
  await openTool(page, PATH);
  await page.getByLabel('Week start date').fill('2026-12-21');
  await switchTo24Hour(page);
});

test('a split day adds both shifts and leaves out the gap', async ({ page }) => {
  await splitTuesday(page);
  await fill(page, 'Wed, Dec 23, 2026', '16:00', '23:30', '30');
  await calculateButton(page).click();
  await expect(page.getByTestId('shift-total-1-0')).toHaveText('4:154.25 h');
  await expect(page.getByTestId('day-total-1')).toHaveText('9:35 · 9.58 h');
  await expect(page.getByTestId('week-total')).toHaveText('16:35');
  await expect(page.getByTestId('week-minutes')).toHaveText('995');
  await expect(page.getByTestId('shift-count')).toHaveText('3');
});

test('adding a shift moves focus to it, removing one moves focus back, and a day stops at four', async ({ page }) => {
  const add = page.getByRole('button', { name: `Add a shift on ${TUESDAY}` });
  await add.click();
  await expect(shift(page, `${TUESDAY} Shift 2`).getByRole('textbox', { name: 'Start', exact: true })).toBeFocused();
  await page.getByRole('button', { name: `Remove shift 2 on ${TUESDAY}` }).click();
  await expect(add).toBeFocused();
  for (let count = 0; count < 3; count += 1) await add.click();
  const limit = page.getByRole('button', { name: `Limit of 4 shifts reached on ${TUESDAY}` });
  await expect(limit).toHaveAttribute('aria-disabled', 'true');
  await limit.click({ force: true });
  await expect(page.locator('.timecard-day').nth(1).getByRole('group', { name: /Shift \d$/ })).toHaveCount(4);
});

test('an overlap is reported on the later shift, with no totals, until it is fixed', async ({ page }) => {
  await splitTuesday(page);
  const second = shift(page, `${TUESDAY} Shift 2`).getByRole('textbox', { name: 'Start', exact: true });
  await second.fill('14:00');
  await calculateButton(page).click();
  await expect(page.getByTestId('error-summary')).toBeFocused();
  await expect(page.getByTestId('error-summary')).toContainText(`${TUESDAY}, shift 2: This shift starts before an earlier shift`);
  await expect(page.getByTestId('day-total-1')).toHaveText('—');
  await expect(page.getByTestId('week-total')).toHaveCount(0);
  await second.fill('17:00');
  await calculateButton(page).click();
  await expect(page.getByTestId('week-total')).toHaveText('9:35');
});

test('removing a shift keeps the error on a later shift that still needs fixing', async ({ page }) => {
  await splitTuesday(page);
  await page.getByRole('button', { name: `Add a shift on ${TUESDAY}` }).click();
  await shift(page, `${TUESDAY} Shift 3`).getByRole('textbox', { name: 'Start', exact: true }).fill('23:00');
  await calculateButton(page).click();
  await expect(page.getByTestId('error-summary')).toContainText(`${TUESDAY}, shift 3: Enter an end time`);
  await page.getByRole('button', { name: `Remove shift 2 on ${TUESDAY}` }).click();
  await expect(page.getByTestId('error-summary')).toContainText(`${TUESDAY}, shift 2: Enter an end time`);
  await expect(shift(page, `${TUESDAY} Shift 2`).getByRole('textbox', { name: 'End', exact: true })).toHaveAttribute('aria-invalid', 'true');
});

test('the CSV has one row per shift', async ({ page }) => {
  await splitTuesday(page);
  await page.getByLabel('Name (optional)').fill('Sam');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download CSV' }).click()]);
  expect(download.suggestedFilename()).toBe('timesheet-week-2026-12-21.csv');
  const csv = await readFile((await download.path())!, 'utf8');
  expect(csv).toContain('"2026-12-22","Tue","2","17:00","22:20","0","0","320","5:20","5.33","Sam"');
  expect(csv).toContain('"Week total","","","","","","","575","9:35","9.58","Sam"');
});

test('a full week of split shifts prints on one page', async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium' || isMobile, 'page.pdf needs desktop Chromium.');
  test.slow();
  for (let day = 21; day <= 27; day += 1) {
    const label = await page.locator(`#wk-d${day - 21}-s0-label`).innerText();
    const add = page.getByRole('button', { name: `Add a shift on ${label}` });
    for (let extra = 0; extra < 3; extra += 1) await add.click();
    for (let index = 0; index < 4; index += 1) await fill(page, `${label} Shift ${index + 1}`, `${6 + index * 4}:00`, `${8 + index * 4}:00`);
  }
  await calculateButton(page).click();
  await expect(page.getByTestId('week-total')).toHaveText('56:00');
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByTestId('print-total')).toHaveText('56:00');
  for (const format of ['Letter', 'A4']) {
    const pdf = (await page.pdf({ format, preferCSSPageSize: false })).toString('latin1');
    expect(pdf.match(/\/Type\s*\/Page\b/g), format).toHaveLength(1);
  }
});

test('reset asks before discarding, and nothing typed is stored', async ({ page }) => {
  await splitTuesday(page);
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByRole('button', { name: 'Keep editing' })).toBeFocused();
  await page.getByRole('button', { name: 'Discard timesheet' }).click();
  await expect(page.getByRole('group', { name: /Shift 2$/ })).toHaveCount(0);
  expect(await page.evaluate(() => ({ ...window.localStorage }))).toEqual({ 'wtt.time-format': '24h' });
});

test('split shifts with errors have no accessibility findings and do not widen the page', async ({ page }) => {
  await splitTuesday(page);
  await shift(page, `${TUESDAY} Shift 2`).getByRole('textbox', { name: 'Start', exact: true }).fill('14:00');
  await calculateButton(page).click();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
  await expectNoHorizontalScroll(page);
});
