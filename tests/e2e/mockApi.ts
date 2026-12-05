// The mocked screener API (LLD 9.1): route handlers that answer /v1/screener/bonds and
// /v1/screener/facets on the page's own origin from the fixtures, and record every call, so a test
// can assert exactly which requests the page sent. A request to any other origin is aborted and
// recorded, so a test can assert there were none. Nothing reaches a real API.
import type { Page } from '@playwright/test';
import bondsPage1 from './fixtures/bonds-page-1.json' with { type: 'json' };
import bondsPage2 from './fixtures/bonds-page-2.json' with { type: 'json' };
import facets from './fixtures/facets.json' with { type: 'json' };
import groupPage1 from './fixtures/group-page-1.json' with { type: 'json' };
import groupPage2 from './fixtures/group-page-2.json' with { type: 'json' };
import groupsPage1 from './fixtures/groups-page-1.json' with { type: 'json' };

/**
 * FIXTURES are the mock API's bodies: two bonds pages joined by a token, the facets, one page of
 * issuer groups (`groupBy=issuer`), and the two pages of its first group's expansion joined by a
 * token. The grouped bodies are a small list of their own: the facets' counts do not describe them.
 */
export const FIXTURES = {
  bondsPage1,
  bondsPage2,
  facets,
  groupsPage1,
  groupPage1,
  groupPage2,
} as const;

/** PAGE_2_TOKEN is the first page's nextToken, which asks for the second page. */
export const PAGE_2_TOKEN = bondsPage1.nextToken;

/** PAGED_GROUP_KEY is the issuer group whose expansion has two pages. */
export const PAGED_GROUP_KEY = groupsPage1.groups[0]?.groupKey ?? '';

/** GROUP_PAGE_2_TOKEN is the expansion's first page's nextToken, which asks for its second page. */
export const GROUP_PAGE_2_TOKEN = groupPage1.nextToken;

/**
 * FIXED_NOW is the clock every test starts from: the day after the fixtures' latest trade date, so
 * the stale banner is hidden whatever the wall clock says.
 */
export const FIXED_NOW = new Date('2026-11-28T06:00:00Z');

/** ApiCall is one request the page sent to the mocked API; unknown endpoints are 'other'. */
export interface ApiCall {
  readonly endpoint: 'bonds' | 'facets' | 'other';
  readonly params: URLSearchParams;
}

/** Traffic is what the page asked for: the mocked API calls and the URLs of other origins. */
export interface Traffic {
  readonly calls: ApiCall[];
  readonly foreign: string[];
}

/** ENDPOINTS maps the mocked paths to their names. */
const ENDPOINTS: Readonly<Record<string, ApiCall['endpoint']>> = {
  '/v1/screener/bonds': 'bonds',
  '/v1/screener/facets': 'facets',
};

/**
 * bodyOf returns the fixture a call asks for, or null for an unknown endpoint, group or page token:
 * `group` with the paged group's key pages through its expansion, `groupBy=issuer` answers the
 * groups page, and otherwise the bonds pages.
 */
function bodyOf(endpoint: ApiCall['endpoint'], params: URLSearchParams): unknown {
  if (endpoint === 'facets') {
    return facets;
  }
  if (endpoint === 'other') {
    return null;
  }
  const token = params.get('pageToken');
  const group = params.get('group');
  if (group !== null) {
    if (group !== PAGED_GROUP_KEY) {
      return null;
    }
    return token === null ? groupPage1 : token === GROUP_PAGE_2_TOKEN ? groupPage2 : null;
  }
  if (params.get('groupBy') === 'issuer') {
    return token === null ? groupsPage1 : null;
  }
  if (token === null) {
    return bondsPage1;
  }
  return token === PAGE_2_TOKEN ? bondsPage2 : null;
}

/** MockOptions change the mock's answers: `failOnce` answers the first call it matches with 500. */
export interface MockOptions {
  readonly failOnce?: (call: ApiCall) => boolean;
}

/**
 * mockScreenerApi routes the page's /v1/screener/* requests on `origin` to the fixtures, aborts
 * every request to another origin, and returns the traffic it records. An unknown endpoint or page
 * token is answered 400, so a wrong request fails the test visibly instead of reaching the static
 * server. With `options.failOnce`, the first matching call is answered 500 instead.
 */
export async function mockScreenerApi(
  page: Page,
  origin: string,
  options: MockOptions = {},
): Promise<Traffic> {
  const traffic: Traffic = { calls: [], foreign: [] };
  let failed = false;
  await page.route(
    (url) => url.origin !== origin,
    async (route) => {
      traffic.foreign.push(route.request().url());
      await route.abort('blockedbyclient');
    },
  );
  await page.route(`${origin}/v1/screener/**`, async (route) => {
    const url = new URL(route.request().url());
    const endpoint = ENDPOINTS[url.pathname] ?? 'other';
    const call: ApiCall = { endpoint, params: url.searchParams };
    traffic.calls.push(call);
    if (!failed && options.failOnce?.(call) === true) {
      failed = true;
      await route.fulfill({ status: 500, contentType: 'application/problem+json', body: '{}' });
      return;
    }
    const body = bodyOf(endpoint, url.searchParams);
    await route.fulfill(
      body === null
        ? { status: 400, contentType: 'application/problem+json', body: '{}' }
        : { status: 200, contentType: 'application/json', body: JSON.stringify(body) },
    );
  });
  return traffic;
}

/**
 * openScreener fixes the page's clock at `now`, mocks the API on `origin` with `options` and opens
 * the screener; it returns the recorded traffic.
 */
export async function openScreener(
  page: Page,
  origin: string,
  now = FIXED_NOW,
  options: MockOptions = {},
): Promise<Traffic> {
  await page.clock.setFixedTime(now);
  const traffic = await mockScreenerApi(page, origin, options);
  await page.goto('/');
  return traffic;
}
