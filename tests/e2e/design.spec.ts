import { expect, test } from '@playwright/test';
import { ALL_PATHS, TOOL_PATHS, calculateButton, openTool, typeTime } from './helpers';

test.describe('typefaces', () => {
  test('the heading and text typefaces come from this site, never from a font service', async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    const fonts: Array<{ url: string; type: string | undefined }> = [];
    page.on('response', (response) => {
      if (response.request().resourceType() === 'font') {
        fonts.push({ url: response.url(), type: response.headers()['content-type'] });
      }
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);

    expect(fonts.length).toBeGreaterThanOrEqual(2);
    for (const font of fonts) {
      expect(new URL(font.url).origin, font.url).toBe(origin);
      expect(font.type, font.url).toBe('font/woff2');
    }

    // document.fonts.check() is true for a family nothing defines, so read the loaded faces themselves.
    const families = await page.evaluate(() => ({
      heading: getComputedStyle(document.querySelector('h1')!).fontFamily,
      text: getComputedStyle(document.body).fontFamily,
      loaded: [...document.fonts].filter((face) => face.status === 'loaded').map((face) => face.family.replace(/["']/g, '')),
    }));
    expect(families.heading).toMatch(/^"?Fraunces"?,/);
    expect(families.text).toMatch(/^"?Work Sans"?,/);
    expect(families.loaded).toContain('Fraunces');
    expect(families.loaded).toContain('Work Sans');
  });

  test('every page preloads the two typeface files it needs for its first screen', async ({ request }) => {
    for (const path of ALL_PATHS) {
      const html = await (await request.get(path)).text();
      const preloads = html.match(/<link[^>]+rel="preload"[^>]*>/g) ?? [];
      const fontPreloads = preloads.filter((tag) => tag.includes('as="font"'));
      expect(fontPreloads.length, path).toBe(2);
      for (const tag of fontPreloads) {
        expect(tag, path).toContain('type="font/woff2"');
        expect(tag, path).toContain('crossorigin');
        expect(tag, path).toMatch(/href="\/[^"]+\.woff2"/);
      }
    }
  });
});

test.describe('header', () => {
  test('the site name carries the logo mark, keeps its plain name and links home', async ({ page }) => {
    await page.goto('/work-hours-calculator/');
    const home = page.getByRole('banner').getByRole('link', { name: 'HourTidy', exact: true });
    await expect(home).toHaveAttribute('href', '/');
    await expect(home.locator('svg[aria-hidden="true"]')).toBeVisible();
  });
});

test.describe('home page', () => {
  test('leads with the two most common tasks', async ({ page }) => {
    await page.goto('/');
    const hero = page.getByTestId('hero');
    await expect(hero.getByRole('link', { name: 'Calculate a shift' })).toHaveAttribute('href', '/work-hours-calculator/');
    await expect(hero.getByRole('link', { name: 'Fill in a timesheet' })).toHaveAttribute(
      'href',
      '/biweekly-timecard-calculator/',
    );
  });

  test('shows one shift worked out, with the same answer the calculator gives', async ({ page }) => {
    await page.goto('/');
    const example = page.getByRole('figure', { name: /^Example:/ });
    await expect(example).toBeVisible();
    await expect(example.getByTestId('example-start')).toHaveText('9:00 AM');
    await expect(example.getByTestId('example-end')).toHaveText('5:30 PM');
    await expect(example.getByTestId('example-break')).toHaveText('0:30');
    const net = (await example.getByTestId('example-net').textContent())!.trim();
    const decimal = (await example.getByTestId('example-decimal').textContent())!.trim();

    await openTool(page, '/work-hours-calculator/');
    await typeTime(page, 'Start time', '9:00am');
    await typeTime(page, 'End time', '5:30pm');
    await page.getByLabel('Unpaid break (minutes)').fill('30');
    await calculateButton(page).click();
    await expect(page.getByTestId('net-duration')).toHaveText(net);
    await expect(page.getByTestId('result')).toContainText(decimal);
    expect(net).toBe('8:00');
    expect(decimal).toBe('8.00');
  });

  test('a tool card opens its tool wherever it is clicked', async ({ page }) => {
    for (const path of TOOL_PATHS) {
      await page.goto('/');
      const card = page.locator('#tools .card', { has: page.locator(`a[href="${path}"]`) });
      // The pointer is placed on the summary text, away from the heading link itself.
      const summary = card.locator('p');
      await summary.scrollIntoViewIfNeeded();
      const box = (await summary.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    }
  });
});

test.describe('buttons', () => {
  test('a press on the very top edge of a button still counts', async ({ page }) => {
    await openTool(page, '/work-hours-calculator/');
    await typeTime(page, 'Start time', '9:00am');
    await typeTime(page, 'End time', '5:30pm');
    const button = calculateButton(page);
    await button.scrollIntoViewIfNeeded();
    const box = (await button.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + 1);
    await expect(page.getByTestId('result')).toBeVisible();
  });

  test('a quiet button keeps a link colour while the pointer is over it', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Hover needs a pointer.');
    await openTool(page, '/work-hours-calculator/');
    await page.getByRole('button', { name: 'Add another break' }).click();
    const remove = page.getByRole('button', { name: 'Remove break 2' });
    await remove.hover();
    const colors = await remove.evaluate((element) => ({
      button: getComputedStyle(element).color,
      text: getComputedStyle(document.body).color,
    }));
    expect(colors.button).not.toBe(colors.text);
  });
});

test.describe('printing', () => {
  test('the converter prints its two section titles as plain dark headings below the page title', async ({ page }) => {
    await openTool(page, '/decimal-hours-converter/');
    await page.emulateMedia({ media: 'print' });
    const title = (await page.locator('h1').boundingBox())!;
    for (const name of ['Hours and minutes to decimal hours', 'Decimal hours to hours and minutes']) {
      const heading = page.getByRole('heading', { name, exact: true });
      const style = await heading.evaluate((element) => {
        const computed = getComputedStyle(element);
        return { color: computed.color, background: computed.backgroundColor, marginLeft: computed.marginLeft };
      });
      expect(style.color, name).toBe('rgb(0, 0, 0)');
      expect(style.background, name).toBe('rgba(0, 0, 0, 0)');
      expect(style.marginLeft, name).toBe('0px');
      const box = (await heading.boundingBox())!;
      expect(box.y, name).toBeGreaterThanOrEqual(title.y + title.height);
    }
  });

  test('a printed result label is as dark as the rest of the sheet', async ({ page }) => {
    await openTool(page, '/work-hours-calculator/');
    await typeTime(page, 'Start time', '9:00am');
    await typeTime(page, 'End time', '5:30pm');
    await calculateButton(page).click();
    await page.emulateMedia({ media: 'print' });
    const label = page.getByTestId('result').getByRole('heading', { name: 'Result', exact: true });
    expect(await label.evaluate((element) => getComputedStyle(element).color)).toBe('rgb(0, 0, 0)');
  });
});
