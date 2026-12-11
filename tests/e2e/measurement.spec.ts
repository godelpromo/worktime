import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { calculateButton, openTool, switchTo24Hour, typeTime } from './helpers';

/**
 * These tests run against the measured build (see playwright.config.ts), which is made
 * the way production is, with a made-up Google Analytics property. Every address outside
 * the site is answered by a stub, so nothing reaches Google.
 */
const ID = 'G-TEST00E2E1';
const TAG_URL = `https://www.googletagmanager.com/gtag/js?id=${ID}`;

/** Values typed or shown during the tests. None may appear in anything queued for Google. */
const SENTINELS = ['Zebra Quartz', '07:13', '19:47', '0713', '1947', '0.4321', '11:53', '41'];

/** Answers every off-site request with an empty response and returns the list of their addresses. */
async function stubOffSite(context: BrowserContext, baseURL: string, mode: 'answer' | 'block' = 'answer'): Promise<string[]> {
  const origin = new URL(baseURL).origin;
  const seen: string[] = [];
  await context.route(
    (url) => url.origin !== origin,
    async (route) => {
      seen.push(route.request().url());
      if (mode === 'block') await route.abort();
      else await route.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
    },
  );
  return seen;
}

/** The queue the Google tag reads, as plain arrays. The date in the "js" entry is replaced so it cannot match a sentinel. */
async function queued(page: Page): Promise<unknown[][]> {
  return page.evaluate(() =>
    ((window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? []).map((entry) =>
      Array.from(entry).map((value) => (value instanceof Date ? 'DATE' : value)),
    ),
  );
}

async function hasQueue(page: Page): Promise<boolean> {
  return page.evaluate(() => 'dataLayer' in window);
}

async function calculateAShift(page: Page): Promise<void> {
  await openTool(page, '/work-hours-calculator/');
  await switchTo24Hour(page);
  await typeTime(page, 'Start time', '07:13');
  await typeTime(page, 'End time', '19:47');
  await page.getByLabel('Unpaid break (minutes)').fill('41');
  await calculateButton(page).click();
  await expect(page.getByTestId('net-duration')).toHaveText('11:53');
}

test.describe('an ordinary visitor', () => {
  test('gets the Google tag once, with consent defaults first and advertising features off', async ({ page, context, baseURL }) => {
    const offSite = await stubOffSite(context, baseURL!);
    await openTool(page, '/work-hours-calculator/');

    const queue = await queued(page);
    expect(queue[0]).toEqual([
      'consent',
      'default',
      { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' },
    ]);
    expect(queue[1]?.slice(0, 2)).toEqual(['consent', 'default']);
    expect(queue[1]?.[2]).toMatchObject({ analytics_storage: 'denied', ad_storage: 'denied' });
    expect((queue[1]?.[2] as { region: string[] }).region).toEqual(expect.arrayContaining(['DE', 'GB', 'CH']));
    expect(queue[2]).toEqual(['js', 'DATE']);
    expect(queue[3]).toEqual(['config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false }]);
    expect(queue).toHaveLength(4);
    expect(offSite).toEqual([TAG_URL]);
  });

  test('sends fixed identifiers only: nothing typed, and nothing shown as a result', async ({ page, context, baseURL }) => {
    const offSite = await stubOffSite(context, baseURL!);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await calculateAShift(page);
    await page.getByRole('button', { name: 'Copy result' }).click();
    await expect(page.getByText('Copied.')).toBeVisible();

    const workHours = (await queued(page)).filter((entry) => entry[0] === 'event');
    expect(workHours).toContainEqual(['event', 'tool_used', { tool: 'work-hours' }]);
    expect(workHours.filter((entry) => entry[1] === 'tool_used')).toHaveLength(1);
    expect(workHours).toContainEqual(['event', 'result_copied', { tool: 'work-hours' }]);

    await openTool(page, '/decimal-hours-converter/');
    const toTime = page.getByRole('region', { name: 'Decimal hours to hours and minutes' });
    await toTime.getByLabel('Decimal hours').fill('Zebra Quartz');
    await toTime.getByRole('button', { name: 'Convert to h:mm' }).click();
    await expect(toTime.getByTestId('error-summary')).toBeVisible();
    await toTime.getByLabel('Decimal hours').fill('0.4321');
    await toTime.getByRole('button', { name: 'Convert to h:mm' }).click();
    await expect(page.getByTestId('time-value')).toHaveText('0:26');

    const decimal = (await queued(page)).filter((entry) => entry[0] === 'event');
    const error = decimal.find((entry) => entry[1] === 'validation_error');
    expect(error?.[2]).toEqual({ tool: 'decimal', category: expect.stringMatching(/^[a-z_]+$/) });
    expect(decimal).toContainEqual(['event', 'tool_used', { tool: 'decimal' }]);

    const everything = JSON.stringify([...workHours, ...decimal]);
    for (const sentinel of SENTINELS) expect(everything.includes(sentinel), sentinel).toBe(false);
    for (const entry of [...workHours, ...decimal]) {
      expect(Object.keys(entry[2] as object).every((key) => ['tool', 'format', 'category'].includes(key))).toBe(true);
    }
    // The only off-site request is the tag itself, and page addresses hold no input.
    expect(new Set(offSite)).toEqual(new Set([TAG_URL]));
    expect(page.url()).toBe(`${baseURL}/decimal-hours-converter/`);
  });

  test('can still use every part of a tool when the Google script is blocked', async ({ page, context, baseURL }) => {
    const offSite = await stubOffSite(context, baseURL!, 'block');
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await calculateAShift(page);
    expect(offSite).toEqual([TAG_URL]);
    expect(pageErrors).toEqual([]);
  });
});

test.describe('visitors who are not measured', () => {
  test('a browser that sends Global Privacy Control loads nothing from Google', async ({ page, context, baseURL }) => {
    const offSite = await stubOffSite(context, baseURL!);
    await context.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true, configurable: true });
    });
    await calculateAShift(page);
    expect(offSite).toEqual([]);
    expect(await hasQueue(page)).toBe(false);
    await page.goto('/privacy/');
    await expect(page.getByTestId('measurement-status')).toHaveText(
      'Measurement is off because your browser sends the Global Privacy Control signal.',
    );
    await expect(page.getByTestId('measurement-toggle')).toBeHidden();
  });

  test.describe('in a European time zone', () => {
    test.use({ timezoneId: 'Europe/Berlin' });

    test('nothing is loaded from Google, and the privacy page says so', async ({ page, context, baseURL }) => {
      const offSite = await stubOffSite(context, baseURL!);
      await calculateAShift(page);
      expect(offSite).toEqual([]);
      expect(await hasQueue(page)).toBe(false);
      await page.goto('/privacy/');
      await expect(page.getByTestId('measurement-status')).toHaveText('Measurement is off for visitors in your region.');
      await expect(page.getByTestId('measurement-toggle')).toBeHidden();
    });
  });

  test('turning measurement off on the privacy page stops it at once and on later pages, and it can be turned back on', async ({
    page,
    context,
    baseURL,
  }) => {
    const offSite = await stubOffSite(context, baseURL!);
    await context.addCookies([
      { name: '_ga', value: 'GA1.1.111.222', url: baseURL! },
      { name: '_ga_TEST00E2E1', value: 'GS1.1.333', url: baseURL! },
      { name: 'unrelated', value: 'keep', url: baseURL! },
    ]);
    await page.goto('/privacy/');
    await expect(page.getByTestId('measurement-status')).toHaveText('Measurement is on in this browser.');
    expect(offSite).toEqual([TAG_URL]);

    await page.getByRole('button', { name: 'Turn off measurement in this browser' }).click();
    await expect(page.getByTestId('measurement-status')).toHaveText('Measurement is off in this browser.');
    expect(await page.evaluate((id) => (window as unknown as Record<string, unknown>)[`ga-disable-${id}`], ID)).toBe(true);
    expect(await page.evaluate(() => ({ ...window.localStorage }))).toEqual({ 'wtt.measurement-off': '1' });
    expect((await context.cookies()).map((cookie) => cookie.name)).toEqual(['unrelated']);

    offSite.length = 0;
    await calculateAShift(page);
    expect(offSite).toEqual([]);
    expect(await hasQueue(page)).toBe(false);

    await page.goto('/privacy/');
    await expect(page.getByTestId('measurement-status')).toHaveText('Measurement is off in this browser.');
    await page.getByRole('button', { name: 'Turn measurement back on' }).click();
    await expect(page.getByTestId('measurement-status')).toHaveText('Measurement is on in this browser.');
    expect(await page.evaluate(() => window.localStorage.getItem('wtt.measurement-off'))).toBeNull();
    await page.goto('/about/');
    expect(offSite).toEqual([TAG_URL]);
  });
});

test.describe('what the measured site says about itself', () => {
  test('the privacy page names Google Analytics, its cookies and the choices a visitor has', async ({ page, context, baseURL }) => {
    await stubOffSite(context, baseURL!);
    await page.goto('/privacy/');
    const main = page.locator('main');
    await expect(main).toContainText('The site uses Google Analytics');
    await expect(main).toContainText('_ga');
    await expect(main).toContainText('Global Privacy Control');
    // Google's automatic events, and the cookies listed where on-device storage is described.
    await expect(main).toContainText('when a visit starts');
    await expect(main.getByText('also sets cookies, described under')).toBeVisible();
    await expect(main.getByRole('link', { name: 'Measurement', exact: true })).toHaveAttribute('href', '#measurement');
    await expect(main.locator('#measurement')).toHaveText('Measurement');
    await expect(main).not.toContainText('does not currently use an analytics service');
    await expect(main.getByRole('link', { name: 'Google Analytics opt-out add-on' })).toHaveAttribute(
      'href',
      'https://tools.google.com/dlpage/gaoptout',
    );
    const html = await (await page.request.get('/privacy/')).text();
    expect(html.match(/[A-Za-z,.;:]<(?:a|strong|em|code)[ >][^<]{0,30}/g) ?? []).toEqual([]);
  });

  test('no page loads an advertising script', async ({ page, context, baseURL }) => {
    const offSite = await stubOffSite(context, baseURL!);
    for (const path of ['/', '/work-hours-calculator/', '/biweekly-timecard-calculator/']) {
      await page.goto(path);
      await expect(page.locator('script[src*="adsbygoogle"], ins.adsbygoogle')).toHaveCount(0);
    }
    expect(offSite.every((url) => url === TAG_URL)).toBe(true);
  });
});
