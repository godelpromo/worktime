import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ALL_PATHS, GUIDE_PATHS, expectNoHorizontalScroll } from './helpers';

test('no page scrolls sideways at 320 pixels, including pages with wide tables', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const path of ALL_PATHS) {
    await page.goto(path);
    await expectNoHorizontalScroll(page);
  }
});

test('the guides index lists every guide, and each guide shows its sources and check date', async ({ page }) => {
  await page.goto('/guides/');
  for (const path of GUIDE_PATHS) await expect(page.locator(`main a[href="${path}"]`)).toBeVisible();

  for (const path of GUIDE_PATHS) {
    await page.goto(path);
    const sources = page.getByRole('region', { name: 'Sources' });
    expect(await sources.getByRole('listitem').count(), path).toBeGreaterThan(1);
    await expect(sources.getByText(/Last checked \w+ \d+, \d{4}/)).toBeVisible();
    await expect(sources.getByText('not legal advice')).toBeVisible();

    const graph: Record<string, any>[] = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}')['@graph'];
    expect(graph.map((node) => node['@type'])).toEqual(['Article', 'FAQPage', 'BreadcrumbList']);
    const headings = (await page.locator('main h3').allInnerTexts()).map((text) => text.trim().replace(/[\u2018\u2019]/g, "'"));
    for (const item of graph[1]!.mainEntity) expect(headings, path).toContain(item.name);
  }
});

test('every printable sheet has a preview and one-page Letter and A4 files', async ({ page, request }) => {
  await page.goto('/printable-timesheets/');
  const cards = page.locator('.sheet-list > li');
  await expect(cards).toHaveCount(4);
  for (const card of await cards.all()) {
    await card.scrollIntoViewIfNeeded();
    await expect.poll(() => card.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(816);
    const links = await card.getByRole('link').evaluateAll((items) => items.map((item) => item.getAttribute('href')!));
    expect(links).toHaveLength(2);
    const sizes = [/\[0 0 612 792\]/, /\[0 0 59[45]\S* 84[12]\S*\]/];
    for (const [index, link] of links.entries()) {
      expect((await request.get(link)).headers()['content-type']).toBe('application/pdf');
      const pdf = readFileSync(new URL(`../../dist${link}`, import.meta.url), 'latin1');
      expect(pdf.match(/\/Type\s*\/Page\b/g), link).toHaveLength(1);
      expect(pdf, link).toMatch(sizes[index]!);
    }
  }
});
