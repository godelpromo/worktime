# HourTidy

A free static site with six work-time calculators, for [hourtidy.com](https://hourtidy.com). The domain is
registered; the site has not been deployed to it yet.

The owner's plan is in [docs/development-plan.md](docs/development-plan.md). This repository implements its
engineering scope. Deploying and opening ad or analytics accounts are owner steps and have not been done.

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
Two things are kept in the browser's `localStorage` and nowhere else: the timecard draft, only after the
visitor ticks "Remember this timesheet on this device", and the 12-hour or 24-hour entry choice, saved when it
is changed.

## Stack

- [Astro](https://astro.build) 7, static output. Each tool page hydrates one React island; other pages ship no JavaScript.
- A pure TypeScript calculation engine in `src/lib/time/`. All arithmetic is in whole minutes and never uses `Date`.
- Vitest for unit tests, Playwright with axe-core for browser and accessibility tests.
- Cloudflare Workers static assets for hosting (`wrangler.jsonc`, with `wrangler` pinned as a dev dependency). No server code.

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
| `PUBLIC_ADS_CONSENT_CONFIRMED` | `false` | Owner's confirmation that the consent message is set up (see Ads) |
| `PUBLIC_ADSENSE_CLIENT` | unset | Publisher ID issued by AdSense (`ca-pub-…`) |
| `PUBLIC_ADSENSE_SLOT_BELOW_TOOL` | unset | Ad unit ID for the slot under the tool |
| `PUBLIC_ADSENSE_SLOT_IN_CONTENT` | unset | Ad unit ID for the slot in the page content |

Any build that is not `production` adds `noindex` to every page and response, disallows crawling in
`robots.txt`, and keeps ads off.

## Site details still to fill in

The site can be built for production as it stands. These values in `src/config/site.ts` are stand-ins and
should be replaced when the owner has them:

- **Operator.** About, Privacy, and Terms name the operator as "HourTidy". Replace it with the person or
  business that runs the site, and add a location if one should be published.
- **Contact email.** None is published. The Contact, Privacy, and Terms pages say an address is being set
  up. Set `contactEmail` once a mailbox exists, and keep its credentials outside this repository.
- **Privacy and Terms.** They are drafts written to match what the code does. They are not legal advice and
  need the owner's review. Update `policiesUpdated` when they change.

A production build is refused if a bracketed placeholder or an example address is put back, if
`nameIsWorkingTitle` is true, or if `SITE_URL` is not a real `https://` origin (example, local,
`workers.dev`, and `pages.dev` addresses are refused).

Also still open from the plan: **Phase 0 keyword validation has not been done.** The six tools and their
URLs follow the plan as written.

## Deploying

```sh
SITE_URL=https://hourtidy.com PUBLIC_DEPLOY_ENV=production npm run build
CLOUDFLARE_ACCOUNT_ID=<account id> npx wrangler deploy
```

This needs a Wrangler login (`npx wrangler login`) or a `CLOUDFLARE_API_TOKEN` for the Cloudflare account
that holds the `hourtidy.com` zone. `wrangler.jsonc` attaches the Worker to `hourtidy.com` and
`www.hourtidy.com` as custom domains; canonical links point to the apex.

`npx wrangler` uses the version pinned in `package.json`. `npx wrangler deploy --dry-run` checks the
configuration without publishing anything.

`wrangler.jsonc` serves `dist/` with a real 404 page and trailing-slash redirects. The build writes
`dist/_headers` with security headers, long-lived caching for hashed assets, and `noindex` on
`*.workers.dev` hostnames so preview URLs stay out of search.

To roll back, use `npx wrangler rollback` or redeploy an earlier commit. There is no database or server
state, so a rollback is complete on its own. Saved timecards live in visitors' browsers under a versioned
format; if the format ever changes, add a migration in `src/lib/storage/timecardDraft.ts` instead of
discarding old drafts.

## Ads

Ads are off. `src/config/ads.ts` turns them on only when all of these are true: the build is `production`,
`PUBLIC_ADS_ENABLED=true`, `PUBLIC_ADS_CONSENT_CONFIRMED=true`, `PUBLIC_ADSENSE_CLIENT` is a real publisher
ID, and at least one slot has its ad unit ID. No publisher ID is committed and none should be invented;
sample IDs from documentation are rejected.

When the AdSense account is approved:

1. Set up a Google-certified consent message for visitors in the EEA, the UK, and Switzerland (AdSense has
   one under Privacy & messaging) and check how it behaves when consent is accepted, declined, and blocked.
   Only then set `PUBLIC_ADS_CONSENT_CONFIRMED=true`. The Privacy page's advertising section, which says
   those visitors are asked for consent, appears when ads turn on.
2. Keep **Auto ads off** in the AdSense account. The site reserves two slots, below the tool and in the page
   content. Auto ads could place ads between a form and its result, which the plan rules out.
3. Set the AdSense variables in the production build settings.
4. Add `public/ads.txt` with the exact line AdSense issues. Do not add it earlier.

The ad script loads only on calculator pages, never on the policy, contact, home, or 404 pages. Slots are
hidden in print. The ads-on markup has unit tests for its rules but has not been run against a live AdSense
account.

## Analytics

No analytics vendor is installed. `src/lib/analytics/events.ts` defines the only four events the site may
send (`tool_used`, `result_copied`, `export_requested`, `validation_error`), built from fixed identifiers.
Times, dates, names, and totals cannot be included. To add a vendor, register a sink with
`setAnalyticsSink`, set `vendors.analytics` in `src/config/site.ts`, and update the Privacy page.

## What has been tested

- Unit tests cover every case in the plan's Section 4 table, plus invariants, pasted and malformed input,
  CSV escaping, local-save failure modes, the analytics allow-list, the ads flag, the production guards and
  `_headers` and `robots.txt` rules, and the worked examples in the page content.
- Browser tests run each tool end to end on desktop Chromium and a phone-sized Chromium viewport, including
  keyboard use, error handling, print to one page on Letter and A4, CSV download, local save and restore,
  blocked or corrupted storage, time zones, no-JavaScript pages, and that no input leaves the page.
- axe-core scans every page and the result, error, and dialog states against WCAG 2.2 A and AA rules.
- Each tool route stays under 150 KB of compressed first-party JavaScript.

Not yet tested: Firefox, Safari, real iOS and Android devices, screen readers, and Windows High Contrast
on a real machine. The browser tests run against a preview build; the production build's `robots.txt`,
`_headers`, canonical links, and sitemap were checked by hand. Automated accessibility scans do not replace a
manual check with VoiceOver, NVDA, or TalkBack.

`npm audit` reports four moderate advisories in `css-what`, which Astro pulls in through `svgo` at build
time. Nothing from that chain ships to visitors. The fix npm offers is a downgrade to Astro 5, so it is
left for an upstream release.
