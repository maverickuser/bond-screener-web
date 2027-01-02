// The mocked screener API (LLD 9.1): route handlers that answer /v1/screener/bonds and
// /v1/screener/facets on the page's own origin from the fixtures, and record every call, so a test
// can assert exactly which requests the page sent. A request to any other origin is aborted and
// recorded, so a test can assert there were none. Nothing reaches a real API.
import type { Page } from '@playwright/test';
import bondDetailMatured from './fixtures/bond-detail-matured.json' with { type: 'json' };
import bondDetailNoFaceValue from './fixtures/bond-detail-no-face-value.json' with { type: 'json' };
import bondDetailPartialRedemption from './fixtures/bond-detail-partial-redemption.json' with { type: 'json' };
import bondDetailQuantity4 from './fixtures/bond-detail-quantity-4.json' with { type: 'json' };
import bondDetailStale from './fixtures/bond-detail-stale.json' with { type: 'json' };
import bondDetailMismatch from './fixtures/bond-detail-mismatch.json' with { type: 'json' };
import bondDetailRepaired from './fixtures/bond-detail-repaired.json' with { type: 'json' };
import bondsSchedule from './fixtures/bonds-schedule.json' with { type: 'json' };
import bondDetailTooClose from './fixtures/bond-detail-too-close.json' with { type: 'json' };
import bondDetail from './fixtures/bond-detail.json' with { type: 'json' };
import volumesIssuer from './fixtures/volumes-issuer-3m.json' with { type: 'json' };
import volumesNotTraded from './fixtures/volumes-not-traded.json' with { type: 'json' };
import volumesSixMonths from './fixtures/volumes-6m.json' with { type: 'json' };
import volumesSizeFilter from './fixtures/volumes-size-filter.json' with { type: 'json' };
import volumes from './fixtures/volumes.json' with { type: 'json' };
import bondsEmpty from './fixtures/bonds-empty.json' with { type: 'json' };
import bondsPage1 from './fixtures/bonds-page-1.json' with { type: 'json' };
import bondsPage2 from './fixtures/bonds-page-2.json' with { type: 'json' };
import bondsTooClose from './fixtures/bonds-too-close.json' with { type: 'json' };
import facetsEmpty from './fixtures/facets-empty.json' with { type: 'json' };
import facetsFiltered from './fixtures/facets-filtered.json' with { type: 'json' };
import facets from './fixtures/facets.json' with { type: 'json' };
import groupPage1 from './fixtures/group-page-1.json' with { type: 'json' };
import groupPage2 from './fixtures/group-page-2.json' with { type: 'json' };
import groupsPage1 from './fixtures/groups-page-1.json' with { type: 'json' };

/**
 * FIXTURES are the mock API's bodies: two bonds pages joined by a token, the facets, one page of
 * issuer groups (`groupBy=issuer`), and the two pages of its first group's expansion joined by a
 * token. The grouped bodies are a small list of their own: the facets' counts do not describe them.
 * Page 1 holds one recorded default (`DEFAULT_ISIN`: CRISIL rates it AAA and ICRA D), and the second
 * issuer group counts two. Tests answer with the others through `answer`: `facetsFiltered` describes
 * a filtered query whose rows are `bondsPage2`, with agency counts that add up to more than its
 * match count (a bond rated by several agencies is counted under each); `bondsEmpty` and
 * `facetsEmpty` are a query nothing matches, whose groups count the bonds that match the other
 * filters, for the empty state's suggestions.
 */
export const FIXTURES = {
  bondsPage1,
  bondsPage2,
  bondsEmpty,
  bondsTooClose,
  facets,
  facetsFiltered,
  facetsEmpty,
  groupsPage1,
  groupPage1,
  groupPage2,
  bondDetail,
  bondDetailQuantity4,
  bondDetailPartialRedemption,
  bondDetailMatured,
  bondDetailStale,
  bondDetailNoFaceValue,
  bondDetailTooClose,
  bondsSchedule,
  bondDetailRepaired,
  bondDetailMismatch,
} as const;

/** DETAIL_ISIN is the bond whose details the mock answers for 1 and 4 bonds (decision 0006). */
export const DETAIL_ISIN = bondDetail.bond.isin;

/**
 * withYield gives a details fixture bond-detail.json's available yield, so the sums it is served
 * with are stated (decision 0043). Specs of its missing yield answer with the fixture itself.
 */
function withYield<T extends typeof bondDetailQuantity4 | typeof bondDetailPartialRedemption>(
  detail: T,
) {
  return {
    ...detail,
    bond: { ...detail.bond, ytm: bondDetail.bond.ytm, noYieldReason: null },
    yieldToMaturity: bondDetail.yieldToMaturity,
  };
}

/**
 * DERIVED_DETAILS are the other bonds whose details the mock answers, for one bond only (decision
 * 0012): a part repayment, a matured bond, a stale and thinly traded price, and no face value. Their
 * volume series are the default fixtures, except the one without a face value, whose default series
 * traded on no day (`volumes-not-traded.json`); any other ISIN is a 404.
 */
export const DERIVED_DETAILS: Readonly<Record<string, unknown>> = {
  [bondDetailPartialRedemption.bond.isin]: withYield(bondDetailPartialRedemption),
  [bondDetailMatured.bond.isin]: bondDetailMatured,
  [bondDetailStale.bond.isin]: bondDetailStale,
  [bondDetailNoFaceValue.bond.isin]: bondDetailNoFaceValue,
};

/** PAGE_2_TOKEN is the first page's nextToken, which asks for the second page. */
export const PAGE_2_TOKEN = bondsPage1.nextToken;

/** PAGED_GROUP_KEY is the issuer group whose expansion has two pages. */
export const PAGED_GROUP_KEY = groupsPage1.groups[0]?.groupKey ?? '';

/** DEFAULT_ISIN is page 1's bond with a recorded default: CRISIL rates it AAA and ICRA rates it D. */
export const DEFAULT_ISIN = 'INE003T07003';

/** GROUP_PAGE_2_TOKEN is the expansion's first page's nextToken, which asks for its second page. */
export const GROUP_PAGE_2_TOKEN = groupPage1.nextToken;

/**
 * FIXED_NOW is the clock every test starts from: the day after the fixtures' latest trade date, as
 * the fixtures' `latestTradeAgeDays: 1` says. The stale banner follows the API's `stale` only.
 */
export const FIXED_NOW = new Date('2026-11-28T06:00:00Z');

/** ApiCall is one request the page sent to the mocked API; unknown endpoints are 'other'. */
export interface ApiCall {
  readonly endpoint: 'bonds' | 'facets' | 'bond' | 'volumes' | 'position' | 'other';
  /** isin is the path ISIN of a bond details, volume series or position call. */
  readonly isin?: string;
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
function bodyOf(
  endpoint: ApiCall['endpoint'],
  params: URLSearchParams,
  isin: string | undefined,
): unknown {
  if (endpoint === 'facets') {
    return facets;
  }
  if (endpoint === 'bond') {
    const quantity = params.get('quantity');
    if (isin !== DETAIL_ISIN) {
      return quantity === null ? (DERIVED_DETAILS[isin ?? ''] ?? null) : null;
    }
    return quantity === null
      ? bondDetail
      : quantity === '4'
        ? withYield(bondDetailQuantity4)
        : null;
  }
  if (endpoint === 'volumes') {
    // The bond without a face value traded on no day of its default series (I-WEB-20)
    if (isin === bondDetailNoFaceValue.bond.isin && params.toString() === '') {
      return volumesNotTraded;
    }
    // The defaults answer the bond's 3 months; 6 months, the issuer and one size range have their own
    const answers: Readonly<Record<string, unknown>> = {
      '': volumes,
      'period=6M': volumesSixMonths,
      'scope=ISSUER': volumesIssuer,
      'maxUnits=10&minUnits=5': volumesSizeFilter,
    };
    return answers[params.toString()] ?? null;
  }
  // A position answer depends on the list: a test that opens a bond from a list gives it
  if (endpoint === 'position' || endpoint === 'other') {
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

/**
 * MockAnswer replaces a fixture answer: an error status, another body (answered 200), or a network
 * failure (the request is aborted, so `fetch` rejects with a TypeError).
 */
export type MockAnswer =
  { readonly status: number } | { readonly body: unknown } | { readonly network: true };

/**
 * MockOptions change the mock's answers: `failOnce` answers the first call it matches with 500;
 * `answer` answers a call it returns an answer for, and leaves the others to the fixtures.
 */
export interface MockOptions {
  readonly failOnce?: (call: ApiCall) => boolean;
  readonly answer?: (call: ApiCall) => MockAnswer | undefined | Promise<MockAnswer | undefined>;
}

/**
 * answerInTurn returns an `answer` that gives the calls `match` accepts the `answers` in turn, one
 * per call, and leaves every later call to the fixtures; for example a 429, a 429, then the fixture.
 */
export function answerInTurn(
  match: (call: ApiCall) => boolean,
  answers: readonly MockAnswer[],
): (call: ApiCall) => MockAnswer | undefined {
  let next = 0;
  return (call) => {
    if (!match(call) || next >= answers.length) {
      return undefined;
    }
    next += 1;
    return answers[next - 1];
  };
}

/** HeldAnswers answer calls only when the test releases them, one release per call. */
export interface HeldAnswers {
  readonly answer: (call: ApiCall) => Promise<MockAnswer | undefined>;
  /** release lets the oldest held call (or the next one to arrive) be answered. */
  release(): void;
}

/**
 * heldInTurn holds every call `match` accepts until the test releases it, then gives it the next of
 * `answers`, or the fixture once they are used up. A test whose clock is paused can then advance
 * the clock while the next call is held, knowing no further retry can be sent meanwhile.
 */
export function heldInTurn(
  match: (call: ApiCall) => boolean,
  answers: readonly MockAnswer[],
): HeldAnswers {
  const waiting: (() => void)[] = [];
  let credits = 0;
  let next = 0;
  return {
    answer: async (call) => {
      if (!match(call)) {
        return undefined;
      }
      const turn = next;
      next += 1;
      if (credits > 0) {
        credits -= 1;
      } else {
        await new Promise<void>((resolve) => {
          waiting.push(resolve);
        });
      }
      return answers[turn];
    },
    release: () => {
      const resolve = waiting.shift();
      if (resolve === undefined) {
        credits += 1;
      } else {
        resolve();
      }
    },
  };
}

/** isFirstPage matches a bonds call for a list's first page: no page token and no group. */
export function isFirstPage(call: ApiCall): boolean {
  return call.endpoint === 'bonds' && !call.params.has('pageToken') && !call.params.has('group');
}

/**
 * dataAgeAnswer returns an `answer` that gives the facets call and each bonds call for the list's
 * first page or its next page the fixture with the API's `latestTradeAgeDays` and `stale` replaced
 * (decision 0012), and leaves every other call to the fixtures.
 */
export function dataAgeAnswer(
  latestTradeAgeDays: number,
  stale: boolean,
): (call: ApiCall) => MockAnswer | undefined {
  const age = { latestTradeAgeDays, stale };
  return (call) => {
    if (call.endpoint === 'facets') {
      return { body: { ...facets, ...age } };
    }
    if (call.endpoint !== 'bonds' || call.params.has('group') || call.params.has('groupBy')) {
      return undefined;
    }
    const token = call.params.get('pageToken');
    const body = token === null ? bondsPage1 : token === PAGE_2_TOKEN ? bondsPage2 : null;
    return body === null ? undefined : { body: { ...body, ...age } };
  };
}

/**
 * mockScreenerApi routes the page's /v1/screener/* requests on `origin` to the fixtures, aborts
 * every request to another origin, and returns the traffic it records. An unknown endpoint or page
 * token is answered 400, so a wrong request fails the test visibly instead of reaching the static
 * server. With `options.failOnce`, the first matching call is answered 500 instead, and a call
 * `options.answer` answers gets that answer.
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
    const series = /^\/v1\/screener\/bonds\/([^/]+)\/volumes$/.exec(url.pathname);
    const position = /^\/v1\/screener\/bonds\/([^/]+)\/position$/.exec(url.pathname);
    const detail = series ?? position ?? /^\/v1\/screener\/bonds\/([^/]+)$/.exec(url.pathname);
    const endpoint =
      series !== null
        ? 'volumes'
        : position !== null
          ? 'position'
          : detail === null
            ? (ENDPOINTS[url.pathname] ?? 'other')
            : 'bond';
    const call: ApiCall =
      detail === null
        ? { endpoint, params: url.searchParams }
        : { endpoint, params: url.searchParams, isin: decodeURIComponent(detail[1] ?? '') };
    traffic.calls.push(call);
    if (!failed && options.failOnce?.(call) === true) {
      failed = true;
      await route.fulfill({ status: 500, contentType: 'application/problem+json', body: '{}' });
      return;
    }
    const answer = await options.answer?.(call);
    const unknown =
      call.isin !== undefined && call.isin !== DETAIL_ISIN && !(call.isin in DERIVED_DETAILS);
    if (answer === undefined && unknown) {
      await route.fulfill({ status: 404, contentType: 'application/problem+json', body: '{}' });
      return;
    }
    if (answer !== undefined) {
      if ('network' in answer) {
        await route.abort('failed');
      } else if ('status' in answer) {
        await route.fulfill({
          status: answer.status,
          contentType: 'application/problem+json',
          body: '{}',
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(answer.body),
        });
      }
      return;
    }
    const body = bodyOf(endpoint, url.searchParams, call.isin);
    await route.fulfill(
      body === null
        ? { status: 400, contentType: 'application/problem+json', body: '{}' }
        : { status: 200, contentType: 'application/json', body: JSON.stringify(body) },
    );
  });
  return traffic;
}

/** INSTALL_LEAD_MS is how far before `now` a paused clock is installed. */
const INSTALL_LEAD_MS = 60_000;

/**
 * OpenOptions add to the mock's options the path to open (a shared link, `/` by default) and the
 * clock: 'fixed' keeps the date at `now` while timers run, 'paused' also stops the timers at `now`,
 * so the 250 ms debounce, the URL writer's window and the retry waits run only when the test
 * advances the clock (`page.clock.runFor`).
 */
export interface OpenOptions extends MockOptions {
  readonly path?: string;
  readonly clock?: 'fixed' | 'paused';
}

/**
 * openScreener fixes the page's clock at `now` (or pauses it there), mocks the API on `origin` with
 * `options` and opens the screener at `options.path`; it returns the recorded traffic.
 */
export async function openScreener(
  page: Page,
  origin: string,
  now = FIXED_NOW,
  options: OpenOptions = {},
): Promise<Traffic> {
  if (options.clock === 'paused') {
    // The installed clock runs until it is paused, so it starts a minute early: pausing at `now`
    // must never be a step into the past, whatever the time between the two calls.
    await page.clock.install({ time: new Date(now.getTime() - INSTALL_LEAD_MS) });
    await page.clock.pauseAt(now);
  } else {
    await page.clock.setFixedTime(now);
  }
  const traffic = await mockScreenerApi(page, origin, options);
  // Most specs use filters in sections that start closed: open every section as it appears
  await page.addInitScript(() => {
    new MutationObserver(() => {
      for (const details of document.querySelectorAll('.rail-section > details:not([data-seen])')) {
        details.setAttribute('data-seen', '');
        details.setAttribute('open', '');
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(options.path ?? '/');
  return traffic;
}
