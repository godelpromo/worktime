import { defineConfig, devices } from '@playwright/test';

// A dedicated port, so the tests never attach to a dev or preview server that is already running.
const PORT = 4399;
const allBrowsers = process.env.E2E_ALL_BROWSERS === '1';

/**
 * End-to-end tests run against the production build, served by scripts/serve-dist.mjs.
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
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] } },
    ...(allBrowsers
      ? [
          { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'] } },
          { name: 'desktop-webkit', use: { ...devices['Desktop Safari'] } },
          { name: 'mobile-webkit', use: { ...devices['iPhone 14'] } },
        ]
      : []),
  ],
  webServer: {
    command: `npm run build && node scripts/serve-dist.mjs ${PORT}`,
    url: `http://localhost:${PORT}/`,
    // Always build first: the tests must run against the current code, never a stale build.
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
