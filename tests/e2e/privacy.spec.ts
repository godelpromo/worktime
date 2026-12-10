import { expect, test, type Page, type Request } from '@playwright/test';
import { ALL_PATHS, calculateButton, openTool, switchTo24Hour, typeTime } from './helpers';

/** Values typed during the test. None of them may appear in any request or address. */
const SENTINELS = ['Zebra Quartz', '07:13', '19:47', '0713', '1947', '0.4321', '2031-05-06'];

function watchRequests(page: Page): Request[] {
  const requests: Request[] = [];
  page.on('request', (request) => requests.push(request));
  return requests;
}

function assertNoInputsLeaked(requests: Request[], baseURL: string) {
  const origin = new URL(baseURL).origin;
  for (const request of requests) {
    const url = request.url();
    if (url.startsWith('blob:') || url.startsWith('data:')) continue;
    expect(new URL(url).origin, `unexpected request to ${url}`).toBe(origin);
    expect(request.method(), url).toBe('GET');
    expect(request.postData(), url).toBeNull();
    const decoded = decodeURIComponent(url);
    for (const sentinel of SENTINELS) {
      expect(decoded.includes(sentinel), `${sentinel} found in ${url}`).toBe(false);
    }
    expect(new URL(url).search, url).toBe('');
  }
}

test('using the single-shift tools sends nothing: no third-party requests, no inputs in requests or addresses', async ({
  page,
  context,
  baseURL,
}) => {
  const requests = watchRequests(page);

  await openTool(page, '/work-hours-calculator/');
  await switchTo24Hour(page);
  await typeTime(page, 'Start time', '07:13');
  await typeTime(page, 'End time', '19:47');
  await page.getByLabel('Unpaid break (minutes)').fill('41');
  await calculateButton(page).click();
  await expect(page.getByTestId('net-duration')).toHaveText('11:53');
  expect(page.url()).toBe(`${baseURL}/work-hours-calculator/`);

  await openTool(page, '/clock-out-calculator/');
  await typeTime(page, 'Start time', '0713');
  await calculateButton(page).click();
  await expect(page.getByTestId('clock-out-time')).toHaveText('15:13');
  expect(page.url()).toBe(`${baseURL}/clock-out-calculator/`);

  await openTool(page, '/decimal-hours-converter/');
  const toTime = page.getByRole('region', { name: 'Decimal hours to hours and minutes' });
  await toTime.getByLabel('Decimal hours').fill('0.4321');
  await toTime.getByRole('button', { name: 'Convert to h:mm' }).click();
  await expect(page.getByTestId('time-value')).toHaveText('0:26');

  // Validation errors are not reported anywhere either.
  await toTime.getByLabel('Decimal hours').fill('Zebra Quartz');
  await toTime.getByRole('button', { name: 'Convert to h:mm' }).click();
  await expect(toTime.getByTestId('error-summary')).toBeVisible();

  assertNoInputsLeaked(requests, baseURL!);
  expect(await context.cookies()).toEqual([]);
  // Only the entry-format preference is kept, and it holds no input.
  expect(await page.evaluate(() => ({ ...window.localStorage }))).toEqual({ 'wtt.time-format': '24h' });
  expect(await page.evaluate(() => window.sessionStorage.length)).toBe(0);
});

test('the timecard keeps names, dates and times in the browser, including on export', async ({ page, context, baseURL }) => {
  const requests = watchRequests(page);
  await openTool(page, '/biweekly-timecard-calculator/');
  await page.getByLabel('Period start date').fill('2031-05-06');
  await page.getByLabel('Name (optional)').fill('Zebra Quartz');
  await switchTo24Hour(page);
  const firstDay = page.getByRole('group', { name: 'Tue, May 6, 2031', exact: true });
  await firstDay.getByRole('textbox', { name: 'Start', exact: true }).fill('07:13');
  await firstDay.getByRole('textbox', { name: 'End', exact: true }).fill('19:47');
  await calculateButton(page).click();
  await expect(page.getByTestId('period-total')).toHaveText('12:34');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download CSV' }).click(),
  ]);
  // The file is built in the page, not fetched from a server.
  expect(download.url().startsWith('blob:')).toBe(true);

  await page.getByLabel('Remember this timesheet on this device').check();
  await expect(page.getByTestId('storage-status')).toHaveText('Saved on this device.');

  assertNoInputsLeaked(requests, baseURL!);
  expect(page.url()).toBe(`${baseURL}/biweekly-timecard-calculator/`);
  expect(await context.cookies()).toEqual([]);
});

test('no advertising or analytics code is present while the ad flag is off', async ({ request }) => {
  for (const path of ALL_PATHS) {
    const html = await (await request.get(path)).text();
    expect(html, path).not.toMatch(/googlesyndication|adsbygoogle|doubleclick|google-analytics|googletagmanager|gtag\(/i);
    expect(html, path).not.toContain('class="ad-slot');
    for (const src of html.matchAll(/<script[^>]+src="([^"]+)"/g)) {
      expect(src[1]!.startsWith('/'), `${path} loads ${src[1]}`).toBe(true);
    }
  }
});

test('the tools need nothing from any other host', async ({ page }) => {
  // Every request to another host is refused and counted. This build has no ads or
  // analytics, so there should be none, and the calculator must work regardless.
  const blocked: string[] = [];
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => {
      blocked.push(route.request().url());
      return route.abort();
    },
  );
  await openTool(page, '/work-hours-calculator/');
  await typeTime(page, 'Start time', '9am');
  await typeTime(page, 'End time', '5pm');
  await calculateButton(page).click();
  await expect(page.getByTestId('net-duration')).toHaveText('8:00');
  expect(blocked).toEqual([]);
});
