// Draws the blank timesheets on /printable-timesheets/: a Letter and an A4 PDF of each, and
// one preview image, into public/timesheets/. The ids match src/config/timesheets.ts.
// Run it again after changing a sheet: node scripts/make-timesheets.mjs
// It needs Playwright's Chromium (set PLAYWRIGHT_BROWSERS_PATH where it is installed).
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = new URL('..', import.meta.url);
const font = (path) => `data:font/woff2;base64,${readFileSync(new URL(`node_modules/${path}`, root)).toString('base64')}`;
const fraunces = font('@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2');
const workSans = font('@fontsource-variable/work-sans/files/work-sans-latin-wght-normal.woff2');

const WEEKDAYS = 7;
const blank = (count) => '<td></td>'.repeat(count);
const rows = (count, columns, label = () => '') =>
  Array.from({ length: count }, (_, index) => `<tr><th scope="row">${label(index)}</th>${blank(columns - 1)}</tr>`).join('');
const total = (label, columns, strong = false) =>
  `<tr class="${strong ? 'total' : 'subtotal'}"><th scope="row" colspan="${columns - 2}">${label}</th>${blank(2)}</tr>`;
const head = (columns) => `<thead><tr>${columns.map((name) => `<th scope="col">${name}</th>`).join('')}</tr></thead>`;

const single = ['Day and date', 'Start', 'End', 'Unpaid break', 'Hours (h:mm)', 'Decimal'];
const split = ['Day and date', 'Start 1', 'End 1', 'Start 2', 'End 2', 'Unpaid break', 'Hours (h:mm)', 'Decimal'];

/** `row` is the height of one line, chosen so every sheet fills one page and no more. */
const sheets = [
  {
    id: 'weekly', title: 'Weekly timesheet', period: 'Week starting', row: '0.62in', notes: true,
    table: `${head(single)}<tbody>${rows(WEEKDAYS, single.length)}${total('Week total', single.length, true)}</tbody>`,
  },
  {
    id: 'weekly-split', title: 'Weekly timesheet, split shifts', period: 'Week starting', row: '0.62in', notes: true,
    table: `${head(split)}<tbody>${rows(WEEKDAYS, split.length)}${total('Week total', split.length, true)}</tbody>`,
  },
  {
    id: 'biweekly', title: 'Biweekly timesheet', period: 'Period starting', row: '0.42in', notes: false,
    table: `${head(single)}<tbody>${rows(WEEKDAYS, single.length)}${total('Week 1 subtotal', single.length)}${rows(WEEKDAYS, single.length)}${total('Week 2 subtotal', single.length)}${total('Period total', single.length, true)}</tbody>`,
  },
  {
    id: 'monthly', title: 'Monthly and semi-monthly timesheet', period: 'Month and year', row: '0.215in', notes: false,
    table: `${head(['Day', ...single.slice(1)])}<tbody>${rows(15, single.length, (index) => index + 1)}${total('Subtotal, 1st to 15th', single.length)}${rows(16, single.length, (index) => index + 16)}${total('Subtotal, 16th to month end', single.length)}${total('Month total', single.length, true)}</tbody>`,
  },
];

const html = (sheet) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${sheet.title} | HourTidy</title><style>
  @font-face { font-family: 'Fraunces'; src: url(${fraunces}) format('woff2'); font-weight: 100 900; }
  @font-face { font-family: 'Work Sans'; src: url(${workSans}) format('woff2'); font-weight: 100 900; }
  * { box-sizing: border-box; margin: 0; }
  body { font: 9.5pt/1.3 'Work Sans', sans-serif; color: #000; background: #fff; }
  h1 { font: 650 19pt/1.1 'Fraunces', serif; margin-bottom: 0.18in; }
  .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 0.16in 0.35in; margin-bottom: 0.2in; }
  .line { display: flex; gap: 6pt; align-items: end; white-space: nowrap; }
  .line::after { content: ''; flex: 1; border-bottom: 1px solid #000; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td { border: 1px solid #444; padding: 1pt 5pt; text-align: left; font-weight: 500; }
  thead th { background: #e9e9e9; font-size: 8.5pt; font-weight: 650; height: 0.3in; }
  thead th:first-child { width: 21%; }
  tbody tr { height: ${sheet.row}; }
  .subtotal th, .total th { text-align: right; font-weight: 650; }
  .total th, .total td { border-top: 2.5px solid #000; border-bottom: 2.5px solid #000; }
  .notes { margin-top: 0.2in; }
  .notes div { border: 1px solid #444; height: 1.35in; margin-top: 4pt; }
  .sign { display: grid; grid-template-columns: 1.6fr 1fr; gap: 0.2in 0.35in; margin-top: 0.27in; }
  footer { margin-top: 0.16in; font-size: 7.5pt; color: #333; }
</style></head><body>
  <h1>${sheet.title}</h1>
  <div class="meta"><div class="line">Name</div><div class="line">${sheet.period}</div><div class="line">Employer or client</div><div class="line">Job or department</div></div>
  <table>${sheet.table}</table>
  ${sheet.notes ? '<div class="notes">Notes<div></div></div>' : ''}
  <div class="sign"><div class="line">Signature</div><div class="line">Date</div><div class="line">Approved by</div><div class="line">Date</div></div>
  <footer>Hours = end minus start minus unpaid breaks. Decimal hours = minutes divided by 60. Free blank timesheets: hourtidy.com</footer>
</body></html>`;

const out = new URL('public/timesheets/', root);
mkdirSync(out, { recursive: true });
const file = (name) => fileURLToPath(new URL(name, out));
const margin = { top: '0.5in', bottom: '0.45in', left: '0.6in', right: '0.6in' };

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const sheet of sheets) {
    await page.setContent(html(sheet));
    await page.evaluate(() => document.fonts.ready);
    for (const [format, name] of [['Letter', 'letter'], ['A4', 'a4']]) {
      await page.pdf({ path: file(`${sheet.id}-timesheet-${name}.pdf`), format, margin, printBackground: true, tagged: true });
    }
    // The preview is the Letter page at 96 pixels an inch.
    await page.setViewportSize({ width: 816, height: 1056 });
    await page.addStyleTag({ content: 'body { padding: 0.5in 0.6in 0; }' });
    await page.screenshot({ path: file(`${sheet.id}-timesheet.png`) });
  }
} finally {
  await browser.close();
}
console.log(`Wrote ${sheets.length} timesheets to public/timesheets/`);
