/// <reference lib="dom" />
// I-WEB-14 (LLD 7): the built JS is at most 200 KB gzipped (scripts/check_bundle.mjs, which also
// fails `make build`), and First Contentful Paint of the built site is below 2 s under the LLD's
// network throttling: CDP emulation of 4 Mbit/s down, 1.5 Mbit/s up and a 150 ms round trip, on
// Chromium only (CDP is Chromium's). Lab only: real-user p75 is not measured (tech debt).
// The DOM library types the callbacks that run in the page (page.evaluate).
import { checkBundle } from '../../scripts/check_bundle.mjs';
import { expect, originOf, test } from './helpers';
import { openScreener } from './mockApi';

/** FCP_BUDGET_MS is LLD 7's First Contentful Paint bound. */
const FCP_BUDGET_MS = 2000;

/** THROTTLING is LLD 7's network: bytes per second down and up, and the round trip in ms. */
const THROTTLING = {
  offline: false,
  downloadThroughput: 4_000_000 / 8,
  uploadThroughput: 1_500_000 / 8,
  latency: 150,
} as const;

test('I-WEB-14: the built JS is at most 200 KB gzipped', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'the build is the same for every browser');

  const result = await checkBundle('dist');

  expect(result.message).toContain('within the 200000-byte budget');
  expect(result.totalBytes).toBeLessThanOrEqual(200_000);
});

test('I-WEB-14: First Contentful Paint under 4 Mbit/s down, 1.5 Mbit/s up and 150 ms is below 2 s', async ({
  page,
  baseURL,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'network throttling uses the Chrome DevTools Protocol');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', THROTTLING);

  await openScreener(page, originOf(baseURL));
  await expect(page.locator('.bond-row').first()).toBeVisible();
  // The browser's own paint timing, measured from the navigation's start.
  const fcp = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        new PerformanceObserver((list) => {
          const entry = list.getEntriesByName('first-contentful-paint')[0];
          if (entry !== undefined) {
            resolve(entry.startTime);
          }
        }).observe({ type: 'paint', buffered: true });
      }),
  );
  test.info().annotations.push({ type: 'fcp-ms', description: fcp.toFixed(0) });

  expect(fcp).toBeGreaterThan(THROTTLING.latency);
  expect(fcp).toBeLessThan(FCP_BUDGET_MS);
});
