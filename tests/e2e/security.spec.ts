/// <reference lib="dom" />
// I-WEB-13 (LLD 6): the built site, served with the production headers, reports no CSP violation
// and sends every request to its own origin, the API calls included (connect-src 'self'). The
// headers come from infra/application/site-headers.json, the file the CloudFront response-headers
// policy reads, through `vite preview` (vite.config.ts); this spec checks they arrive unchanged.
// The page's clock is fixed.
// The DOM library types the callbacks that run in the page (page.evaluate).
import { type Page, type Request } from '@playwright/test';
import siteHeaders from '../../infra/application/site-headers.json' with { type: 'json' };
import { expect, originOf, test } from './helpers';
import { openScreener } from './mockApi';

/** CSP_CONSOLE matches the console messages a browser logs for a blocked resource or script. */
const CSP_CONSOLE = /content.security.policy|refused to (load|execute|apply|connect)/i;

/** Window with the violations the init script records. */
interface ViolationWindow {
  cspViolations?: string[];
}

/**
 * recordViolations makes the page record every `securitypolicyviolation` event, from the first
 * script on, as "directive blocked-uri".
 */
async function recordViolations(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const target = window as ViolationWindow;
    target.cspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      target.cspViolations?.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
}

/** violations returns the violations the page recorded. */
function violations(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as ViolationWindow).cspViolations ?? ['not recording']);
}

/** lowerCased returns the headers with lower-case names, as Playwright reports them. */
function lowerCased(headers: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );
}

test('I-WEB-13: served with the production headers, the page reports no CSP violation while it loads, pages, groups and opens a detail, the drawer and a popover, and every request is same-origin', async ({
  page,
  baseURL,
}) => {
  const origin = originOf(baseURL);
  const requests: string[] = [];
  const consoleErrors: string[] = [];
  page.on('request', (request: Request) => requests.push(request.url()));
  page.on('console', (message) => {
    if (CSP_CONSOLE.test(message.text())) {
      consoleErrors.push(message.text());
    }
  });
  await recordViolations(page);
  const documentResponse = page.waitForResponse((response) => response.url() === `${origin}/`);
  const traffic = await openScreener(page, origin);

  // The document arrives with exactly the production headers.
  const headers = (await documentResponse).headers();
  const expected = lowerCased(siteHeaders);
  expect(Object.fromEntries(Object.keys(expected).map((name) => [name, headers[name]]))).toEqual(
    expected,
  );
  expect(headers['access-control-allow-origin']).toBeUndefined();

  // Exercise every part of the page that sets styles or loads anything.
  await expect(page.locator('.bond-row')).toHaveCount(50);
  await page.locator('.bond-row').last().scrollIntoViewIfNeeded();
  await expect(page.locator('.bond-row')).toHaveCount(60);
  await page.locator('.bond-row').first().click();
  await expect(page.locator('.detail-row')).toHaveCount(1);
  await page
    .getByRole('button', { name: /^About / })
    .first()
    .click();
  await expect(page.getByRole('dialog').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Group by issuer' }).click();
  await page.locator('.group-row').first().click();
  await expect(page.locator('.group-more button')).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle');

  expect(await violations(page)).toEqual([]);
  expect(consoleErrors).toEqual([]);
  // The build has no inline script or style element (LLD 6).
  expect(await page.locator('script:not([src]), style').count()).toBe(0);
  // Every request, the API calls included, went to the site's own origin.
  expect(traffic.calls.map((call) => call.endpoint)).toContain('facets');
  expect(requests.filter((url) => new URL(url).origin !== origin)).toEqual([]);
  expect(requests.some((url) => url.endsWith('.woff2'))).toBe(true);
  expect(requests.some((url) => new URL(url).pathname.startsWith('/v1/screener/'))).toBe(true);
});

test('I-WEB-13: the script, style and font files are served with the production headers too', async ({
  page,
  baseURL,
}) => {
  const origin = originOf(baseURL);
  const assets = new Map<string, Record<string, string>>();
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname;
    if (/\.(js|css|woff2)$/.test(path)) {
      assets.set(path.split('.').pop() ?? '', response.headers());
    }
  });
  await openScreener(page, origin);
  await expect(page.locator('.bond-row')).toHaveCount(50);
  await page.evaluate(() => document.fonts.ready);

  const expected = lowerCased(siteHeaders);
  expect([...assets.keys()].sort()).toEqual(['css', 'js', 'woff2']);
  for (const headers of assets.values()) {
    expect(Object.fromEntries(Object.keys(expected).map((name) => [name, headers[name]]))).toEqual(
      expected,
    );
  }
});
