import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { ALL_PATHS, SUPPORT_PATHS, TOOL_PATHS } from './helpers';

const ORIGIN = 'https://example.com';

test.describe('static HTML and metadata', () => {
  test('no word runs into a link or other inline element without a space', async ({ request }) => {
    for (const path of ALL_PATHS) {
      const html = await (await request.get(path)).text();
      const glued = html.match(/[A-Za-z,.;:]<(?:a|strong|em|code)[ >][^<]{0,30}|<\/(?:a|strong|em|code)>[A-Za-z][^<]{0,30}/g) ?? [];
      expect(glued, `${path}`).toEqual([]);
    }
  });

  test('every page has one H1, a unique title and description, and a self-referencing canonical', async ({ request }) => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const path of ALL_PATHS) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      const html = await response.text();

      expect(html.match(/<h1[\s>]/g) ?? [], path).toHaveLength(1);

      const title = /<title>([^<]+)<\/title>/.exec(html)?.[1] ?? '';
      expect(title, path).toContain('HourTidy');
      expect(title.length, `${path} title length`).toBeLessThanOrEqual(75);
      expect(titles.has(title), `duplicate title on ${path}`).toBe(false);
      titles.add(title);

      const description = /<meta name="description" content="([^"]+)"/.exec(html)?.[1] ?? '';
      expect(description.length, `${path} description length`).toBeGreaterThanOrEqual(70);
      expect(description.length, `${path} description length`).toBeLessThanOrEqual(165);
      expect(descriptions.has(description), `duplicate description on ${path}`).toBe(false);
      descriptions.add(description);

      const canonicals = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((match) => match[1]);
      expect(canonicals, path).toEqual([`${ORIGIN}${path}`]);
      expect(html, path).toContain('<html lang="en">');
    }
  });

  test('tool pages ship their explanation, example and method in the HTML itself', async ({ request }) => {
    for (const path of TOOL_PATHS) {
      const html = await (await request.get(path)).text();
      expect(html, path).toMatch(/Worked examples?<\/h2>/);
      expect(html, path).toContain('How to use it</h2>');
      expect(html, path).toMatch(/Limits( and assumptions)?<\/h2>/);
      expect(html, path).toContain('Related tools</h2>');
      expect(html, path).toContain('href="/how-calculations-work/"');
      // The form itself is server-rendered, so the page is not empty before JavaScript runs.
      expect(html, path).toContain('<form');
    }
  });

  test('breadcrumb structured data matches the visible breadcrumb', async ({ page }) => {
    for (const path of TOOL_PATHS) {
      await page.goto(path);
      const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}');
      expect(data['@type']).toBe('BreadcrumbList');
      const visible = await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('listitem').allInnerTexts();
      expect(data.itemListElement.map((item: { name: string }) => item.name)).toEqual(visible.map((text) => text.trim()));
      expect(data.itemListElement[0].item).toBe(`${ORIGIN}/`);
      expect(data.itemListElement[1].item).toBe(`${ORIGIN}${path}`);
      // No FAQ or software rich-result markup is claimed.
      expect(await page.locator('script[type="application/ld+json"]').count()).toBe(1);
    }
  });

  test('the home page links to all six tools', async ({ page }) => {
    await page.goto('/');
    for (const path of TOOL_PATHS) {
      await expect(page.locator(`main a[href="${path}"]`).first()).toBeVisible();
    }
  });

  test('every internal link resolves and uses the trailing-slash form', async ({ request }) => {
    const links = new Set<string>();
    for (const path of ALL_PATHS) {
      const html = await (await request.get(path)).text();
      for (const match of html.matchAll(/<a\s[^>]*href="(\/[^"]*)"/g)) links.add(match[1]!);
    }
    expect(links.size).toBeGreaterThan(10);
    for (const link of links) {
      const pathname = link.split('#')[0]!;
      expect(pathname.endsWith('/'), `${link} should end with a slash`).toBe(true);
      const response = await request.get(pathname, { maxRedirects: 0 });
      expect(response.status(), link).toBe(200);
    }
  });
});

test.describe('crawling controls', () => {
  test('ads.txt carries exactly the line AdSense issued for this publisher', async ({ request }) => {
    const response = await request.get('/ads.txt');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/plain');
    expect(await response.text()).toBe('google.com, pub-6626949046984452, DIRECT, f08c47fec0942fa0\n');
  });

  test('the sitemap lists exactly the public canonical pages', async ({ request }) => {
    const index = await (await request.get('/sitemap-index.xml')).text();
    expect(index).toContain(`${ORIGIN}/sitemap-0.xml`);
    const sitemap = await (await request.get('/sitemap-0.xml')).text();
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]).sort();
    expect(urls).toEqual(ALL_PATHS.map((path) => `${ORIGIN}${path}`).sort());
  });

  test('a preview build is kept out of search: noindex meta, robots.txt and header rules', async ({ request }) => {
    for (const path of ALL_PATHS) {
      expect(await (await request.get(path)).text(), path).toContain('<meta name="robots" content="noindex"');
    }
    expect(await (await request.get('/robots.txt')).text()).toBe('User-agent: *\nDisallow: /\n');
    // The local test server does not apply Cloudflare's _headers file, so check the file the build wrote.
    // The production variants of these rules are covered by src/config/deploy.test.ts.
    const headers = readFileSync(new URL('../../dist/_headers', import.meta.url), 'utf8');
    expect(headers).toMatch(/^\/\*\n(?:  .+\n)*  X-Robots-Tag: noindex\n/);
    expect(headers).toContain('https://:worker.:account.workers.dev/*\n  X-Robots-Tag: noindex\n');
  });

  test('the printed attribution line is only on calculator pages', async ({ request }) => {
    for (const path of TOOL_PATHS) {
      expect(await (await request.get(path)).text(), path).toContain('print-footer');
    }
    for (const path of SUPPORT_PATHS) {
      expect(await (await request.get(path)).text(), path).not.toContain('print-footer');
    }
  });

  test('unknown addresses return a real 404 with a useful page', async ({ page }) => {
    const response = await page.goto('/no-such-page/');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page.locator('main').getByRole('link', { name: 'Work Hours Calculator' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  });

  test('the local test server redirects a path without its trailing slash, as Cloudflare does in production', async ({ request }) => {
    const response = await request.get('/work-hours-calculator', { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers().location).toBe('/work-hours-calculator/');
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('tool pages explain that JavaScript is needed and still show examples and method', async ({ page }) => {
    for (const path of TOOL_PATHS) {
      await page.goto(path);
      // Playwright's text locators skip everything inside <noscript>, so find the note by class.
      const note = page.locator('.noscript-note');
      await expect(note).toBeVisible();
      await expect(note).toContainText('This calculator needs JavaScript');
      await expect(page.getByRole('heading', { name: /Worked examples?/ })).toBeVisible();
      await expect(page.getByRole('link', { name: 'how calculations work' }).last()).toBeVisible();
    }
    await page.goto('/how-calculations-work/');
    await expect(page.getByRole('heading', { name: 'Daylight saving time and time zones' })).toBeVisible();
  });

  test('pressing Enter in a form before the calculator is running keeps the entry and the address', async ({ page }) => {
    // The same thing happens on a slow connection before the script has loaded.
    for (const path of TOOL_PATHS) {
      await page.goto(path);
      const input = page.locator('form input[type="text"]').first();
      await input.fill('930');
      await input.press('Enter');
      await page.locator('form button[type="submit"]').first().click();
      expect(new URL(page.url()).search, path).toBe('');
      expect(new URL(page.url()).pathname, path).toBe(path);
      await expect(input).toHaveValue('930');
    }
  });
});

test.describe('payload', () => {
  test('each tool route loads at most 150 KB of compressed first-party JavaScript', async ({ page }) => {
    for (const path of TOOL_PATHS) {
      const bodies: Promise<Buffer>[] = [];
      const listener = (response: import('@playwright/test').Response) => {
        if (response.request().resourceType() === 'script') bodies.push(response.body());
      };
      page.on('response', listener);
      await page.goto(path, { waitUntil: 'networkidle' });
      page.off('response', listener);
      const compressed = (await Promise.all(bodies)).reduce((sum, body) => sum + gzipSync(body).length, 0);
      expect(compressed, `${path} compressed JavaScript bytes`).toBeGreaterThan(0);
      expect(compressed, `${path} compressed JavaScript bytes`).toBeLessThanOrEqual(150 * 1024);
      test.info().annotations.push({ type: 'js-gzip-bytes', description: `${path}: ${compressed}` });
    }
  });

  test('a tool page loads only its own calculator', async ({ page }) => {
    const scripts: string[] = [];
    page.on('response', (response) => {
      if (response.request().resourceType() === 'script') scripts.push(new URL(response.url()).pathname);
    });
    await page.goto('/work-hours-calculator/', { waitUntil: 'networkidle' });
    expect(scripts.some((name) => name.includes('ShiftCalculator'))).toBe(true);
    for (const other of ['TimecardCalculator', 'DurationCalculator', 'DecimalConverter', 'ClockOutCalculator']) {
      expect(scripts.some((name) => name.includes(other)), other).toBe(false);
    }
  });

  test('pages without a calculator load no JavaScript at all', async ({ page }) => {
    const scripts: string[] = [];
    page.on('response', (response) => {
      if (response.request().resourceType() === 'script') scripts.push(response.url());
    });
    for (const path of ['/', '/how-calculations-work/', '/privacy/']) {
      await page.goto(path, { waitUntil: 'networkidle' });
    }
    expect(scripts).toEqual([]);
  });
});

test.describe('operator pages', () => {
  test('no page shows a bracketed placeholder, a draft notice or an example address', async ({ page }) => {
    for (const path of ALL_PATHS) {
      await page.goto(path);
      await expect(page.getByTestId('placeholder-note')).toHaveCount(0);
      const text = await page.locator('body').innerText();
      expect(text, path).not.toMatch(/\[[A-Z][^\]]*\]/);
      expect(text, path).not.toMatch(/@example\.|undefined|null/);
    }
  });

  test('the operator is named on the about, privacy and terms pages', async ({ page }) => {
    await page.goto('/about/');
    await expect(page.getByText('The site is operated by HourTidy.')).toBeVisible();
    await page.goto('/privacy/');
    await expect(page.getByText(/when you use HourTidy, operated by HourTidy\./)).toBeVisible();
    await expect(page.getByText('Last updated: December 10, 2026')).toBeVisible();
    await page.goto('/terms/');
    await expect(page.getByText(/HourTidy is operated by HourTidy\. By using the site you agree/)).toBeVisible();
    await expect(page.getByText('Last updated: December 10, 2026')).toBeVisible();
  });

  test('the privacy page separates local storage from hosting, measurement and advertising', async ({ page }) => {
    await page.goto('/privacy/');
    for (const heading of [
      'What you type into the calculators',
      'What is stored on your device',
      'Hosting and server logs',
      'Measurement',
      'Advertising',
    ]) {
      await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    }
    await expect(page.getByText('The site does not currently show advertising and loads no advertising scripts.')).toBeVisible();
    await expect(page.getByText('The site does not currently use an analytics service.')).toBeVisible();
  });

  test('the contact, privacy and terms pages give the hello@hourtidy.com mailbox', async ({ page }) => {
    for (const path of ['/contact/', '/privacy/', '/terms/']) {
      await page.goto(path);
      const mail = page.locator('main a[href="mailto:hello@hourtidy.com"]');
      await expect(mail, path).toHaveCount(1);
      await expect(mail).toHaveText('hello@hourtidy.com');
    }
    await page.goto('/contact/');
    await expect(page.getByText('is being set up')).toHaveCount(0);
    await expect(page.getByText('There is no live support')).toBeVisible();
  });
});
