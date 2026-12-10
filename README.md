# Work-Time Toolbox

A free static site with six work-time calculators. "Work-Time Toolbox" is a working title.

The owner's plan is in [docs/development-plan.md](docs/development-plan.md). This repository implements its
engineering scope. Buying a domain, deploying, and opening ad or analytics accounts are owner steps and have
not been done.

## What is here

| Route | Tool |
| --- | --- |
| `/work-hours-calculator/` | One shift, with unpaid breaks |
| `/biweekly-timecard-calculator/` | 14-day timecard with weekly subtotals, print, CSV, and optional local save |
| `/overnight-shift-calculator/` | A shift that crosses midnight |
| `/clock-out-calculator/` | When to leave to reach a target working time |
| `/decimal-hours-converter/` | Hours and minutes to decimal hours, and back |
| `/time-duration-calculator/` | Add and subtract durations |

Supporting pages: `/`, `/how-calculations-work/`, `/about/`, `/privacy/`, `/terms/`, `/contact/`, and a 404 page.

Everything is computed in the browser. Nothing a visitor types is sent anywhere, placed in a URL, or logged.
The only storage is opt-in: the timecard's "Save on this device" box and the 12/24-hour preference, both in
`localStorage`.

## Stack

- [Astro](https://astro.build) 7, static output. Each tool page hydrates one React island; other pages ship no JavaScript.
- A pure TypeScript calculation engine in `src/lib/time/`. All arithmetic is in whole minutes and never uses `Date`.
- Vitest for unit tests, Playwright with axe-core for browser and accessibility tests.
- Cloudflare Workers static assets for hosting (`wrangler.jsonc`). No server code.

## Getting started

Requires Node 22.23 or newer (see `.nvmrc`).

```sh
npm ci
npm run dev          # local dev server
npm run check        # Astro and TypeScript checks
npm run test         # unit tests
npm run test:e2e     # builds the site, serves dist/, runs the browser tests
npm run verify       # all of the above, in order
```

The browser tests need Playwright's Chromium once: `npx playwright install chromium`.
Set `E2E_ALL_BROWSERS=1` to also run Firefox and WebKit after `npx playwright install`.

## Layout

```
src/lib/time/        calculation engine and its tests (the Section 4 contract)
src/lib/forms/       turns form text into engine input, and results into on-screen steps
src/lib/export/      timecard CSV
src/lib/storage/     optional local timecard draft
src/lib/analytics/   event allow-list (no vendor wired in)
src/components/      calculators (React) and page components (Astro)
src/content/         the written content for each tool page
src/config/          site details, tool registry, ads flag
src/pages/           routes
tests/e2e/           browser, accessibility, privacy, and SEO tests
```

## Configuration

Build-time environment variables (see `.env.example`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `SITE_URL` | `https://example.com` | Final origin, used for canonical URLs and the sitemap |
| `PUBLIC_DEPLOY_ENV` | `preview` | `production`, `preview`, or `development` |
| `PUBLIC_ADS_ENABLED` | `false` | Master switch for ads |
| `PUBLIC_ADSENSE_CLIENT` | unset | Publisher ID issued by AdSense (`ca-pub-…`) |
| `PUBLIC_ADSENSE_SLOT_BELOW_TOOL` | unset | Ad unit ID for the slot under the tool |
| `PUBLIC_ADSENSE_SLOT_IN_CONTENT` | unset | Ad unit ID for the slot in the page content |

Any build that is not `production` adds `noindex` to every page and response, disallows crawling in
`robots.txt`, and keeps ads off.

## Before going live

A production build fails on purpose until these are done:

1. **Fill in the placeholders** in `src/config/site.ts`: site name, operator name and location, contact
   email, and the date the policies were reviewed. Pages that show a placeholder carry a visible notice.
2. **Set `SITE_URL`** to the real `https://` origin and `PUBLIC_DEPLOY_ENV=production` in the build settings.
3. **Read the Privacy and Terms pages.** They are drafts written to match what the code does. They are not
   legal advice and need the owner's review.

Also still open from the plan:

- **Phase 0 keyword validation has not been done.** The six tools and their URLs follow the plan as written.
- **Contact email.** The site only shows an address. Keep the mailbox and its credentials outside this repository.

## Deploying (owner step)

```sh
SITE_URL=https://your-domain.example PUBLIC_DEPLOY_ENV=production npm run build
npx wrangler deploy
```

`wrangler.jsonc` serves `dist/` with a real 404 page and trailing-slash redirects. The build writes
`dist/_headers` with security headers, long-lived caching for hashed assets, and `noindex` on
`*.workers.dev` hostnames so preview URLs stay out of search. Rename the Worker in `wrangler.jsonc` first.

To roll back, use `npx wrangler rollback` or redeploy an earlier commit. There is no database or server
state, so a rollback is complete on its own. Saved timecards live in visitors' browsers under a versioned
format; if the format ever changes, add a migration in `src/lib/storage/timecardDraft.ts` instead of
discarding old drafts.

## Ads

Ads are off. `src/config/ads.ts` turns them on only when all of these are true: the build is `production`,
`PUBLIC_ADS_ENABLED=true`, and `PUBLIC_ADSENSE_CLIENT` is a real publisher ID. Each slot also needs its own
ad unit ID. No publisher ID is committed and none should be invented.

When the AdSense account is approved:

1. Set the three AdSense variables in the production build settings.
2. Add `public/ads.txt` with the exact line AdSense issues. Do not add it earlier.
3. Set up a Google-certified consent management platform before serving ads to visitors in the EEA, the UK,
   or Switzerland, and update the Privacy page (the ads section appears automatically when ads are on).

Slots sit below the tool and in the page content, never between a form and its result, and are hidden in print.

## Analytics

No analytics vendor is installed. `src/lib/analytics/events.ts` defines the only four events the site may
send (`tool_used`, `result_copied`, `export_requested`, `validation_error`), built from fixed identifiers.
Times, dates, names, and totals cannot be included. To add a vendor, register a sink with
`setAnalyticsSink`, set `vendors.analytics` in `src/config/site.ts`, and update the Privacy page.

## What has been tested

- Unit tests cover every case in the plan's Section 4 table, plus invariants, pasted and malformed input,
  CSV escaping, local-save failure modes, the analytics allow-list, the ads flag, and the worked examples
  in the page content.
- Browser tests run each tool end to end on desktop Chromium and a phone-sized Chromium viewport, including
  keyboard use, error handling, print to one page on Letter and A4, CSV download, local save and restore,
  blocked or corrupted storage, time zones, no-JavaScript pages, and that no input leaves the page.
- axe-core scans every page and the result, error, and dialog states against WCAG 2.2 A and AA rules.
- Each tool route stays under 150 KB of compressed first-party JavaScript.

Not yet tested: Firefox, Safari, real iOS and Android devices, and screen readers. Automated accessibility
scans do not replace a manual check with VoiceOver, NVDA, or TalkBack.
