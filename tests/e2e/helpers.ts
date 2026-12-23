import { expect, type Locator, type Page } from '@playwright/test';

export const TOOL_PATHS = [
  '/work-hours-calculator/',
  '/weekly-timesheet-calculator/',
  '/biweekly-timecard-calculator/',
  '/overnight-shift-calculator/',
  '/clock-out-calculator/',
  '/decimal-hours-converter/',
  '/time-duration-calculator/',
] as const;

export const GUIDE_PATHS = [
  '/guides/timesheet-rounding/',
  '/guides/paid-and-unpaid-breaks/',
  '/guides/biweekly-vs-semi-monthly/',
] as const;

export const SUPPORT_PATHS = [
  '/',
  '/printable-timesheets/',
  '/guides/',
  ...GUIDE_PATHS,
  '/how-calculations-work/',
  '/about/',
  '/privacy/',
  '/terms/',
  '/contact/',
] as const;

export const ALL_PATHS = [...SUPPORT_PATHS, ...TOOL_PATHS];

/** Opens a tool page and waits until its calculator island is interactive. */
export async function openTool(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.locator('astro-island:not([ssr])').first().waitFor({ state: 'attached' });
}

export function calculateButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Calculate', exact: true });
}

/** Types a time into a labeled time field. A typed am/pm suffix selects the AM/PM control. */
export async function typeTime(scope: Page | Locator, label: string, value: string): Promise<void> {
  const input = scope.getByRole('textbox', { name: label, exact: true });
  await input.fill(value);
  await input.blur();
}

export async function switchTo24Hour(page: Page): Promise<void> {
  await page.getByRole('radio', { name: '24-hour', exact: true }).check();
}

export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}
