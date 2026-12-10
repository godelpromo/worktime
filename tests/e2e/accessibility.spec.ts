import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ALL_PATHS, calculateButton, openTool, switchTo24Hour, typeTime } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectNoViolations(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.map((node) => node.target.join(' ')).slice(0, 5),
  }));
  expect(summary, `${label}: ${JSON.stringify(summary, null, 2)}`).toEqual([]);
}

for (const path of ALL_PATHS) {
  test(`no automated WCAG A/AA findings on ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'networkidle' });
    await expectNoViolations(page, path);
  });
}

test('no findings on the 404 page', async ({ page }) => {
  await page.goto('/no-such-page/');
  await expectNoViolations(page, '404');
});

test('no findings with a work-hours result, in 24-hour mode with several breaks', async ({ page }) => {
  await openTool(page, '/work-hours-calculator/');
  await switchTo24Hour(page);
  await typeTime(page, 'Start time', '22:00');
  await typeTime(page, 'End time', '06:30');
  await page.getByLabel('Ends the next day').check();
  await page.getByRole('button', { name: 'Add another break' }).click();
  await page.getByLabel('Unpaid break 1 (minutes)').fill('15');
  await page.getByLabel('Unpaid break 2 (minutes)').fill('15');
  await calculateButton(page).click();
  await expect(page.getByTestId('result')).toBeVisible();
  await expectNoViolations(page, 'work-hours result');
});

test('no findings with work-hours errors, and each error is tied to its field', async ({ page }) => {
  await openTool(page, '/work-hours-calculator/');
  await page.getByRole('textbox', { name: 'Start time', exact: true }).fill('25:00');
  await page.getByLabel('Unpaid break (minutes)').fill('abc');
  await calculateButton(page).click();
  const summary = page.getByTestId('error-summary');
  await expect(summary).toBeFocused();
  await expectNoViolations(page, 'work-hours errors');
  // Focus reads the summary once: it has a name and a description, and is not a live region
  // that would be read again each time a correction changes it.
  await expect(summary).toHaveRole('group');
  await expect(summary).toHaveAccessibleName(/^Check \d+ fields$/);
  await expect(summary).toHaveAccessibleDescription(/Enter an end time\./);
  await expect(page.locator('[role="alert"], [aria-live="assertive"]')).toHaveCount(0);

  const start = page.getByRole('textbox', { name: 'Start time', exact: true });
  await expect(start).toHaveAttribute('aria-invalid', 'true');
  await expect(start).toHaveAccessibleDescription(/In 12-hour entry the hour must be from 1 to 12/);
  const end = page.getByRole('textbox', { name: 'End time', exact: true });
  await expect(end).toHaveAccessibleDescription(/Enter an end time\./);

  // The summary links move focus to the field.
  await summary.getByRole('link', { name: 'Enter an end time.' }).click();
  await expect(end).toBeFocused();
});

test('no findings on the overnight, clock-out, converter and duration tools with results', async ({ page }) => {
  await openTool(page, '/overnight-shift-calculator/');
  await typeTime(page, 'Start time', '10pm');
  await typeTime(page, 'End time', '6:30am');
  await calculateButton(page).click();
  await expect(page.getByTestId('result')).toBeVisible();
  await expectNoViolations(page, 'overnight result');

  await openTool(page, '/clock-out-calculator/');
  await typeTime(page, 'Start time', '10pm');
  await calculateButton(page).click();
  await expect(page.getByTestId('result')).toBeVisible();
  await expectNoViolations(page, 'clock-out result');

  await openTool(page, '/decimal-hours-converter/');
  const toDecimal = page.getByRole('region', { name: 'Hours and minutes to decimal hours' });
  await toDecimal.getByLabel('Minutes').fill('20');
  await toDecimal.getByRole('button', { name: 'Convert to decimal' }).click();
  const toTime = page.getByRole('region', { name: 'Decimal hours to hours and minutes' });
  await toTime.getByLabel('Decimal hours').fill('1,5');
  await toTime.getByRole('button', { name: 'Convert to h:mm' }).click();
  await expect(toTime.getByTestId('error-summary')).toBeVisible();
  await expectNoViolations(page, 'converter result and error');

  await openTool(page, '/time-duration-calculator/');
  const first = page.getByRole('group', { name: 'Duration 1', exact: true });
  await first.getByLabel('Hours').fill('7');
  await first.getByLabel('Minutes').fill('45');
  await page.getByRole('group', { name: 'Duration 2', exact: true }).getByLabel('Hours').fill('x');
  await calculateButton(page).click();
  await expect(page.getByTestId('error-summary')).toBeVisible();
  await expectNoViolations(page, 'duration error');
  await page.getByRole('group', { name: 'Duration 2', exact: true }).getByLabel('Hours').fill('8');
  await calculateButton(page).click();
  await expect(page.getByTestId('result')).toBeVisible();
  await expectNoViolations(page, 'duration result');
});

test('no findings on the timecard with totals, with errors, and with the reset dialog open', async ({ page }) => {
  await openTool(page, '/biweekly-timecard-calculator/');
  await page.getByLabel('Period start date').fill('2026-12-14');
  await switchTo24Hour(page);
  const monday = page.getByRole('group', { name: 'Mon, Dec 14, 2026', exact: true });
  await monday.getByRole('textbox', { name: 'Start', exact: true }).fill('09:00');
  await monday.getByRole('textbox', { name: 'End', exact: true }).fill('17:00');
  await monday.getByLabel('Unpaid break').fill('30');
  await calculateButton(page).click();
  await expect(page.getByTestId('period-total')).toHaveText('7:30');
  await expectNoViolations(page, 'timecard totals');

  const tuesday = page.getByRole('group', { name: 'Tue, Dec 15, 2026', exact: true });
  await tuesday.getByRole('textbox', { name: 'End', exact: true }).fill('17:00');
  await tuesday.getByLabel('Unpaid break').fill('abc');
  await calculateButton(page).click();
  await expect(page.getByTestId('error-summary')).toBeFocused();
  await expectNoViolations(page, 'timecard errors');
  await expect(tuesday.getByRole('textbox', { name: 'Start', exact: true })).toHaveAccessibleDescription(/Enter a start time/);

  await page.getByRole('button', { name: 'Reset' }).click();
  const dialog = page.getByRole('dialog', { name: 'Discard this timesheet?' });
  await expect(dialog).toBeVisible();
  await expectNoViolations(page, 'timecard reset dialog');
  // Focus starts on the safe choice, so Enter straight after Reset discards nothing.
  await expect(dialog.getByRole('button', { name: 'Keep editing' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(monday.getByRole('textbox', { name: 'Start', exact: true })).toHaveValue('09:00');
  await expect(page.getByRole('button', { name: 'Reset' })).toBeFocused();

  // Escape also closes it without discarding, and focus returns to Reset.
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(monday.getByRole('textbox', { name: 'Start', exact: true })).toHaveValue('09:00');
  await expect(page.getByRole('button', { name: 'Reset' })).toBeFocused();
});

test('the timecard can be filled in and calculated with the keyboard alone', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Hardware keyboard flow.');
  await openTool(page, '/biweekly-timecard-calculator/');
  await page.getByLabel('Period start date').fill('2026-12-14');
  await switchTo24Hour(page);
  const monday = page.getByRole('group', { name: 'Mon, Dec 14, 2026', exact: true });
  await monday.getByRole('textbox', { name: 'Start', exact: true }).focus();
  await page.keyboard.type('0900');
  await page.keyboard.press('Tab');
  await expect(monday.getByRole('textbox', { name: 'End', exact: true })).toBeFocused();
  await page.keyboard.type('1730');
  await page.keyboard.press('Tab');
  await expect(monday.getByLabel('Next day')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(monday.getByLabel('Unpaid break')).toBeFocused();
  await page.keyboard.type('30');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('period-total')).toHaveText('8:00');
  await expect(monday.getByRole('textbox', { name: 'Start', exact: true })).toHaveValue('09:00');
});

test('pages reflow at 320 CSS pixels and at 200% text size without sideways scrolling', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Uses its own viewport.');
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ALL_PATHS) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${path} at 320px`).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({ width: 640, height: 800 });
  for (const path of ALL_PATHS) {
    await page.goto(path);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${path} at 200% text`).toBeLessThanOrEqual(1);
  }
});

test('interactive controls meet the 44 by 44 pixel touch target size on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Phone viewport only.');
  await openTool(page, '/biweekly-timecard-calculator/');
  const small = await page.evaluate(() => {
    const found: string[] = [];
    const controls = document.querySelectorAll<HTMLElement>('main button, main input, main select, main .segmented label, main label.check');
    for (const control of controls) {
      // Radios and checkboxes are sized by their label.
      if (control instanceof HTMLInputElement && (control.type === 'radio' || control.type === 'checkbox')) continue;
      const box = control.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      if (box.height < 43.5 || box.width < 43.5) found.push(`${control.tagName} ${control.textContent?.trim().slice(0, 20)} ${Math.round(box.width)}x${Math.round(box.height)}`);
    }
    return found;
  });
  expect(small).toEqual([]);
});

test.describe('Windows High Contrast (forced colors)', () => {
  test.use({ forcedColors: 'active' });

  test('the selected AM/PM option keeps a highlight that forced colors do not remove', async ({ page }) => {
    await openTool(page, '/work-hours-calculator/');
    const group = page.getByRole('group', { name: 'Start time: AM or PM' });
    await group.getByRole('radio', { name: 'PM' }).check();
    // Forced colors replace ordinary backgrounds when the page is painted, which computed
    // styles do not show. The selected option therefore opts out and uses system colors.
    const style = (name: string) =>
      group.locator('label', { hasText: name }).evaluate((element) => {
        const computed = getComputedStyle(element);
        return { adjust: computed.forcedColorAdjust, background: computed.backgroundColor };
      });
    const selected = await style('PM');
    const other = await style('AM');
    expect(selected.adjust).toBe('none');
    expect(other.adjust).toBe('auto');
    expect(selected.background).not.toBe(other.background);
  });
});

test('removing a break at the 10-break limit keeps keyboard focus in the list', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Hardware keyboard flow.');
  await openTool(page, '/work-hours-calculator/');
  const add = page.getByRole('button', { name: 'Add another break' });
  for (let count = 1; count < 10; count += 1) await add.click();
  await expect(add).toHaveCount(0);
  await page.getByRole('button', { name: 'Remove break 10' }).click();
  await expect(page.getByRole('button', { name: 'Add another break' })).toBeFocused();
});

test('a repeated Calculate with the same result is announced again', async ({ page }) => {
  await openTool(page, '/work-hours-calculator/');
  await typeTime(page, 'Start time', '9am');
  await typeTime(page, 'End time', '5pm');
  const regions = page.getByTestId('announcer');
  await expect(regions).toHaveCount(2);
  await calculateButton(page).click();
  await expect(regions.nth(0)).toHaveText(/Net hours 8:00/);
  await expect(regions.nth(1)).toHaveText('');
  await calculateButton(page).click();
  await expect(regions.nth(0)).toHaveText('');
  await expect(regions.nth(1)).toHaveText(/Net hours 8:00/);
});
