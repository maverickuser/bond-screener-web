import { defineConfig, devices } from '@playwright/test';

// Integration tests (LLD 9.1, testing strategy I-WEB-*): Playwright drives the production build,
// served by `vite preview` on one local origin; each test mocks /v1/screener/* on that origin by
// route interception (tests/e2e/mockApi.ts). `make test-integration` builds the site first.
// `vite preview` sends the production headers of LLD 6 (vite.config.ts), so every test runs under
// the production CSP. The responsive spec (I-WEB-10) also runs in WebKit with an iPhone profile.
const PORT = 4173;
const ORIGIN = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  forbidOnly: Boolean(process.env['CI']),
  retries: 0,
  reporter: 'list',
  timeout: 30_000,
  use: { baseURL: ORIGIN, trace: 'retain-on-failure' },
  webServer: {
    command: `node_modules/.bin/vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: ORIGIN,
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    {
      name: 'webkit-iphone',
      use: { ...devices['iPhone 15'] },
      testMatch: [
        'responsive.spec.ts',
        'bond-page.spec.ts',
        'trading-chart.spec.ts',
        'schedule-repair.spec.ts',
      ],
    },
  ],
});
