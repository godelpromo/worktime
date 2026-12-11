# Work-Time Toolbox: Development Plan

Prepared December 10, 2026 · Version 1.0 · Working title; domain not selected

## 1. Product and business goal

Build a free website that helps people calculate work hours, prepare timesheets, and convert durations. Attract visitors through organic search and repeat use, then monetize with display advertising.

The product should require little customer interaction: no accounts, subscriptions, onboarding calls, custom services, or user-generated content. Plan for occasional bug reports, dependency updates, and search-performance reviews. Advertising income and search rankings remain uncertain.

**Launch scope:** six focused tools, useful explanations and examples, print/export support, search indexing, basic measurement, and an advertising integration that can be enabled after approval.

**Audience:** English-speaking workers, contractors, and people preparing their own timesheets. Initially research U.S. search demand; offer both 12-hour and 24-hour input formats.

**Positioning:** Fast work-time calculations with clear results, easy mobile entry, and printable timesheets. Market the actual experience; avoid claims that the site is an authoritative payroll or labor-law system.

## 2. Evidence and remaining validation

Published Semrush October 2026 snapshots estimate these monthly U.S. search volumes:

| Search phrase | Estimated monthly searches | Source |
| --- | ---: | --- |
| hours calculator | 165,000 | [CalculateHours report](https://www.semrush.com/website/calculatehours.com/overview/) |
| time clock calculator | 90,500 | [CalculateHours report](https://www.semrush.com/website/calculatehours.com/overview/) |
| time card calculator | 110,000 | [TimeCardCalculator report](https://www.semrush.com/website/timecardcalculator.net/overview/) |
| timesheet calculator | 49,500 | [TimeCardCalculator report](https://www.semrush.com/website/timecardcalculator.net/overview/) |

These are third-party estimates, not measured demand for our future site. Related queries overlap and should not be summed into a traffic forecast. Existing competitors already support many proposed features; the opportunity to rank has not been established.

Before substantial development, spend 4–6 hours on a bounded validation pass:

1. Collect 20–30 related queries spanning breaks, overnight shifts, two-week timesheets, clock-out times, and decimal-hour conversions.
2. Record source, retrieval date, country, estimated volume, seasonality where available, and current ranking pages. Leave unavailable metrics blank.
3. Distinguish organic ranking difficulty from Google Ads competition. Advertiser CPC is not publisher revenue.
4. Inspect the leading pages for the six intended tasks on desktop and mobile. Record specific usability gaps we can demonstrate, such as awkward keyboard entry, unclear overnight handling, or poor printing. Do not assume those gaps exist.
5. Map each distinct task to one page. Keep synonymous terms together.

**Decision gate:** proceed with the full six-tool build when at least three task clusters have documented demand and a credible product improvement. If evidence is weak, cap the experiment at a three-tool pilot using the strongest clusters. Do not expand into unrelated calculators to increase page count.

## 3. Launch tools and routes

| Tool / route | Inputs | Outputs and acceptance requirements |
| --- | --- | --- |
| Work Hours · `/work-hours-calculator/` | Start time, end time, next-day toggle, one or more unpaid-break durations | Gross duration, total unpaid breaks, net hours in h:mm and decimal form. Users can add/remove breaks and see how the result was calculated. |
| Biweekly Timecard · `/biweekly-timecard-calculator/` | Period start date; up to 14 dated rows with start/end times, next-day toggles, and unpaid breaks | Daily totals, two seven-day subtotals, period total, optional local save, print/save-as-PDF, and CSV download. Whole blank rows are non-working days; partially completed rows show errors. |
| Overnight Shift · `/overnight-shift-calculator/` | Start/end times and unpaid breaks, with next-day treatment explicit | Start-day/end-day labels, gross and net duration, and a short explanation of midnight handling. The default is next-day ending, but the user can change it. |
| Clock-Out Time · `/clock-out-calculator/` | Start time, target working duration, planned unpaid-break durations | Expected end time, next-day indicator when applicable, and a calculation breakdown. Explain that the target excludes unpaid breaks. |
| Decimal Hours · `/decimal-hours-converter/` | Either hours/minutes or decimal hours | Conversion in both directions. Show precision and any rounding applied. Include a small reference table in the HTML. |
| Add/Subtract Time · `/time-duration-calculator/` | A list of durations, each with plus/minus | Signed total duration, total minutes, and decimal hours. Durations may exceed 24 hours; they are not clock times. |

The work-hours page handles one shift. The timecard handles a pay period. The overnight page provides a specifically configured flow and midnight examples. Each must provide distinct utility and content. If two pages become substantially identical, merge them and redirect the retired route.

**Supporting routes:** `/`, `/how-calculations-work/`, `/about/`, `/privacy/`, `/terms/`, `/contact/`, and a useful 404 page. Provide a bug-report email address without offering live support or custom calculations. Keep email credentials outside the website.

**Deferred:** accounts, cloud saves, multiple employees, payroll integrations, automatic overtime rules, tax calculations, paid subscriptions, AI chat, multilingual pages, and generated pages for every input combination.

## 4. Calculation contract

Create a shared, independently testable TypeScript calculation module before the interfaces. All six tools must use it.

### Time and duration rules

- Store working durations as integer minutes. Sum minutes before rounding any displayed decimal result.
- Parse clock times explicitly. In 12-hour mode require AM/PM; in 24-hour mode accept 00:00–23:59. Reject invalid minutes and ambiguous input rather than guessing.
- Separate clock-time parsing from duration parsing. A duration such as 27:15 is valid; a clock time of 27:15 is not.
- Calculate shift duration as `endMinutes + (endDayOffset × 1440) − startMinutes`.
- Require an explicit next-day setting when an end time is earlier than its start time. Do not silently turn a likely typo into a long shift.
- Allow shifts from zero through 24 hours. Equal clock times mean zero hours on the same day or 24 hours when next-day is selected. Explain this beside the result. Reject shifts longer than 24 hours in the shift and timecard tools.
- Break inputs are nonnegative durations in minutes. Only unpaid breaks are entered for subtraction. They must not exceed the gross shift duration.
- The first release does not record break timestamps or multiple work segments within one day. This avoids ambiguous overlapping intervals. Add those features only if demand warrants them.
- Work-hours and overnight totals cannot be negative. The general add/subtract-duration tool can return a negative result.
- Cap duration-list entries and timesheet rows with documented limits. Suggested defaults: 100 duration entries and 14 timecard days. Validate finite, safe numeric bounds.

### Precision and calendar behavior

- Default decimal-hour display to two decimal places, with an optional four-place display. Keep the exact minute total visible. Never add rounded row decimals to calculate totals.
- Accept decimal hours to four places. Parse decimal text deterministically; convert to minutes by rounding to the nearest whole minute and show a rounding notice when needed. Resolve exact half-minute ties upward for nonnegative values.
- Timecard dates are calendar labels. Use date-only arithmetic so locale/time-zone changes cannot shift displayed dates.
- These tools calculate nominal wall-clock differences using 24-hour days. They do not correct for daylight-saving transitions or travel between time zones. State this beside overnight/date-related results and in methodology. Accurate elapsed-time calculations across DST require a future date-and-time-zone tool.
- The clock-out calculator adds target working minutes and unpaid-break minutes to the start time. Show the day offset rather than wrapping the clock without explanation.
- No automatic pay, overtime, or legally required rounding calculations in the launch version. Any future pay tool must have its own clearly specified rules and tests.

### Required examples and tests

| Case | Expected result |
| --- | --- |
| 09:00–17:30, 30-minute unpaid break | 8:00 net; 8.00 decimal hours |
| 22:00–06:30 next day, 30-minute break | 8:00 net |
| 12:00 AM and 12:00 PM | Parse as 00:00 and 12:00 respectively |
| 09:00–08:00, next-day disabled | Validation error |
| 08:00–08:00, same day / next day | 0:00 / 24:00 gross |
| 60-minute shift with 90 minutes of breaks | Validation error |
| 08:15 start, 8:00 target work, 0:45 unpaid breaks | 17:00 clock-out |
| 22:00 start, 8:00 target work, 0:30 unpaid breaks | 06:30 next day |
| Ten days of 7:30 each | 75:00 total; 75.00 decimal hours |
| Two separate one-minute rows | 0:02 total; 0.03 decimal hours, not 0.04 |
| 90 minutes / 1.25 decimal hours | 1.50 hours / 1:15 |
| 0.3333 decimal hours | Approximately 0:20; rounding disclosed |
| 7:45 + 8:30 − 0:15 | 16:00 |
| 0:15 − 0:30 | −0:15 |
| Missing start time with an entered end time | Incomplete-row error; no authoritative period total |

Also test add/remove rows, reset, invalid pasted values, locale formatting, and preservation of unrounded totals through exports.

## 5. User experience

Use one consistent page template: short title and purpose, tool, result breakdown, relevant actions, worked example, explanation, then related tools. The calculator should appear near the top on mobile.

- Use large labeled controls, clear focus states, and a predictable tab order. Preserve user input after an error.
- Make the timecard a table on wider screens and readable daily cards on narrow screens. Avoid horizontal scrolling for basic data entry.
- Show an explicit Calculate action. After the first successful calculation, updates may be live; clear or label a previous result as stale when inputs become invalid.
- Provide Reset, Copy result, and the applicable export actions. Confirm before discarding a populated timesheet.
- Announce calculated results and errors accessibly without announcing every keystroke.
- Target WCAG 2.2 AA: keyboard access, associated labels/errors, adequate contrast, visible focus, zoom support, and sufficiently large touch targets. Automated checks supplement manual keyboard and screen-reader review.
- Provide a no-JavaScript explanation, visible examples, and methodology; interactive calculations require JavaScript in this architecture.
- Print only the timesheet/result, dates, assumptions, and site attribution. Hide ads, navigation, and interactive controls. Support Letter and A4 through browser printing; PDF download in v1 means the browser's Save as PDF function.

**Local saving:** opt-in “Remember this timesheet on this device.” Store a versioned document in localStorage. Show when a saved draft is restored, provide Clear saved data, and handle blocked or corrupted storage without breaking calculations. Explain that browser data can be cleared and is not a backup. Keep names optional; do not request employer, address, or other unnecessary identifiers.

**CSV:** export dates, start/end values, day offset, unpaid-break minutes, net minutes, and decimal hours. Quote fields correctly and neutralize spreadsheet-formula prefixes in any user-supplied text. Export the same results shown on screen.

## 6. Technical architecture

| Layer | Choice | Purpose |
| --- | --- | --- |
| Page framework | Astro with static output | Generate crawlable HTML for tool descriptions, examples, and links |
| Interactive UI | React and TypeScript islands | Hydrate only calculator interfaces; share tested input and result components |
| Calculation engine | Pure TypeScript modules | Keep arithmetic independent of UI, dates, storage, and ads |
| Styling | Small shared CSS system | Consistent responsive forms, cards, tables, and print styles |
| Content | Markdown/content collections in Git | Review and update explanations alongside code |
| Hosting | Cloudflare Workers Static Assets | Serve the built site through a CDN without an application database |
| Tests | Vitest and Playwright; accessibility checks | Verify calculation correctness and actual browser workflows |
| Search measurement | Google Search Console | Monitor indexing, queries, impressions, and clicks |
| Product measurement | Minimal event analytics, selected at implementation | Measure completed calculations and exports without collecting inputs |

Astro's island model supports selectively interactive components. Cloudflare's current Astro documentation points new deployments toward Workers; use the supported static deployment workflow at implementation. Pin compatible stable dependencies and commit a lockfile. [Sources: Astro islands; Cloudflare Astro guide, linked below.]

Suggested repository organization:

- `src/lib/time/`: parsers, duration arithmetic, validation, formatting, and tests.
- `src/lib/storage/`: versioned local draft schema and recovery behavior.
- `src/components/calculators/`: the six tool interfaces and reusable controls.
- `src/components/`: page chrome, results, print layout, consent and ad components.
- `src/content/`: original methodology, examples, and page copy.
- `src/pages/`: public routes and static metadata.
- `public/`: icons, robots configuration, and approved ads.txt when available.
- `tests/e2e/`: calculation, storage, printing, export, and privacy checks.

Keep tool state out of URLs, request bodies, logs, analytics, and error reports. Load no AI inference API. No server-side calculation endpoint or database is needed for the launch scope. The code repository becomes the authoritative project record when implementation begins.

## 7. Search and content implementation

Build each page around a distinct task from the route table. Target related wording within the same page rather than creating duplicate pages for spelling variants.

For each tool, write an original introduction, input instructions, one or two verified examples, the actual calculation method, relevant limitations, and answers to useful questions. Add enough detail to complete the task; there is no arbitrary word-count target.

Technical deliverables:

- Static HTML containing meaningful page content and crawlable links, with unique titles and descriptions.
- Self-referencing canonical URLs; one HTTPS hostname and a consistent trailing-slash policy.
- A sitemap listing public canonical pages, plus production robots configuration.
- Tool-to-tool internal links where the next task is relevant.
- Breadcrumb structured data where it matches visible navigation. Do not promise FAQ or software rich results.
  (Updated 2026-12-11 at the owner's request: pages also carry WebSite, Organization, WebPage, HowTo and FAQPage data built from the visible copy, for Bing and AI answer engines. No SoftwareApplication data, since there are no ratings to support it.)
- A real 404 response, redirects for retired routes, and no indexable saved-input or print variants.
- Preview environments protected from public access where practical, with noindex headers as an additional indexing control. Remove preview restrictions only from the production deployment.
- Search Console ownership verification, sitemap submission, and inspection of representative production pages.

Google states that indexing and rankings are not guaranteed, and that search changes can take weeks or months. Canonicalization and sitemaps help communicate the intended URLs. [Sources: Google SEO guide and canonical guidance.]

Initial discovery work should fit the low-contact goal: useful internal linking, accurate descriptions, Search Console feedback, and optional self-service submissions to relevant tool directories that permit them. Do not budget on purchased links, spam outreach, or an automated article farm. Expand based on actual query impressions and unmet tasks.

## 8. Advertising and privacy

Build ad components early, but keep live ads disabled until the site and publisher account are approved and configured. A completed six-tool site does not guarantee AdSense approval; there is no assumed page-count shortcut.

1. Create an ad feature flag and reserved placements that do not move form controls when filled.
2. Start with one unit below the complete calculator/results area and an optional unit farther down the content. Keep advertising visually separate from Calculate, Copy, and Download controls.
3. Provide accurate About, Contact, Privacy, and Terms pages identifying the actual operator and vendors. Explain local storage separately from advertising and analytics data processing.
4. The owner completes AdSense account, identity/payment, and domain-verification steps when required. This is a launch dependency, not development work already performed.
5. Publish the exact authorized ads.txt entries returned by the network. Do not use invented publisher IDs.
6. Configure consent and privacy controls appropriate to the audience. Google requires a certified CMP for personalized ads in the EEA, UK, and Switzerland; use the current supported integration and verify its behavior before enabling those ads.
7. Verify accepted, declined, missing-consent, blocked-script, and ad-blocker states. Calculators and exports must still work.
8. Disable ads in development, automated tests, previews, and printed output. Do not refresh ads on each calculation or inflate pageviews.

Do not describe the entire website as sending no data: third-party advertising and analytics can transmit information even though calculator inputs remain local. Audit network requests and disable form capture, session replay, and input-containing error logs.

## 9. Measurement and success criteria

Track a small, documented event set: `tool_used` after the first successful calculation per page visit; `result_copied`; `export_requested` with format; and `validation_error` with a fixed error category. Allow only tool ID, event type, format, and fixed categories. Never include times, names, dates, totals, saved documents, or free text.

Measure:

- Search: indexed intended pages, impressions, non-branded clicks, query/page match, and country mix.
- Utility: successful calculation events and export requests relative to pageviews. Label these as observed interactions; a print request does not prove a PDF was saved.
- Reliability: calculation defects, client errors, failed deployments, and uptime.
- Monetization after approval: actual ad revenue, reported page RPM, and operating cost. Keep pageviews, sessions, and ad impressions distinct.

Review dates are decision points, not traffic promises:

| Checkpoint | Review and action |
| --- | --- |
| Launch | Six tools pass acceptance tests; production pages render and are crawlable; inputs are excluded from telemetry |
| Day 30 | Investigate indexing issues, broken flows, and errors; record a search baseline |
| Day 60 | Improve pages with relevant impressions and weak engagement; fix mismatched titles or unclear tool flows |
| Day 90 | Assess impressions/click trends, repeat-use signals where measurable, and actual revenue if ads are active; choose a bounded next investment |
| Month 6 | Continue expanding only if observed demand, usability, and upkeep justify the time; otherwise maintain the useful tools with a smaller effort budget or reconsider the niche |

Revenue planning uses scenarios, not guarantees. At an assumed $10 page RPM, 10,000 monthly pageviews produce $100 gross and 100,000 produce $1,000 gross before costs and taxes. Replace the assumption with actual reporting once ads are active. Larger traffic is an outcome to earn, not an MVP acceptance criterion.

## 10. Quality and release gates

- **Arithmetic:** all examples in Section 4 pass; invalid states never display a fresh-looking valid total. Include invariant tests such as adding a zero duration leaving totals unchanged and increasing an unpaid break decreasing net time by the same amount.
- **Browsers:** validate current desktop Chrome, Firefox, Safari, Android Chrome, and iOS Safari. Test mobile time inputs and local-storage failure paths explicitly.
- **Exports:** compare displayed, copied, printed, and CSV totals. Check a full 14-day period on Letter and A4.
- **Accessibility:** complete keyboard navigation and a screen-reader spot check of one single-shift tool and the timecard; fix blocking automated findings.
- **Performance:** target LCP ≤2.5 seconds, INP ≤200 ms, and CLS ≤0.1 at the 75th percentile when enough real-user data exists. Before that, use repeatable mobile lab checks without claiming a field-data pass. Recheck after ads are enabled.
- **Payload:** initial first-party JavaScript target ≤150 KB compressed per tool route; load only the active tool. Track third-party ad/consent overhead separately.
- **Search:** production canonicals and sitemap use the final domain; no preview URLs, accidental noindex directives, or missing HTML explanations.
- **Privacy:** browser-network inspection confirms no calculator inputs in analytics, logs, requests, or URLs. Ad/consent failure cannot disable the tool.
- **Operations:** deploy from Git, retain the previous production version, and verify a rollback. A global flag can disable ads independently of calculator releases.

## 11. Build sequence and effort

Estimates assume one experienced developer using AI assistance, a restrained visual design, and no external integrations. They include engineering/content work, not time waiting for search traffic or advertising approval.

| Phase | Deliverables | Estimate |
| --- | --- | ---: |
| 0. Validate and scope | Query evidence sheet, competitor observations, route map, pilot/full-build decision | 4–6 hours |
| 1. Foundation | Repository, static site, reusable page/form styles, preview deployment | 6–10 hours |
| 2. Calculation core | Parsing, validation, arithmetic, formatting, acceptance and invariant tests | 8–12 hours |
| 3. Six tools | Interfaces, mobile timecard, local saving, copy/print/CSV | 12–18 hours |
| 4. Content and search | Reviewed examples, methodology, metadata, internal links, sitemap, operator pages | 6–10 hours |
| 5. QA and public launch | Browser/accessibility/privacy checks, final domain, Search Console, monitoring, rollback | 6–10 hours |
| 6. Monetization | Approved ad setup, consent controls, ads.txt, production performance checks | 4–8 hours |
| **Total** | **Initial engineering and launch work** | **46–74 hours** |

At roughly eight hours per week, allow approximately 6–10 weeks. A smaller pilot can launch earlier. Ad-network reviews and search growth occur on separate schedules.

Implementation order within Phase 3: work-hours → overnight → clock-out → decimal conversion → duration arithmetic → biweekly timecard. Start the shared engine with the timecard's precision requirements even though its UI comes last.

## 12. Budget and upkeep

Set an initial operating-spend ceiling of **$50/month plus domain registration**, excluding developer time and any already-owned AI tools. This is a budget constraint, not a quote for service prices. Confirm current provider pricing before purchasing or enabling paid plans. Static hosting and browser-side calculations should make that ceiling practical at the validation stage, but monitor actual usage.

Avoid a permanently paid keyword subscription unless it materially improves decisions. One bounded research period can be sufficient for the initial query sheet; Search Console supplies first-party evidence after launch.

Plan an initial **1–2 hours per week** for the first three months to review data, resolve bugs, and improve pages. After the product stabilizes, aim for a monthly maintenance window with alerts for urgent failures. This is an operating target, not a guarantee of passive income.

Monthly maintenance: review dependency alerts, inspect search changes, check ads/consent status, verify one print/export flow, and review bug reports. Add one useful tool at a time when the evidence supports it.

## 13. Decisions and launch dependencies

| Item | Default in this plan | When needed |
| --- | --- | --- |
| Brand/domain | Working title only; choose an available, distinctive name | Before production metadata and public launch |
| Scope | Six tools; downscope to strongest three if validation is weak | End of Phase 0 |
| Framework/hosting | Astro, React, TypeScript; Cloudflare static deployment | Phase 1 |
| Pay calculations | Deferred; duration calculations only | Fixed for v1 |
| Persistence | Optional local save, no account or cloud storage | Phase 3 |
| Public operator/contact details | Owner supplies accurate details and a bug-report mailbox | Phase 4 |
| Analytics | Minimal events; vendor selected against privacy and cost constraints | Phase 5 |
| Advertising | AdSense first; other networks considered using their requirements at that time | Phase 6 |

These decisions do not block prototyping the engine and page template. Domain purchases, public deployment, and account setup belong to implementation; this document does not perform them.

## 14. Developer handoff checklist

- [ ] Finish the bounded keyword/competition validation and commit the evidence sheet.
- [ ] Confirm route ownership: one primary page per distinct task.
- [ ] Set up static output, a shared page template, and an isolated calculation module.
- [ ] Implement the calculation contract and verify the expected-result table.
- [ ] Build and test the six interfaces, starting with a single-shift flow.
- [ ] Add local saving, storage recovery, copy, print, and safe CSV output.
- [ ] Review each example and explanation against the actual engine.
- [ ] Finish operator pages, metadata, sitemap, redirects, and production headers.
- [ ] Run browser, accessibility, performance, and network-privacy checks.
- [ ] Deploy to the selected domain, verify Search Console, and record a baseline.
- [ ] Complete approved advertising/consent setup and recheck performance.
- [ ] Schedule the 30-, 60-, and 90-day reviews and document operating costs.

## Reference links

Market sources and technical documentation were consulted December 10, 2026. Market estimates are snapshots; recheck provider requirements and integrations during implementation.

- [Semrush: CalculateHours traffic and keyword report](https://www.semrush.com/website/calculatehours.com/overview/)
- [Semrush: TimeCardCalculator traffic and keyword report](https://www.semrush.com/website/timecardcalculator.net/overview/)
- [Existing TimeCardCalculator feature reference](https://www.timecardcalculator.net/)
- [Astro: islands architecture](https://docs.astro.build/en/concepts/islands/)
- [Cloudflare: Astro on Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/astro/)
- [Google: SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)
- [Google: canonical URL guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)
- [Google: generative AI content guidance](https://developers.google.com/search/docs/fundamentals/using-gen-ai-content/)
- [Google: AdSense eligibility](https://support.google.com/adsense/answer/9724?hl=en)
- [Google: AdSense program policies](https://support.google.com/adsense/answer/48182?hl=en)
- [Google: publisher consent requirements](https://support.google.com/adsense/answer/13554116?hl=en)
- [Google: ads.txt guide](https://support.google.com/adsense/answer/12171612?hl=en)
- [Google: page RPM definition](https://support.google.com/adsense/answer/112030?hl=en)
- [Google web.dev: Web Vitals](https://web.dev/articles/vitals)
