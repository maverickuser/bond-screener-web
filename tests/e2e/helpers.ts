// Helpers shared by the Playwright specs: the `test` every spec uses, which fails any test whose
// page sent a request to another origin; the site's origin, the rows on screen, and the requests
// the page sent, read from the mock's recorded traffic (tests/e2e/mockApi.ts).
import { test as base, expect, type Page, type Request } from '@playwright/test';
import type { ApiCall, Traffic } from './mockApi';

export { expect };

/**
 * test is Playwright's test with one automatic fixture: it records every request the page sends to
 * an origin other than the site's (the mock aborts them) and, after the test body, fails the test
 * unless there were none. Every spec imports this `test`, so no test can leave the check out.
 */
export const test = base.extend<{ sameOriginOnly: undefined }>({
  sameOriginOnly: [
    async ({ page, baseURL }, use) => {
      const origin = originOf(baseURL);
      const foreign: string[] = [];
      const record = (request: Request): void => {
        if (new URL(request.url()).origin !== origin) {
          foreign.push(request.url());
        }
      };
      page.on('request', record);
      await use(undefined);
      page.off('request', record);
      expect(foreign, 'requests to other origins').toEqual([]);
    },
    { auto: true },
  ],
});

/** DEBOUNCE_MS is the query lifecycle's and the URL writer's 250 ms window (LLD 4.1, 3.3). */
export const DEBOUNCE_MS = 250;

/** originOf returns the origin of the configured base URL. */
export function originOf(baseURL: string | undefined): string {
  return new URL(baseURL ?? '').origin;
}

/** isinsOf returns the ISINs of a fixture page, in the API's order. */
export function isinsOf(page: { readonly items: readonly { readonly isin: string }[] }): string[] {
  return page.items.map((bond) => bond.isin);
}

/** shownIsins returns the ISINs of the rows on screen, in order. */
export function shownIsins(page: Page): Promise<string[]> {
  return page.locator('.bond-row .bond-isin').allTextContents();
}

/** urlSearch returns the page's query string as URLSearchParams text, '' for none. */
export function urlSearch(page: Page): string {
  return new URL(page.url()).searchParams.toString();
}

/** callText returns a call as "endpoint query", such as "bonds ratingGrade=AA" or "facets ". */
export function callText(call: ApiCall): string {
  return `${call.endpoint} ${call.params.toString()}`;
}

/**
 * callsSince returns the calls sent after the first `from`, as `callText`, in the order sent. Tests
 * poll it until it equals the calls a change should send, and compare it again once the page shows
 * the answer, so a call sent with them but not expected fails the test.
 */
export function callsSince(traffic: Traffic, from: number): string[] {
  return traffic.calls.slice(from).map(callText);
}

/**
 * settle advances a paused clock past the 250 ms window, so a change's debounced calls are sent and
 * the URL writer's window closes (the next change pushes a new history entry).
 */
export async function settle(page: Page): Promise<void> {
  await page.clock.runFor(DEBOUNCE_MS);
}
