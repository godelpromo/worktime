# HourTidy

A free static site with seven work-time calculators, printable timesheets and short guides, live at [hourtidy.com](https://hourtidy.com) since
December 10, 2026.

The owner's plan is in [docs/development-plan.md](docs/development-plan.md). This repository implements its
engineering scope. Opening the Google Analytics, Search Console and ad accounts are owner steps; see
Analytics, Search engines and Ads below for what each one needs.

## What is here

| Route | Tool |
| --- | --- |
| `/work-hours-calculator/` | One shift, with unpaid breaks |
| `/weekly-timesheet-calculator/` | Seven days with up to four separate shifts a day, print and CSV |
| `/biweekly-timecard-calculator/` | 14-day timecard with weekly subtotals, print, CSV, and optional local save |
| `/overnight-shift-calculator/` | A shift that crosses midnight |
| `/clock-out-calculator/` | When to leave to reach a target working time |
| `/decimal-hours-converter/` | Hours and minutes to decimal hours, and back |
| `/time-duration-calculator/` | Add and subtract durations |

Supporting pages: `/`, `/printable-timesheets/` (blank PDF sheets), `/guides/` and the guides under it, `/how-calculations-work/`, `/about/`, `/privacy/`, `/terms/`, `/contact/`, and a 404 page.

Everything is computed in the browser. Nothing a visitor types is sent anywhere, placed in a URL, or logged.
The browser's `localStorage` holds the timecard draft, only after the visitor ticks "Remember this timesheet
on this device", the 12-hour or 24-hour entry choice, saved when it is changed, and, on a build with
measurement, a marker if the visitor turns measurement off.

## Stack

- [Astro](https://astro.build) 7, static output. Each tool page hydrates one React island; other pages ship no JavaScript, apart from one small measurement script when measurement is configured.
- A pure TypeScript calculation engine in `src/lib/time/`. All arithmetic is in whole minutes and never uses `Date`.
- Vitest for unit tests, Playwright with axe-core for browser and accessibility tests.
- Cloudflare Workers static assets for hosting (`wrangler.jsonc`, with `wrangler` pinned as a dev dependency). No server code.

## Look and feel

- A warm paper page with white cards, green-black text and one green for anything you can press. Tokens are at
  the top of `src/styles/global.css`.
- Two open-licence typefaces (SIL Open Font License 1.1), installed from npm and served from this site, so no
  font service is contacted: Fraunces for headings and figures, Work Sans for everything else. The two Latin files
  are preloaded on every page.
- The home page example card is worked out by `src/lib/time` at build time, so it always matches the calculators.
- The logo mark is inline in `src/layouts/BaseLayout.astro` and repeated in `public/favicon.svg`.
- `tests/e2e/design.spec.ts` covers the typefaces, the logo, the home page example and the tool cards.

## Guides and printable timesheets

- Guides are Markdown files in `src/content/guides/`, served at `/guides/<file name>/`. Each one must list its
  `sources` and the date they were `checked`. Recheck them, and update that date, when a guide is edited.
  `src/content/examples.test.ts` recomputes the worked figures.
- The blank timesheets are PDFs in `public/timesheets/`, with one preview image each. They are drawn by
  `node scripts/make-timesheets.mjs`; edit that script and run it again instead of editing the files.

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
src/lib/analytics/   event allow-list and the Google Analytics 4 connection
src/components/      calculators (React) and page components (Astro)
src/content/         the written content for each tool page, guide and long-form page
src/config/          site details, tool registry, ads and measurement flags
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
| `PUBLIC_GA4_MEASUREMENT_ID` | unset | Google Analytics 4 measurement ID (`G-…`); turns measurement on (see Analytics) |

Any build that is not `production` adds `noindex` to every page and response, disallows crawling in
`robots.txt`, and keeps ads and measurement off.

## Site details

The site can be built for production as it stands. These values in `src/config/site.ts` are what the owner
has supplied so far:

- **Operator.** About, Privacy, and Terms say the site is a personal project run by Justin Felt, an
  individual (`operator` in `src/config/site.ts`; set `isIndividual` to false if a business takes over).
  No location is published. If one is added, use a city or state and country only, never a street address.
- **Contact email.** `hello@hourtidy.com` is published on Contact, Privacy, and Terms. It is a Cloudflare
  Email Routing rule on hourtidy.com that forwards to the owner's inbox; change the destination in the
  Cloudflare dashboard, not here.
- **Privacy and Terms.** They are drafts written to match what the code does. They are not legal advice and
  need the owner's review. Update `policiesUpdated` when Privacy changes and `termsUpdated` when Terms does.

A production build is refused if a bracketed placeholder or an example address is put back, if
`nameIsWorkingTitle` is true, or if `SITE_URL` is not a real `https://` origin (example, local,
`workers.dev`, and `pages.dev` addresses are refused).

Also still open from the plan: **Phase 0 keyword validation has not been done.** The original six tools and their
URLs follow the plan as written.

## Deploying

```sh
SITE_URL=https://hourtidy.com PUBLIC_DEPLOY_ENV=production npm run build
CLOUDFLARE_ACCOUNT_ID=<account id> npx wrangler deploy
```

Add `PUBLIC_GA4_MEASUREMENT_ID=G-…` to the build command once a Google Analytics property exists.

This needs a Wrangler login for the Cloudflare account that holds the `hourtidy.com` zone, or a
`CLOUDFLARE_API_TOKEN` for it. On a machine that is already logged in to a different Cloudflare user,
`npx wrangler login` would replace that login. Use a named profile instead, which leaves it alone:

```sh
npx wrangler auth create hourtidy     # once; sign in as the user that owns the zone
CLOUDFLARE_ACCOUNT_ID=<account id> npx wrangler deploy --profile hourtidy
```

`wrangler.jsonc` attaches the Worker to `hourtidy.com` and `www.hourtidy.com` as custom domains; canonical
links point to the apex.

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
ID, and at least one slot has its ad unit ID. The publisher ID appears only in `public/ads.txt` (it is
public by design); ad slots stay off until the variables are set. No ID should be invented, and sample IDs
from documentation are rejected.

The site was added to the owner's AdSense account on December 10, 2026. Google declined it on December 20,
2026 for "low value content"; ask for another review only when the owner says so. It is waiting for a site
review. When the site is approved:

1. Set up a Google-certified consent message for visitors in the EEA, the UK, and Switzerland (AdSense has
   one under Privacy & messaging) and check how it behaves when consent is accepted, declined, and blocked.
   Only then set `PUBLIC_ADS_CONSENT_CONFIRMED=true`. The Privacy page's advertising section, which says
   those visitors are asked for consent, appears when ads turn on.
2. Keep **Auto ads off** in the AdSense account. The site reserves two slots, below the tool and in the page
   content. Auto ads could place ads between a form and its result, which the plan rules out.
3. Set the AdSense variables in the production build settings.
4. `public/ads.txt` holds the exact line AdSense issued on December 10, 2026 for the owner's publisher
   account. It is also how AdSense verifies ownership of the site, so no ad script is needed for that.
   Change it only to match what the AdSense account shows.

The ad script loads only on calculator pages, never on the policy, contact, home, or 404 pages. Slots are
hidden in print. The ads-on markup has unit tests for its rules but has not been run against a live AdSense
account.

## Analytics

Measurement uses Google Analytics 4 and is off until `PUBLIC_GA4_MEASUREMENT_ID` is set on a production
build. Preview and test builds never load it. The property is "HourTidy" in the godelpromo.com Analytics
account, with web stream "HourTidy website" and measurement ID `G-5WD7XBM4WD` (the ID is public: it appears
in every measured page).

What is sent, when it is on:

- The page view that the Google tag records on load. Page addresses never contain calculator inputs.
- Google's automatic events (`first_visit`, `session_start`, `user_engagement`), which carry no page content.
- The four events defined in `src/lib/analytics/events.ts` (`tool_used`, `result_copied`,
  `export_requested`, `validation_error`). Each carries a tool identifier, and where it applies an export
  format or an error category, from fixed lists. Times, dates, names and totals cannot be included.

Who is not measured (`src/lib/analytics/ga4.ts`). For these visitors nothing is loaded from Google:

- A browser that sends the Global Privacy Control signal.
- A device set to a time zone in the EEA (including the EU's outermost regions), the United Kingdom or
  Switzerland. There is no consent banner, so visitors who would have to be asked first are left out.
  For visitors there whose time zone does not give them away, Google's consent mode is told to deny
  analytics storage in those regions. That only prevents cookies: the tag still sends cookieless pings.
- Cookies left from an earlier visit are removed on every page where measurement is refused, and turning
  measurement off in one tab stops it in the site's other open tabs.
- A visitor who pressed "Turn off measurement in this browser" on the Privacy page. That also removes the
  Google Analytics cookies.

Advertising uses of the data are denied for everyone (`ad_storage`, `ad_user_data`, `ad_personalization`,
Google signals and ad personalization signals are all off).

Owner steps to turn it on (steps 1 to 4 were done on December 10, 2026):

1. In Google Analytics, create a property for HourTidy with a web data stream for `https://hourtidy.com`,
   and copy its measurement ID (`G-…`).
2. In the stream's enhanced measurement settings, keep page views and turn the rest off, above all form
   interactions. The plan rules out form capture, and that switch exists only in the Google Analytics
   settings, not in this code.
3. Leave Google signals off for the property.
4. Register `tool`, `format` and `category` as event-scoped custom dimensions, so the event details show in
   reports. Mark `tool_used` and `export_requested` as key events if you want them counted as conversions.
5. Update `policiesUpdated` in `src/config/site.ts`, because the Privacy page changes when measurement is
   on, then build with `PUBLIC_GA4_MEASUREMENT_ID` set and deploy.

When ads are turned on later, the certified consent message from the ad network should take over consent
for European visitors, and the time-zone rule can then be replaced by its signal.

## Search engines

These are owner steps in Google and Microsoft accounts. Nothing in the code depends on them.

1. In Google Search Console, add `hourtidy.com` as a domain property. It gives a TXT record; add it to the
   `hourtidy.com` zone in the Cloudflare dashboard under DNS, then press Verify.
2. Submit `https://hourtidy.com/sitemap-index.xml` under Sitemaps.
3. Use URL inspection on the home page and one calculator page to confirm they can be indexed.
4. In Bing Webmaster Tools, import the site from Search Console. ChatGPT search and Copilot draw on Bing's index.
5. In the Cloudflare dashboard for `hourtidy.com`, open AI Crawl Control and check what it blocks. Domains added after
   September 15, 2026 block AI "Agent" and "Training" crawlers on pages that show ads by default, which would hide the
   calculator pages from assistants such as ChatGPT and Perplexity once ads run. Allowing Search and Agent crawlers
   keeps the site citable.
6. Optional: turn on Crawler Hints (Caching > Configuration) so Cloudflare reports changed pages to Bing over IndexNow.

### What the pages give search and answer engines

- One JSON-LD block per page. The home page has `WebSite` and `Organization`. Each calculator page has `WebPage`
  (with `dateModified`), `HowTo` built from its numbered "How to use it" list, `FAQPage` built from its "Common
  questions", and the `BreadcrumbList`. There is no `SoftwareApplication`/`WebApplication` node on purpose: Google
  requires ratings or reviews for those and would report errors. The HowTo and FAQ text is read from the page's Markdown
  (`src/lib/seo/markdown.ts`), so it always matches what is shown. No ratings or reviews are claimed. Google shows
  FAQ and HowTo rich results only for a few kinds of site, so expect no change in how Google displays results.
- Every Markdown page has an `updated:` date. It is shown at the foot of the page, used as `dateModified`, and
  becomes the sitemap `lastmod` (`src/config/lastmod.mjs`). Change it whenever the copy changes.
- `/llms.txt` lists the tools and the shared rules; `/llms-full.txt` has the full copy of every tool page and is sent
  with `X-Robots-Tag: noindex` so it never outranks the pages it copies.
- `public/og.png` (share image) and `public/logo.png` are drawn by `node scripts/make-share-images.mjs`; run it
  again after a brand change.
- Titles are capped at 49 characters before " | HourTidy", so search results show them whole.

## What has been tested

- Unit tests cover every case in the plan's Section 4 table, plus invariants, pasted and malformed input,
  CSV escaping, local-save failure modes, the analytics allow-list, the measurement rules, the ads flag, the production guards and
  `_headers` and `robots.txt` rules, and the worked examples in the page content.
- Browser tests run each tool end to end on desktop Chromium and a phone-sized Chromium viewport, including
  keyboard use, error handling, print to one page on Letter and A4, CSV download, local save and restore,
  blocked or corrupted storage, time zones, no-JavaScript pages, and that no input leaves the page.
- Measurement tests (`tests/e2e/measurement.spec.ts`) run against a second build made the way production is,
  with a made-up property ID and every Google address stubbed. They check what is queued for Google, that
  nothing typed or calculated is in it, who is not measured, the opt-out on the Privacy page, and that a
  blocked Google script does not break a tool. They have not been run against a real property.
- axe-core scans every page and the result, error, and dialog states against WCAG 2.2 A and AA rules.
- Each tool route stays under 150 KB of compressed first-party JavaScript.

Not yet tested: Firefox, Safari, real iOS and Android devices, screen readers, and Windows High Contrast
on a real machine. The browser tests run against a preview build; the production build's `robots.txt`,
`_headers`, canonical links, and sitemap were checked by hand. Automated accessibility scans do not replace a
manual check with VoiceOver, NVDA, or TalkBack.

`npm audit` reports four moderate advisories in `css-what`, which Astro pulls in through `svgo` at build
time. Nothing from that chain ships to visitors. The fix npm offers is a downgrade to Astro 5, so it is
left for an upstream release.
