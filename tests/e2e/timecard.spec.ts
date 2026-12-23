import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { calculateButton, expectNoHorizontalScroll, openTool, switchTo24Hour } from './helpers';

const PATH = '/biweekly-timecard-calculator/';
const DRAFT_KEY = 'wtt.timecard-draft';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Expected label for a day of the period that starts Monday 2026-12-14. */
function label(dayIndex: number): string {
  const date = new Date(Date.UTC(2026, 11, 14 + dayIndex));
  return `${WEEKDAYS[date.getUTCDay()]}, ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

function day(page: Page, dayIndex: number): Locator {
  return page.getByRole('group', { name: label(dayIndex), exact: true });
}

async function fillDay(page: Page, dayIndex: number, start: string, end: string, breakText = '', nextDay = false) {
  const row = day(page, dayIndex);
  await row.getByRole('textbox', { name: 'Start', exact: true }).fill(start);
  await row.getByRole('textbox', { name: 'End', exact: true }).fill(end);
  if (breakText !== '') await row.getByLabel('Unpaid break').fill(breakText);
  if (nextDay) await row.getByLabel('Next day').check();
}

async function openTimecard(page: Page) {
  await openTool(page, PATH);
  await page.getByLabel('Period start date').fill('2026-12-14');
  await expect(page.getByTestId('date-0')).toHaveText('Mon, Dec 14, 2026');
}

async function fillTenDays(page: Page) {
  await switchTo24Hour(page);
  for (const index of [0, 1, 2, 3, 4, 7, 8, 9, 10, 11]) {
    await fillDay(page, index, '0900', '1700', '30');
  }
}

function parseCsv(csv: string): string[][] {
  return csv
    .replace(/^﻿/, '')
    .trimEnd()
    .split('\r\n')
    .map((line) => line.slice(1, -1).split('","').map((cell) => cell.replace(/""/g, '"')));
}

test.describe('calculation', () => {
  test.beforeEach(async ({ page }) => {
    await openTimecard(page);
  });

  test('ten days of 7:30 total 75:00 and 75.00 decimal hours, with two weekly subtotals', async ({ page }) => {
    await fillTenDays(page);
    await calculateButton(page).click();

    await expect(page.getByTestId('period-total')).toHaveText('75:00');
    await expect(page.getByTestId('period-decimal')).toHaveText('75.00');
    await expect(page.getByTestId('period-minutes')).toHaveText('4500');
    await expect(page.getByTestId('week-1-total')).toHaveText('37:30 · 37.50 h');
    await expect(page.getByTestId('week-2-total')).toHaveText('37:30 · 37.50 h');
    await expect(page.getByTestId('day-total-0')).toHaveText('7:307.50 h');
    await expect(page.getByTestId('day-total-5')).toContainText('not worked');
    await expect(page.getByTestId('date-13')).toHaveText('Sun, Dec 27, 2026');
  });

  test('two separate one-minute rows total 0:02 and 0.03 decimal hours, not 0.04', async ({ page }) => {
    await switchTo24Hour(page);
    await fillDay(page, 0, '09:00', '09:01');
    await fillDay(page, 1, '09:00', '09:01');
    await calculateButton(page).click();

    await expect(page.getByTestId('day-total-0')).toContainText('0.02 h');
    await expect(page.getByTestId('day-total-1')).toContainText('0.02 h');
    await expect(page.getByTestId('period-total')).toHaveText('0:02');
    await expect(page.getByTestId('period-decimal')).toHaveText('0.03');

    await page.getByLabel('Show four decimal places').check();
    await expect(page.getByTestId('period-decimal')).toHaveText('0.0333');
    await expect(page.getByTestId('period-minutes')).toHaveText('2');
  });

  test('a missing start time with an entered end time is an incomplete-row error with no period total', async ({ page }) => {
    await switchTo24Hour(page);
    await fillDay(page, 0, '09:00', '17:00');
    await day(page, 1).getByRole('textbox', { name: 'End', exact: true }).fill('17:00');
    await calculateButton(page).click();

    const summary = page.getByTestId('error-summary');
    await expect(summary).toBeFocused();
    await expect(summary).toContainText('Tue, Dec 15, 2026: Enter a start time, or clear the rest of this day.');
    await expect(day(page, 1).getByRole('textbox', { name: 'Start', exact: true })).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByTestId('result')).toHaveCount(0);
    await expect(page.getByTestId('period-total')).toHaveCount(0);
    await expect(page.getByText('No period total yet')).toBeVisible();
    await expect(page.getByTestId('week-1-total')).toHaveText('—');
    // The valid day keeps its own total; the incomplete one is labeled.
    await expect(page.getByTestId('day-total-0')).toContainText('8:00');
    await expect(page.getByTestId('day-total-1')).toContainText('incomplete');

    await day(page, 1).getByRole('textbox', { name: 'Start', exact: true }).fill('09:00');
    await calculateButton(page).click();
    await expect(page.getByTestId('period-total')).toHaveText('16:00');
  });

  test('an overnight row needs the next-day box and is then counted on its start day', async ({ page }) => {
    await switchTo24Hour(page);
    await fillDay(page, 4, '22:00', '06:30', '30');
    await calculateButton(page).click();
    await expect(page.getByTestId('error-summary')).toContainText('Fri, Dec 18, 2026: The end time is earlier than the start time');

    await day(page, 4).getByLabel('Next day').check();
    await calculateButton(page).click();
    await expect(page.getByTestId('day-total-4')).toContainText('8:00');
    await expect(page.getByTestId('week-1-total')).toContainText('8:00');
    await expect(page.getByTestId('period-total')).toHaveText('8:00');
  });

  test('12-hour entry works with typed suffixes and the AM/PM controls', async ({ page }) => {
    const row = day(page, 0);
    await row.getByRole('textbox', { name: 'Start', exact: true }).fill('9a');
    await row.getByRole('textbox', { name: 'End', exact: true }).fill('530');
    await row.getByRole('group', { name: 'End: AM or PM' }).getByRole('radio', { name: 'PM' }).check();
    await row.getByLabel('Unpaid break').fill('0:30');
    await calculateButton(page).click();
    await expect(page.getByTestId('day-total-0')).toContainText('8:00');
    await expect(row.getByRole('textbox', { name: 'Start', exact: true })).toHaveValue('9:00');
  });

  test('after a total, breaking a row removes the total instead of leaving it stale', async ({ page }) => {
    await switchTo24Hour(page);
    await fillDay(page, 0, '09:00', '17:00');
    await calculateButton(page).click();
    await expect(page.getByTestId('period-total')).toHaveText('8:00');

    await day(page, 0).getByRole('textbox', { name: 'End', exact: true }).fill('');
    await expect(page.getByTestId('period-total')).toHaveCount(0);
    await expect(page.getByTestId('result-stale')).toBeVisible();
    await expect(page.getByTestId('day-total-0')).toContainText('incomplete');
  });

  test('changing the period start relabels all 14 days across a year boundary', async ({ page }) => {
    await page.getByLabel('Period start date').fill('2026-12-25');
    await expect(page.getByTestId('date-0')).toHaveText('Fri, Dec 25, 2026');
    await expect(page.getByTestId('date-7')).toHaveText('Fri, Jan 1, 2027');
    await expect(page.getByTestId('date-13')).toHaveText('Thu, Jan 7, 2027');
  });

  test('a cleared period start is reported and the rows fall back to day numbers', async ({ page }) => {
    await page.getByLabel('Period start date').fill('');
    await expect(page.getByTestId('date-0')).toHaveText('Day 1');
    await calculateButton(page).click();
    await expect(page.getByTestId('error-summary')).toContainText('Period start: Choose a valid period start date.');
  });

  test('the layout does not scroll sideways for data entry', async ({ page }) => {
    await fillTenDays(page);
    await calculateButton(page).click();
    await expectNoHorizontalScroll(page);
  });
});

test.describe('reset', () => {
  test('asks before discarding a populated timesheet', async ({ page }) => {
    await openTimecard(page);
    await switchTo24Hour(page);
    await page.getByLabel('Name (optional)').fill('Alex Morgan');
    await fillDay(page, 0, '09:00', '17:00');
    await calculateButton(page).click();

    await page.getByRole('button', { name: 'Reset' }).click();
    const dialog = page.getByRole('dialog', { name: 'Discard this timesheet?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Keep editing' }).click();
    await expect(dialog).toBeHidden();
    await expect(day(page, 0).getByRole('textbox', { name: 'Start', exact: true })).toHaveValue('09:00');

    await page.getByRole('button', { name: 'Reset' }).click();
    await dialog.getByRole('button', { name: 'Discard timesheet' }).click();
    await expect(day(page, 0).getByRole('textbox', { name: 'Start', exact: true })).toHaveValue('');
    await expect(page.getByLabel('Name (optional)')).toHaveValue('');
    await expect(page.getByTestId('period-total')).toHaveCount(0);
    await expect(page.getByLabel('Period start date')).toHaveValue('2026-12-14');
  });

  test('does not ask when there is nothing to lose', async ({ page }) => {
    await openTimecard(page);
    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  });
});

test.describe('CSV and print', () => {
  test('the CSV has the same figures as the screen, with exact minutes', async ({ page }) => {
    await openTimecard(page);
    await fillTenDays(page);
    await page.getByLabel('Name (optional)').fill('=SUM(A1), "Alex"');
    await fillDay(page, 5, '22:00', '06:30', '0:30', true);
    await calculateButton(page).click();
    const shownTotal = await page.getByTestId('period-total').innerText();
    const shownDecimal = await page.getByTestId('period-decimal').innerText();
    const shownMinutes = await page.getByTestId('period-minutes').innerText();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download CSV' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('timesheet-2026-12-14.csv');
    const raw = await readFile(await download.path(), 'utf8');
    expect(raw.startsWith('﻿')).toBe(true);
    const records = parseCsv(raw);

    expect(records).toHaveLength(18);
    expect(records[0]).toEqual([
      'date', 'weekday', 'start', 'end', 'end_day_offset', 'unpaid_break_minutes', 'net_minutes', 'net_h_mm', 'decimal_hours', 'name',
    ]);
    expect(records[1]).toEqual(['2026-12-14', 'Mon', '09:00', '17:00', '0', '30', '450', '7:30', '7.50', '\'=SUM(A1), "Alex"']);
    expect(records[6]).toEqual(['2026-12-19', 'Sat', '22:00', '06:30', '1', '30', '480', '8:00', '8.00', '\'=SUM(A1), "Alex"']);
    expect(records[7]!.slice(0, 9)).toEqual(['2026-12-20', 'Sun', '', '', '', '', '0', '0:00', '0.00']);
    const total = records[17]!;
    expect(total[0]).toBe('Period total');
    expect(total[6]).toBe(shownMinutes);
    expect(total[7]).toBe(shownTotal);
    expect(total[8]).toBe(shownDecimal);
    expect(shownTotal).toBe('83:00');
    await expect(page.getByTestId('export-status')).toHaveText('CSV download started.');
  });

  test('the CSV keeps the unrounded total for two one-minute rows', async ({ page }) => {
    await openTimecard(page);
    await switchTo24Hour(page);
    await fillDay(page, 0, '09:00', '09:01');
    await fillDay(page, 1, '09:00', '09:01');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download CSV' }).click(),
    ]);
    const records = parseCsv(await readFile(await download.path(), 'utf8'));
    expect(records[1]![8]).toBe('0.02');
    expect(records[2]![8]).toBe('0.02');
    expect(records[17]!.slice(6, 9)).toEqual(['2', '0:02', '0.03']);
  });

  test('CSV and print are refused while a day is incomplete', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { printCalls: number }).printCalls = 0;
      window.print = () => {
        (window as unknown as { printCalls: number }).printCalls += 1;
      };
    });
    await openTimecard(page);
    await switchTo24Hour(page);
    await day(page, 0).getByRole('textbox', { name: 'Start', exact: true }).fill('09:00');

    let downloads = 0;
    page.on('download', () => {
      downloads += 1;
    });
    await page.getByRole('button', { name: 'Download CSV' }).click();
    await expect(page.getByTestId('error-summary')).toContainText('Enter an end time');
    await page.getByRole('button', { name: 'Print or save as PDF' }).click();
    await expect(page.getByTestId('error-summary')).toBeFocused();
    // Printing is scheduled on the next animation frame, so wait two frames before checking it never ran.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(downloads).toBe(0);
    expect(await page.evaluate(() => (window as unknown as { printCalls: number }).printCalls)).toBe(0);
  });

  test('printing shows only the timesheet, with the same totals as the screen', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { printCalls: number }).printCalls = 0;
      window.print = () => {
        (window as unknown as { printCalls: number }).printCalls += 1;
      };
    });
    await openTimecard(page);
    await fillTenDays(page);
    await fillDay(page, 5, '22:00', '06:30', '30', true);
    await page.getByLabel('Name (optional)').fill('Alex Morgan');
    await page.getByRole('button', { name: 'Print or save as PDF' }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { printCalls: number }).printCalls)).toBe(1);
    const shownTotal = await page.getByTestId('period-total').innerText();
    const shownDecimal = await page.getByTestId('period-decimal').innerText();

    // On screen the print sheet is hidden.
    await expect(page.getByTestId('print-sheet')).toBeHidden();

    await page.emulateMedia({ media: 'print' });
    const sheet = page.getByTestId('print-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText('Name: Alex Morgan');
    await expect(sheet).toContainText('Period: Mon, Dec 14, 2026 to Sun, Dec 27, 2026');
    await expect(page.getByTestId('print-total')).toHaveText(shownTotal);
    await expect(page.getByTestId('print-decimal')).toHaveText(shownDecimal);
    await expect(sheet.getByRole('row', { name: /Sat, Dec 19, 2026 22:00 06:30 \(next day\) 30 8:00 8\.00/ })).toBeVisible();
    await expect(sheet.getByRole('row')).toHaveCount(1 + 14 + 3);
    await expect(page.getByText(/Calculated with HourTidy/)).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Navigation, controls and explanatory copy are not printed.
    await expect(page.getByRole('banner')).toBeHidden();
    await expect(page.getByRole('contentinfo')).toBeHidden();
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Calculate', exact: true })).toBeHidden();
    await expect(page.getByRole('heading', { name: 'How to use it' })).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Related tools' })).toBeHidden();
  });

  // The widest realistic sheet: every day is an overnight shift, the name is long and four
  // decimal places are shown. Fonts differ between devices, so wider ones are forced too.
  for (const format of ['Letter', 'A4'] as const) {
    for (const entry of ['12-hour', '24-hour'] as const) {
      for (const font of ['the default font', 'DejaVu Sans', 'DejaVu Serif'] as const) {
        test(`a full 14-day period fits on one ${format} page (${entry} entry, ${font})`, async ({ page, browserName, isMobile }) => {
          test.skip(browserName !== 'chromium' || isMobile, 'PDF generation is only available in desktop Chromium.');
          await openTimecard(page);
          if (entry === '24-hour') {
            await switchTo24Hour(page);
            for (let index = 0; index < 14; index += 1) await fillDay(page, index, '22:00', '06:30', '30', true);
          } else {
            for (let index = 0; index < 14; index += 1) await fillDay(page, index, '10:00pm', '6:30am', '30', true);
          }
          await page.getByLabel('Name (optional)').fill('Alexandria Montgomery-Fitzgerald');
          await calculateButton(page).click();
          await expect(page.getByTestId('period-total')).toHaveText('112:00');
          await page.getByLabel('Show four decimal places').check();
          if (font !== 'the default font') await page.addStyleTag({ content: `* { font-family: '${font}' !important; }` });
          const pdf = await page.pdf({ format, printBackground: false });
          const pageCount = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
          expect(pageCount).toBe(1);
        });
      }
    }
  }
});

test.describe('saving on this device', () => {
  test('nothing is stored unless the user opts in', async ({ page }) => {
    await openTimecard(page);
    await day(page, 0).getByRole('textbox', { name: 'Start', exact: true }).fill('9a');
    await day(page, 0).getByRole('textbox', { name: 'End', exact: true }).fill('5p');
    await page.getByLabel('Name (optional)').fill('Alex Morgan');
    await calculateButton(page).click();
    await expect(page.getByTestId('period-total')).toHaveText('8:00');
    expect(await page.evaluate(() => Object.keys(window.localStorage))).toEqual([]);
    await expect(page.getByLabel('Remember this timesheet on this device')).not.toBeChecked();
  });

  test('an opted-in draft is restored on the next visit and can be cleared', async ({ page }) => {
    await openTimecard(page);
    await switchTo24Hour(page);
    await page.getByLabel('Name (optional)').fill('Alex Morgan');
    await fillDay(page, 0, '09:00', '17:30', '30');
    await fillDay(page, 3, '22:00', '06:00', '', true);
    await page.getByLabel('Remember this timesheet on this device').check();
    await expect(page.getByTestId('storage-status')).toHaveText('Saved on this device.');
    const saved = await page.evaluate((key) => JSON.parse(window.localStorage.getItem(key)!), DRAFT_KEY);
    expect(saved.version).toBe(1);
    expect(saved.periodStart).toBe('2026-12-14');
    expect(saved.rows).toHaveLength(14);

    // Later edits are saved too.
    await day(page, 1).getByRole('textbox', { name: 'Start', exact: true }).fill('08:00');
    await day(page, 1).getByRole('textbox', { name: 'End', exact: true }).fill('12:00');
    await expect
      .poll(() => page.evaluate((key) => JSON.parse(window.localStorage.getItem(key)!).rows[1].start.text, DRAFT_KEY))
      .toBe('08:00');

    await page.reload();
    await expect(page.getByTestId('restored-notice')).toContainText('Restored the timesheet saved on this device');
    await expect(page.getByLabel('Period start date')).toHaveValue('2026-12-14');
    await expect(page.getByLabel('Name (optional)')).toHaveValue('Alex Morgan');
    await expect(page.getByRole('radio', { name: '24-hour', exact: true })).toBeChecked();
    await expect(day(page, 0).getByRole('textbox', { name: 'End', exact: true })).toHaveValue('17:30');
    await expect(day(page, 3).getByLabel('Next day')).toBeChecked();
    await expect(page.getByLabel('Remember this timesheet on this device')).toBeChecked();
    await calculateButton(page).click();
    await expect(page.getByTestId('period-total')).toHaveText('20:00');

    await page.getByTestId('restored-notice').getByRole('button', { name: 'Clear saved data' }).click();
    await expect(page.getByTestId('storage-status')).toContainText('Saved data was removed from this device');
    expect(await page.evaluate((key) => window.localStorage.getItem(key), DRAFT_KEY)).toBeNull();
    await expect(page.getByLabel('Remember this timesheet on this device')).not.toBeChecked();
    // What is on screen is untouched.
    await expect(day(page, 0).getByRole('textbox', { name: 'End', exact: true })).toHaveValue('17:30');
  });

  test('turning the option off deletes the saved copy', async ({ page }) => {
    await openTimecard(page);
    await page.getByLabel('Remember this timesheet on this device').check();
    await expect.poll(() => page.evaluate((key) => window.localStorage.getItem(key) !== null, DRAFT_KEY)).toBe(true);
    await page.getByLabel('Remember this timesheet on this device').uncheck();
    expect(await page.evaluate((key) => window.localStorage.getItem(key), DRAFT_KEY)).toBeNull();
  });

  for (const [name, value] of [
    ['corrupted', '{"version":1,"rows":"oops"'],
    ['wrong-shape', JSON.stringify({ version: 1, savedAt: 'x', periodStart: '2026-02-31', mode: '12h', name: '', rows: [] })],
    ['from a newer version', JSON.stringify({ version: 99, something: 'else' })],
  ] as const) {
    test(`a ${name} saved draft is not loaded, does not break the tool, and can be cleared`, async ({ page }) => {
      await page.goto('/about/');
      await page.evaluate(([key, raw]) => window.localStorage.setItem(key!, raw!), [DRAFT_KEY, value]);
      await openTimecard(page);
      await expect(page.getByTestId('corrupt-notice')).toContainText('could not be read');
      await expect(page.getByLabel('Remember this timesheet on this device')).not.toBeChecked();

      await switchTo24Hour(page);
      await fillDay(page, 0, '09:00', '17:00');
      await calculateButton(page).click();
      await expect(page.getByTestId('period-total')).toHaveText('8:00');
      // The unreadable copy is left alone until the user decides.
      expect(await page.evaluate((key) => window.localStorage.getItem(key), DRAFT_KEY)).toBe(value);

      await page.getByTestId('corrupt-notice').getByRole('button', { name: 'Clear saved data' }).click();
      expect(await page.evaluate((key) => window.localStorage.getItem(key), DRAFT_KEY)).toBeNull();
      await expect(page.getByTestId('period-total')).toHaveText('8:00');
    });
  }

  test('blocked storage disables saving but calculations and CSV still work', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException('The operation is insecure.', 'SecurityError');
        },
      });
    });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openTimecard(page);
    await expect(page.getByLabel('Remember this timesheet on this device')).toBeDisabled();
    await expect(page.getByTestId('storage-status')).toContainText('blocking local storage');

    await switchTo24Hour(page);
    await fillDay(page, 0, '09:00', '17:00', '30');
    await calculateButton(page).click();
    await expect(page.getByTestId('period-total')).toHaveText('7:30');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download CSV' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('timesheet-2026-12-14.csv');
    expect(errors).toEqual([]);
  });

  test('entries keep being saved while the start date is blank', async ({ page }) => {
    await openTimecard(page);
    await switchTo24Hour(page);
    await page.getByLabel('Remember this timesheet on this device').check();
    await page.getByLabel('Period start date').fill('');
    // Without a date the days are labelled by number.
    const thirdDay = page.getByRole('group', { name: 'Day 3', exact: true });
    await thirdDay.getByRole('textbox', { name: 'Start', exact: true }).fill('08:00');
    await thirdDay.getByRole('textbox', { name: 'End', exact: true }).fill('16:00');
    await expect
      .poll(() => page.evaluate((key) => JSON.parse(window.localStorage.getItem(key)!).rows[2].end.text, DRAFT_KEY))
      .toBe('16:00');
    expect(await page.evaluate((key) => JSON.parse(window.localStorage.getItem(key)!).periodStart, DRAFT_KEY)).toBe('');
    await expect(page.getByTestId('storage-status')).toHaveText('Saved on this device.');

    await page.reload();
    await expect(page.getByTestId('restored-notice')).toBeVisible();
    await expect(page.getByLabel('Period start date')).toHaveValue('');
    await expect(page.getByTestId('date-2')).toHaveText('Day 3');
    await expect(page.getByRole('group', { name: 'Day 3', exact: true }).getByRole('textbox', { name: 'End', exact: true })).toHaveValue('16:00');
    // The missing date is reported when totals are asked for; nothing was lost.
    await calculateButton(page).click();
    await expect(page.getByTestId('error-summary')).toContainText('Period start: Choose a valid period start date.');
  });

  test('when saving stops working, the earlier copy is removed so stale entries cannot come back', async ({ page }) => {
    await openTimecard(page);
    await switchTo24Hour(page);
    await fillDay(page, 0, '09:00', '17:00');
    await page.getByLabel('Remember this timesheet on this device').check();
    await expect(page.getByTestId('storage-status')).toHaveText('Saved on this device.');
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      };
    });
    await fillDay(page, 1, '10:00', '18:00');
    await expect(page.getByTestId('storage-status')).toContainText('saving was turned off and the earlier saved copy was removed');
    await expect(page.getByLabel('Remember this timesheet on this device')).not.toBeChecked();
    expect(await page.evaluate((key) => window.localStorage.getItem(key), DRAFT_KEY)).toBeNull();

    await page.reload();
    await expect(page.getByTestId('restored-notice')).toHaveCount(0);
    // Without a saved copy the period starts on the current week's Monday, so set the date the row lookup expects.
    await page.locator('astro-island:not([ssr])').first().waitFor({ state: 'attached' });
    await page.getByLabel('Period start date').fill('2026-12-14');
    await expect(day(page, 0).getByRole('textbox', { name: 'Start', exact: true })).toHaveValue('');
  });

  test('Copy totals puts the period figures on the clipboard', async ({ page, context, browserName, isMobile }) => {
    test.skip(browserName !== 'chromium' || isMobile, 'Clipboard permissions are only granted in desktop Chromium.');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openTimecard(page);
    await switchTo24Hour(page);
    await fillTenDays(page);
    await calculateButton(page).click();
    await expect(page.getByTestId('period-total')).toHaveText('75:00');
    await page.getByRole('button', { name: 'Copy totals' }).click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain('75:00');
    expect(copied).toContain('75.00');
    expect(copied).toContain('37:30');
  });

  test('storage that fails on write turns saving off with a message', async ({ page }) => {
    await openTimecard(page);
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      };
    });
    // The save fails at once, so the box unticks itself; a plain click avoids asserting the ticked state.
    await page.getByLabel('Remember this timesheet on this device').click();
    await expect(page.getByTestId('storage-status')).toContainText('could not be saved in this browser');
    await expect(page.getByLabel('Remember this timesheet on this device')).not.toBeChecked();
  });
});

for (const timezoneId of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'America/New_York']) {
  test.describe(`dates in ${timezoneId}`, () => {
    test.use({ timezoneId });

    test('calendar labels do not shift, including across a daylight-saving change', async ({ page }) => {
      await openTool(page, PATH);
      // The default start is a Monday on the device's own calendar.
      await expect(page.getByTestId('date-0')).toHaveText(/^Mon, /);
      await page.getByLabel('Period start date').fill('2026-03-07');
      await expect(page.getByTestId('date-0')).toHaveText('Sat, Mar 7, 2026');
      await expect(page.getByTestId('date-1')).toHaveText('Sun, Mar 8, 2026');
      await expect(page.getByTestId('date-2')).toHaveText('Mon, Mar 9, 2026');
      await expect(page.getByTestId('date-13')).toHaveText('Fri, Mar 20, 2026');
    });
  });
}
