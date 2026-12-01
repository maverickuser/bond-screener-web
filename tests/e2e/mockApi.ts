// The mocked screener API (LLD 9.1): route handlers that answer /v1/screener/bonds and
// /v1/screener/facets on the page's own origin from the fixtures, and record every call, so a test
// can assert exactly which requests the page sent. Nothing reaches a real API.
import type { Page } from '@playwright/test';
import bondsPage1 from './fixtures/bonds-page-1.json' with { type: 'json' };
import bondsPage2 from './fixtures/bonds-page-2.json' with { type: 'json' };
import facets from './fixtures/facets.json' with { type: 'json' };

/** FIXTURES are the mock API's bodies: two bonds pages joined by a token, and the facets. */
export const FIXTURES = { bondsPage1, bondsPage2, facets } as const;

/** PAGE_2_TOKEN is the first page's nextToken, which asks for the second page. */
export const PAGE_2_TOKEN = bondsPage1.nextToken;

/** ApiCall is one request the page sent to the mocked API. */
export interface ApiCall {
  readonly endpoint: 'bonds' | 'facets';
  readonly origin: string;
  readonly params: URLSearchParams;
}

/** bondsBody returns the bonds page a query asks for, or null for an unknown token. */
function bondsBody(params: URLSearchParams): unknown {
  const token = params.get('pageToken');
  if (token === null) {
    return bondsPage1;
  }
  return token === PAGE_2_TOKEN ? bondsPage2 : null;
}

/**
 * mockScreenerApi routes the page's /v1/screener/* requests to the fixtures and returns the list it
 * records each call in. An unknown endpoint or page token is answered 400, so a wrong request fails
 * the test visibly instead of reaching the static server.
 */
export async function mockScreenerApi(page: Page): Promise<ApiCall[]> {
  const calls: ApiCall[] = [];
  await page.route('**/v1/screener/**', async (route) => {
    const url = new URL(route.request().url());
    const endpoint = url.pathname === '/v1/screener/bonds' ? 'bonds' : 'facets';
    calls.push({ endpoint, origin: url.origin, params: url.searchParams });
    const body =
      url.pathname === '/v1/screener/facets'
        ? facets
        : url.pathname === '/v1/screener/bonds'
          ? bondsBody(url.searchParams)
          : null;
    await route.fulfill(
      body === null
        ? { status: 400, contentType: 'application/problem+json', body: '{}' }
        : { status: 200, contentType: 'application/json', body: JSON.stringify(body) },
    );
  });
  return calls;
}
