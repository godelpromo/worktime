import { defineConfig, devices } from '@playwright/test';

// A dedicated port, so the tests never attach to a dev or preview server that is already running.
const PORT = 4399;
// A second build with measurement switched on (a made-up property ID), for tests/e2e/measurement.spec.ts.
const MEASURED_PORT = 4398;
const MEASURED_SPEC = /measurement\.spec\.ts/;
const allBrowsers = process.env.E2E_ALL_BROWSERS === '1';

/**
 * End-to-end tests run against the built site, served by scripts/serve-dist.mjs. Most
 * run against the default preview build, where measurement and ads are off. The
 * measurement tests run against a second build made the way production is, with a
 * made-up Google Analytics property; they stub every Google address, so nothing is sent.
 * Chromium (desktop and a phone-sized viewport) runs by default. Set
 * E2E_ALL_BROWSERS=1 to add Firefox and WebKit after `npx playwright install`.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    timezoneId: 'America/Los_Angeles',
    locale: 'en-US',
  },
  projects: [
    { name: 'desktop-chromium', testIgnore: MEASURED_SPEC, use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', testIgnore: MEASURED_SPEC, use: { ...devices['Pixel 7'] } },
    ...(allBrowsers
      ? [
          { name: 'desktop-firefox', testIgnore: MEASURED_SPEC, use: { ...devices['Desktop Firefox'] } },
          { name: 'desktop-webkit', testIgnore: MEASURED_SPEC, use: { ...devices['Desktop Safari'] } },
          { name: 'mobile-webkit', testIgnore: MEASURED_SPEC, use: { ...devices['iPhone 14'] } },
        ]
      : []),
    {
      name: 'measured-chromium',
      testMatch: MEASURED_SPEC,
      use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${MEASURED_PORT}` },
    },
  ],
  webServer: {
    command: `npm run build && npm run build:measured && node scripts/serve-dist.mjs ${PORT} dist ${MEASURED_PORT} dist-measured`,
    url: `http://localhost:${PORT}/`,
    // Always build first: the tests must run against the current code, never a stale build.
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
