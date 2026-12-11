// Draws the social share image (public/og.png, 1200 x 630) and the square logo used in
// structured data (public/logo.png, 512 x 512) with the site's own colours and typefaces.
// Run it again after a brand change: node scripts/make-share-images.mjs
// It needs Playwright's Chromium (set PLAYWRIGHT_BROWSERS_PATH where it is installed).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = new URL('..', import.meta.url);
const font = (path) => `data:font/woff2;base64,${readFileSync(new URL(`node_modules/${path}`, root)).toString('base64')}`;
const fraunces = font('@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2');
const workSans = font('@fontsource-variable/work-sans/files/work-sans-latin-wght-normal.woff2');

// The header logo from src/layouts/BaseLayout.astro.
const logo = `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
  <rect width="64" height="64" rx="14" fill="#0f5c4c"/>
  <circle cx="32" cy="32" r="20" fill="#fffdf8"/>
  <path d="M21.5 33.5l7.5 7.5 14-16.5" fill="none" stroke="#0f5c4c" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="32" cy="15.5" r="1.8" fill="#0f5c4c"/><circle cx="48.5" cy="32" r="1.8" fill="#0f5c4c"/>
  <circle cx="32" cy="48.5" r="1.8" fill="#0f5c4c"/><circle cx="15.5" cy="32" r="1.8" fill="#0f5c4c"/>
</svg>`;

const style = `
  @font-face { font-family: 'Fraunces'; src: url(${fraunces}) format('woff2'); font-weight: 100 900; }
  @font-face { font-family: 'Work Sans'; src: url(${workSans}) format('woff2'); font-weight: 100 900; }
  * { box-sizing: border-box; margin: 0; }
  body { font-family: 'Work Sans', sans-serif; color: #1c2826; }
`;

const shareHtml = `<!doctype html><html><head><style>${style}
  .card { width: 1200px; height: 630px; background: #f8f4ec; padding: 72px 80px; display: flex; flex-direction: column; justify-content: space-between; border-bottom: 18px solid #0f5c4c; }
  .brand { display: flex; align-items: center; gap: 22px; font-family: 'Fraunces', serif; font-size: 52px; font-weight: 650; color: #123a32; }
  .brand svg { width: 84px; height: 84px; }
  .brand span { color: #0f5c4c; }
  h1 { font-family: 'Fraunces', serif; font-size: 76px; line-height: 1.05; font-weight: 600; color: #123a32; max-width: 980px; }
  mark { background: linear-gradient(transparent 58%, #f5c84c 58%); color: inherit; padding: 0 4px; }
  p { font-size: 30px; color: #515c58; }
</style></head><body><div class="card">
  <div class="brand">${logo}<div>Hour<span>Tidy</span></div></div>
  <h1>Work-time calculators that <mark>show their work</mark></h1>
  <p>Shift hours, biweekly timecards, clock-out times and decimal hours. Free, in your browser.</p>
</div></body></html>`;

const logoHtml = `<!doctype html><html><head><style>${style} body { width: 512px; height: 512px; } svg { width: 512px; height: 512px; display: block; }</style></head><body>${logo}</body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(shareHtml);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: fileURLToPath(new URL('public/og.png', root)) });

  await page.setViewportSize({ width: 512, height: 512 });
  await page.setContent(logoHtml);
  await page.screenshot({ path: fileURLToPath(new URL('public/logo.png', root)), omitBackground: true });
} finally {
  await browser.close();
}
console.log('Wrote public/og.png and public/logo.png');
