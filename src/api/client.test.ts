// U-WEB-02: the HTTP client (LLD 3.2, AC-3) with a fake fetch and fake timers: same-origin GETs with
// credentials omitted, the error kinds, the 10 s timeout, a superseded abort and the body shape checks.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyFilters } from '../domain/filters';
import { DEFAULT_SORT } from '../domain/sort';
import type {
  BondDetailView,
  BondPageView,
  BondView,
  FacetsView,
  VolumesView,
} from '../domain/viewTypes';
import { HttpScreenerClient, TIMEOUT_MS, type FetchFn, type Timers } from './client';
import { ApiError } from './errors';
import type { BondsRequest, FacetsRequest } from './queries';
import { isBondDetail, isBondPage, isBondPosition, isFacets, isVolumes } from './shape';

/** bondRow is one bond row with every property present. */
function bondRow(): BondView {
  const rating = {
    grade: 'AA',
    notch: 'AA+',
    text: 'IND AA+/Stable',
    agency: 'INDIA_RATINGS',
    agencyName: 'INDIA RATING AND RESEARCH PVT. LTD',
    ratingDate: '2025-02-15',
    outlook: 'Stable',
  } as const;
  return {
    isin: 'INE831R08076',
    issuerName: 'ADITYA BIRLA HOUSING FINANCE LIMITED',
    bseScripCode: '976009',
    rating,
    ratings: [rating],
    couponRate: { value: 8.94, unit: 'PERCENT' },
    incomePerLakhFaceValuePerYear: 8940,
    interestFrequency: 'YEARLY',
    structure: 'REGULAR',
    redemptionDate: '2029-06-08',
    timeToMaturity: { value: 2.5, unit: 'YEARS' },
    matured: false,
    lastTrade: { tradeDate: '2026-11-27', closePrice: 114200, faceValue: 100000, tradedVolume: 14 },
    tradedVolume: 120,
    backing: 'UNSECURED',
    repaymentPriority: 'SUBORDINATED',
    issuerType: 'NON_PSU',
    defaultOnRecord: false,
    creditEnhanced: false,
    scheduleNote: null,
    noYieldReason: null,
    ytm: { value: 0.0769, percent: 7.69, reason: null },
    bseShortName: null,
    industry: null,
    taxTreatment: 'NOT_KNOWN',
    sharesListed: 'NOT_KNOWN',
  };
}

/** volumesBody is a volume series with one bar and a band. */
function volumesBody(): VolumesView {
  return {
    latestTradeDate: '2026-11-27',
    asOfDate: '2026-11-28',
    scope: 'BOND',
    period: '3M',
    bucket: 'DAY',
    firstDay: '2026-08-28',
    lastDay: '2026-11-27',
    bondCount: 1,
    totalUnits: 40,
    bars: [
      {
        firstDay: '2026-11-27',
        lastDay: '2026-11-27',
        units: 40,
        heightPercent: 100,
        inRange: null,
      },
    ],
    band: { low: 40, high: 40, lowPercent: 100, highPercent: 100 },
    range: null,
    statistics: {
      firstTradedDay: '2026-11-27',
      marketDays: 1,
      daysTraded: 1,
      longestNoTradeDays: 0,
      lastTradedDay: '2026-11-27',
    },
    chart: null,
  };
}

/** detailBody is one bond's details with every property present and a null of each kind. */
function detailBody(): BondDetailView {
  const amounts = { interest: 894, principal: 0, total: 894 };
  return {
    latestTradeDate: '2026-11-27',
    asOfDate: '2026-11-28',
    volumePeriod: '1M',
    bond: bondRow(),
    lastTradeAgeDays: 1,
    priceStale: false,
    thinlyTraded: false,
    outstandingFaceValue: { value: 100000, basis: 'ORIGINAL_FACE_VALUE', changedOn: null },
    issueDate: '2019-06-10',
    yieldToMaturity: {
      status: 'AVAILABLE',
      reason: null,
      priceDate: '2026-11-27',
      priceAgeDays: 1,
      settlementDate: '2026-11-30',
      cleanPrice: 1000,
      accruedInterest: 12.5,
      dirtyPrice: 1012.5,
      vwapPrice: 1001.25,
      streetYieldCompounding: 'YEARLY',
      priceBasis: 'CLEAN',
      priceBasisSource: 'SOURCE',
      xirr: { value: 0.0769, percent: 7.69, reason: null },
      streetYield: { value: 0.0751, percent: 7.51, reason: null },
      vwapYield: { value: 0.0762, percent: 7.62, reason: null },
      calculationVersion: 1,
      computedAt: '2026-12-21T06:00:00Z',
    },
    names: { bondName: null, bseShortName: null, formerIssuerNames: [] },
    issuer: {
      cin: null,
      sharesListed: 'NOT_KNOWN',
      nature: null,
      industry: { macro: null, sector: null, industry: null, basicIndustry: null },
    },
    issue: {
      mode: null,
      scheduledOpeningDate: null,
      scheduledClosingDate: null,
      actualClosingDate: null,
    },
    tax: { taxFree: null, incomeTaxSection: null },
    guarantee: { status: null, guarantors: [] },
    redemption: { type: null, defaulted: null, callOption: null, putOption: null },
    securityCover: { value: { value: 100, unit: 'PERCENT' }, basis: null },
    collateralAssets: [{ assetType: 'Receivables', description: null, remarks: null }],
    trading: { issuerBondCount: 2, periods: [{ period: '1W', bond: 0, issuer: null }] },
    cashFlows: {
      quantity: 1,
      payments: [
        {
          repair: null,
          dueDate: '2027-06-08',
          kind: 'INTEREST',
          perBond: amounts,
          forQuantity: amounts,
        },
      ],
      totalPerBond: amounts,
      totalForQuantity: { interest: null, principal: null, total: null },
      youPay: 114200,
      youReceive: null,
      youEarn: null,
      youGetBack: null,
    },
  };
}

/** bondPage is a list page of one row. */
function bondPage(): BondPageView {
  return {
    latestTradeDate: '2026-11-27',
    asOfDate: '2026-11-28',
    latestTradeAgeDays: 1,
    stale: false,
    volumePeriod: '1M',
    items: [bondRow()],
    groups: null,
    nextToken: 'djEK',
  };
}

/** groupPage is a group-mode page: one single-bond group and one unnamed group. */
function groupPage(): BondPageView {
  return {
    ...bondPage(),
    items: [],
    groups: [
      {
        groupKey: 'i.QUJD',
        issuerName: 'ABC',
        bondCount: 1,
        bestRating: { grade: 'AA', notch: 'AA+' },
        worstRating: { grade: 'AA', notch: 'AA+' },
        couponRange: {
          min: { value: 8.94, unit: 'PERCENT' },
          max: { value: 8.94, unit: 'PERCENT' },
        },
        maturityRange: { earliest: '2029-06-08', latest: '2029-06-08' },
        tradedVolume: 120,
        issuerType: 'NON_PSU',
        defaultOnRecordCount: 0,
        bond: bondRow(),
      },
      {
        groupKey: 'n',
        issuerName: null,
        bondCount: 2,
        bestRating: null,
        worstRating: null,
        couponRange: null,
        maturityRange: null,
        tradedVolume: 0,
        issuerType: 'NOT_KNOWN',
        defaultOnRecordCount: 0,
        bond: null,
      },
    ],
    nextToken: null,
  };
}

/** facetsBody is a facets response with every property present. */
function facetsBody(): FacetsView {
  return {
    latestTradeDate: '2026-11-27',
    asOfDate: '2026-11-28',
    latestTradeAgeDays: 1,
    stale: false,
    totals: { matching: 812, ratedAOrBetter: 640, issuers: 233 },
    groups: {
      ratingGrade: [{ value: 'AAA', count: 120 }],
      ratingAgency: [{ value: 'CRISIL', count: 210 }],
      issuerType: [],
      security: [],
      seniority: [],
      interestFrequency: [],
      structure: [],
      taxTreatment: [],
      sharesListed: [],
    },
    issuers: [{ name: 'ADITYA BIRLA HOUSING FINANCE LIMITED', count: 12 }],
    industries: [],
    industryNotKnownCount: 0,
    couponHistogram: { bins: [{ from: 15.5, to: null, count: 1 }], unknownCount: 40 },
    priceHistogram: { bins: [], unknownCount: 0 },
    creditEnhancedCount: 0,
    maturityHistogram: {
      bins: [{ fromMonths: 0, toMonths: 6, count: 50 }],
      unknownCount: 10,
      maturedCount: 0,
    },
  };
}

/** bondsRequest is a request for the first page of grouped rows sorted by coupon. */
const bondsRequest: BondsRequest = {
  filters: { ...emptyFilters(), ratingGrades: ['AAA'] },
  sort: { key: 'coupon' },
  volumePeriod: '1M',
  mode: { kind: 'groups' },
};

/** facetsRequest is a facets request with an issuer search. */
const facetsRequest: FacetsRequest = { filters: emptyFilters(), issuerSearch: 'tata' };

/** Call is one recorded fetch call. */
interface Call {
  readonly url: string;
  readonly init: RequestInit;
}

/** json returns a response holding `body` as JSON with `status`. */
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': status < 300 ? 'application/json' : 'application/problem+json' },
  });
}

/**
 * fakeFetch returns a fetch that records its calls and answers with `answer`; when `answer` is
 * omitted it never answers and rejects with the signal's reason once aborted, as fetch does.
 */
function fakeFetch(answer?: (call: Call) => Promise<Response>): { fetch: FetchFn; calls: Call[] } {
  const calls: Call[] = [];
  const fetch: FetchFn = (url, init) => {
    const call = { url, init };
    calls.push(call);
    if (answer !== undefined) {
      return answer(call);
    }
    return new Promise((_, reject) => {
      const signal = init.signal as AbortSignal;
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
  };
  return { fetch, calls };
}

/** fakeTimers returns timers whose pending callbacks run on fire(). */
function fakeTimers(): Timers & { fire(): void; pending(): number; delays: number[] } {
  const callbacks = new Map<number, () => void>();
  const delays: number[] = [];
  let next = 0;
  return {
    delays,
    setTimeout(callback, ms) {
      next += 1;
      callbacks.set(next, callback);
      delays.push(ms);
      return next;
    },
    clearTimeout(handle) {
      callbacks.delete(handle as number);
    },
    fire() {
      const due = [...callbacks.values()];
      callbacks.clear();
      due.forEach((callback) => callback());
    },
    pending: () => callbacks.size,
  };
}

/** clientAnswering returns a client whose fetch resolves with `response` and its fake timers. */
function clientAnswering(response: () => Response) {
  const timers = fakeTimers();
  const fake = fakeFetch(() => Promise.resolve(response()));
  return {
    client: new HttpScreenerClient({ fetch: fake.fetch, timers }),
    calls: fake.calls,
    timers,
  };
}

/** failure returns what a promise rejects with. */
async function failure(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected the call to fail');
}

/** signal returns a fresh, unaborted signal. */
function signal(): AbortSignal {
  return new AbortController().signal;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('HttpScreenerClient requests', () => {
  it('lists bonds with a relative same-origin GET, credentials omitted and nothing else set', async () => {
    const { client, calls, timers } = clientAnswering(() => json(groupPage()));
    await expect(client.listBonds(bondsRequest, signal())).resolves.toEqual(groupPage());
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe('/v1/screener/bonds?groupBy=issuer&ratingGrade=AAA&sort=coupon');
    const init = calls[0]?.init;
    expect(Object.keys(init ?? {}).sort()).toEqual(['credentials', 'method', 'signal']);
    expect(init?.method).toBe('GET');
    expect(init?.credentials).toBe('omit');
    expect(timers.delays).toEqual([TIMEOUT_MS]);
    expect(timers.pending()).toBe(0);
  });

  it('gets facets with the filters and issuerSearch only', async () => {
    const { client, calls } = clientAnswering(() => json(facetsBody()));
    await expect(client.getFacets(facetsRequest, signal())).resolves.toEqual(facetsBody());
    expect(calls[0]?.url).toBe('/v1/screener/facets?issuerSearch=tata');
    expect(calls[0]?.init.credentials).toBe('omit');
  });

  it("gets one bond's details by its path ISIN, with quantity only when it is not 1", async () => {
    const { client, calls } = clientAnswering(() => json(detailBody()));
    await expect(
      client.getBondDetail({ isin: 'INE831R08076', quantity: 1 }, signal()),
    ).resolves.toEqual(detailBody());
    await client.getBondDetail({ isin: 'INE831R08076', quantity: 25 }, signal());
    expect(calls.map((call) => call.url)).toEqual([
      '/v1/screener/bonds/INE831R08076',
      '/v1/screener/bonds/INE831R08076?quantity=25',
    ]);
    expect(calls[0]?.init.credentials).toBe('omit');
  });

  it("gets a volume series by the bond's path ISIN, with the choices that are not defaults", async () => {
    const { client, calls } = clientAnswering(() => json(volumesBody()));
    await expect(
      client.getVolumes(
        { isin: 'INE831R08076', scope: 'BOND', period: '3M', bucket: 'DAY' },
        signal(),
      ),
    ).resolves.toEqual(volumesBody());
    await client.getVolumes(
      { isin: 'INE831R08076', scope: 'ISSUER', period: '12M', bucket: 'MONTH' },
      signal(),
    );
    expect(calls.map((call) => call.url)).toEqual([
      '/v1/screener/bonds/INE831R08076/volumes',
      '/v1/screener/bonds/INE831R08076/volumes?bucket=MONTH&period=12M&scope=ISSUER',
    ]);
    expect(calls[1]?.init.credentials).toBe('omit');
  });

  it('reports a bond outside the universe as a client error with status 404', async () => {
    const { client } = clientAnswering(() => new Response('{}', { status: 404 }));
    expect(
      await failure(client.getBondDetail({ isin: 'INE000000000', quantity: 1 }, signal())),
    ).toMatchObject({ kind: 'client', status: 404 });
  });

  it('uses the browser fetch and timers by default', async () => {
    vi.useFakeTimers();
    const browserFetch = vi.fn(() => Promise.resolve(json(bondPage())));
    vi.stubGlobal('fetch', browserFetch);
    const page = await new HttpScreenerClient().listBonds(
      { filters: emptyFilters(), sort: DEFAULT_SORT, volumePeriod: '1M', mode: { kind: 'bonds' } },
      signal(),
    );
    expect(page).toEqual(bondPage());
    expect(browserFetch).toHaveBeenCalledWith(
      '/v1/screener/bonds',
      expect.objectContaining({ credentials: 'omit' }),
    );
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('HttpScreenerClient errors', () => {
  it.each([
    [429, 'throttled'],
    [503, 'unavailable'],
    [400, 'client'],
    [403, 'client'],
    [404, 'client'],
    [500, 'server'],
    [502, 'server'],
    [504, 'server'],
  ])('maps status %i to %s with its status', async (status, kind) => {
    const { client, timers } = clientAnswering(() =>
      json({ type: 'about:blank', title: 'Problem', status }, status),
    );
    const error = await failure(client.listBonds(bondsRequest, signal()));
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind, status, name: 'ApiError' });
    expect(timers.pending()).toBe(0);
  });

  it('maps a TypeError from fetch to network, without a status', async () => {
    const timers = fakeTimers();
    const { fetch } = fakeFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    const error = await failure(
      new HttpScreenerClient({ fetch, timers }).getFacets(facetsRequest, signal()),
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'network', message: 'screener call failed: network' });
    expect((error as ApiError).status).toBeUndefined();
  });

  it('rethrows any other error from fetch untouched', async () => {
    const thrown = new RangeError('unexpected');
    const { fetch } = fakeFetch(() => Promise.reject(thrown));
    const client = new HttpScreenerClient({ fetch, timers: fakeTimers() });
    expect(await failure(client.listBonds(bondsRequest, signal()))).toBe(thrown);
  });

  it('aborts a call unanswered in 10 seconds as a timeout', async () => {
    const timers = fakeTimers();
    const { fetch, calls } = fakeFetch();
    const pending = new HttpScreenerClient({ fetch, timers }).listBonds(bondsRequest, signal());
    expect(timers.delays).toEqual([10_000]);
    timers.fire();
    const error = await failure(pending);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'timeout' });
    expect((calls[0]?.init.signal as AbortSignal).aborted).toBe(true);
  });

  it('times out while the body is still arriving', async () => {
    const timers = fakeTimers();
    let response: Response | undefined;
    const { fetch } = fakeFetch((call) => {
      const body = new ReadableStream({
        start(controller) {
          const callSignal = call.init.signal as AbortSignal;
          callSignal.addEventListener('abort', () => controller.error(callSignal.reason));
        },
      });
      response = new Response(body, { status: 200 });
      vi.spyOn(response, 'json');
      return Promise.resolve(response);
    });
    const pending = new HttpScreenerClient({ fetch, timers }).getFacets(facetsRequest, signal());
    await vi.waitFor(() => expect(response?.json).toHaveBeenCalled());
    timers.fire();
    expect(await failure(pending)).toMatchObject({ kind: 'timeout' });
  });

  it('rethrows the AbortError of a request superseded while its body arrives untouched', async () => {
    const controller = new AbortController();
    let response: Response | undefined;
    const { fetch } = fakeFetch((call) => {
      const body = new ReadableStream({
        start(stream) {
          const callSignal = call.init.signal as AbortSignal;
          callSignal.addEventListener('abort', () => stream.error(callSignal.reason));
        },
      });
      response = new Response(body, { status: 200 });
      vi.spyOn(response, 'json');
      return Promise.resolve(response);
    });
    const pending = new HttpScreenerClient({ fetch, timers: fakeTimers() }).listBonds(
      bondsRequest,
      controller.signal,
    );
    await vi.waitFor(() => expect(response?.json).toHaveBeenCalled());
    controller.abort();
    const error = await failure(pending);
    expect(error).not.toBeInstanceOf(ApiError);
    expect(error).toBe(controller.signal.reason);
  });

  it('maps a body whose number is not finite after JSON.parse to server', async () => {
    const text = JSON.stringify(bondPage()).replace('"tradedVolume":120', '"tradedVolume":1e999');
    expect(text).toContain('1e999');
    const { client } = clientAnswering(() => new Response(text, { status: 200 }));
    const error = await failure(client.listBonds(bondsRequest, signal()));
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'server' });
  });

  it('rethrows the AbortError of a superseded request untouched', async () => {
    const timers = fakeTimers();
    const { fetch } = fakeFetch();
    const controller = new AbortController();
    const pending = new HttpScreenerClient({ fetch, timers }).listBonds(
      bondsRequest,
      controller.signal,
    );
    controller.abort();
    const error = await failure(pending);
    expect(error).not.toBeInstanceOf(ApiError);
    expect(error).toBe(controller.signal.reason);
    expect((error as DOMException).name).toBe('AbortError');
    expect(timers.pending()).toBe(0);
  });

  it('rethrows the abort reason when the signal was aborted before the call', async () => {
    const { fetch, calls } = fakeFetch((call) =>
      Promise.reject((call.init.signal as AbortSignal).reason as Error),
    );
    const controller = new AbortController();
    controller.abort();
    const error = await failure(
      new HttpScreenerClient({ fetch, timers: fakeTimers() }).getFacets(
        facetsRequest,
        controller.signal,
      ),
    );
    expect(error).toBe(controller.signal.reason);
    expect((calls[0]?.init.signal as AbortSignal).aborted).toBe(true);
  });

  it('stops listening to the caller signal once the call is done', async () => {
    const controller = new AbortController();
    const remove = vi.spyOn(controller.signal, 'removeEventListener');
    const { client } = clientAnswering(() => json(bondPage()));
    await client.listBonds(bondsRequest, controller.signal);
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
  });

  it('maps a body that is not JSON to server', async () => {
    const { client } = clientAnswering(() => new Response('<html>', { status: 200 }));
    const error = await failure(client.listBonds(bondsRequest, signal()));
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'server' });
  });

  it('maps a TypeError while reading the body to network', async () => {
    const response = json(bondPage());
    vi.spyOn(response, 'json').mockRejectedValue(new TypeError('network error'));
    const { client } = clientAnswering(() => response);
    expect(await failure(client.listBonds(bondsRequest, signal()))).toMatchObject({
      kind: 'network',
    });
  });

  it('maps a bonds body of the wrong shape to server', async () => {
    const { client } = clientAnswering(() => json(facetsBody()));
    expect(await failure(client.listBonds(bondsRequest, signal()))).toMatchObject({
      kind: 'server',
    });
  });

  it('maps a facets body of the wrong shape to server', async () => {
    const { client } = clientAnswering(() => json(bondPage()));
    expect(await failure(client.getFacets(facetsRequest, signal()))).toMatchObject({
      kind: 'server',
    });
  });
});

/** withoutKey returns a copy of `value` without its property `key`. */
function withoutKey(value: object, key: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value).filter(([name]) => name !== key));
}

describe('response shape checks', () => {
  it('accept list pages, group pages and facets with every required property', () => {
    expect(isBondPage(bondPage())).toBe(true);
    expect(isBondPage(groupPage())).toBe(true);
    expect(isBondPage({ ...bondPage(), latestTradeDate: null, nextToken: null, items: [] })).toBe(
      true,
    );
    expect(isFacets(facetsBody())).toBe(true);
    expect(isFacets({ ...facetsBody(), latestTradeDate: null })).toBe(true);
  });

  it('accept properties the view types do not name', () => {
    expect(isBondPage({ ...bondPage(), extra: 1 })).toBe(true);
  });

  it.each(Object.keys(bondPage()))('reject a page without %s', (key) => {
    expect(isBondPage(withoutKey(bondPage(), key))).toBe(false);
  });

  it.each(Object.keys(bondRow()))('reject a row without %s', (key) => {
    expect(isBondPage({ ...bondPage(), items: [withoutKey(bondRow(), key)] })).toBe(false);
  });

  it('U-WEB-50 (decision 0021): accept a schedule note and a repair, refuse a missing one', () => {
    const note = { status: 'REPAIRED', title: 't', text: 'x' };
    expect(isBondPage({ ...bondPage(), items: [{ ...bondRow(), scheduleNote: note }] })).toBe(true);
    expect(isBondPage({ ...bondPage(), items: [{ ...bondRow(), scheduleNote: {} }] })).toBe(false);
    const detail = detailBody();
    const [payment] = detail.cashFlows.payments;
    const withPayment = (changed: unknown) => ({
      ...detail,
      cashFlows: { ...detail.cashFlows, payments: [changed] },
    });
    const repair = { type: 'ADDED', publishedInterest: null, text: 'x' };
    expect(isBondDetail(withPayment({ ...payment, repair }))).toBe(true);
    expect(isBondDetail(withPayment(withoutKey(payment as object, 'repair')))).toBe(false);
    expect(
      isBondDetail(withPayment({ ...payment, repair: withoutKey(repair, 'publishedInterest') })),
    ).toBe(false);
  });

  it('U-WEB-55: requires noYieldReason, a string or null', () => {
    const passes = (row: object) => isBondPage({ ...bondPage(), items: [row] });
    const { noYieldReason, ...without } = bondRow();
    expect(noYieldReason).toBeNull();
    expect(passes({ ...without, noYieldReason: null })).toBe(true);
    expect(passes({ ...without, noYieldReason: 'Why.' })).toBe(true);
    expect(passes(without)).toBe(false);
    expect(passes({ ...without, noYieldReason: 1 })).toBe(false);
  });

  it('accept bond details with every property, nulls included, and no payment', () => {
    const detail = detailBody();
    expect(isBondDetail(detail)).toBe(true);
    expect(
      isBondDetail({
        ...detail,
        latestTradeDate: null,
        issueDate: null,
        yieldToMaturity: {
          status: 'AVAILABLE',
          reason: null,
          priceDate: '2026-11-27',
          priceAgeDays: 1,
          settlementDate: '2026-11-30',
          cleanPrice: 1000,
          accruedInterest: 12.5,
          dirtyPrice: 1012.5,
          vwapPrice: 1001.25,
          streetYieldCompounding: 'YEARLY',
          priceBasis: 'CLEAN',
          priceBasisSource: 'SOURCE',
          xirr: { value: 0.0769, percent: 7.69, reason: null },
          streetYield: { value: 0.0751, percent: 7.51, reason: null },
          vwapYield: { value: 0.0762, percent: 7.62, reason: null },
          calculationVersion: 1,
          computedAt: '2026-12-21T06:00:00Z',
        },
        names: { bondName: null, bseShortName: null, formerIssuerNames: [] },
        issuer: {
          cin: null,
          sharesListed: 'NOT_KNOWN',
          nature: null,
          industry: { macro: null, sector: null, industry: null, basicIndustry: null },
        },
        issue: {
          mode: null,
          scheduledOpeningDate: null,
          scheduledClosingDate: null,
          actualClosingDate: null,
        },
        tax: { taxFree: null, incomeTaxSection: null },
        guarantee: { status: null, guarantors: [] },
        redemption: { type: null, defaulted: null, callOption: null, putOption: null },
        securityCover: null,
        collateralAssets: [],
        cashFlows: { ...detail.cashFlows, payments: [] },
      }),
    ).toBe(true);
  });

  it.each(Object.keys(detailBody()))('reject bond details without %s', (key) => {
    expect(isBondDetail(withoutKey(detailBody(), key))).toBe(false);
  });

  it('reject bond details with a malformed payment, amount or trading period', () => {
    const detail = detailBody();
    const flows = detail.cashFlows;
    const [payment] = flows.payments;
    expect(
      isBondDetail({
        ...detail,
        cashFlows: { ...flows, payments: [{ ...payment, perBond: null }] },
      }),
    ).toBe(false);
    expect(
      isBondDetail({ ...detail, cashFlows: { ...flows, totalPerBond: { total: '894' } } }),
    ).toBe(false);
    expect(
      isBondDetail({ ...detail, trading: { issuerBondCount: 2, periods: [{ period: '1W' }] } }),
    ).toBe(false);
    expect(isBondDetail({ ...detail, bond: null })).toBe(false);
  });

  it('accept a volume series with every property, and one with no bar and no band', () => {
    expect(isVolumes(volumesBody())).toBe(true);
    expect(isVolumes({ ...volumesBody(), bars: [], band: null })).toBe(true);
  });

  it.each(Object.keys(volumesBody()))('reject a volume series without %s', (key) => {
    expect(isVolumes(withoutKey(volumesBody(), key))).toBe(false);
  });

  it('reject a volume series with a malformed bar or band', () => {
    const body = volumesBody();
    expect(isVolumes({ ...body, bars: [{ firstDay: '2026-11-27', units: 40 }] })).toBe(false);
    expect(isVolumes({ ...body, band: { low: 1, high: 2 } })).toBe(false);
  });

  it.each(Object.keys(facetsBody()))('reject facets without %s', (key) => {
    expect(isFacets(withoutKey(facetsBody(), key))).toBe(false);
  });

  it('U-WEB-02 (decision 0012): accept a page and facets whose data age is null, refuse one without it', () => {
    const noAge = { latestTradeDate: null, latestTradeAgeDays: null, stale: null };
    expect(isBondPage({ ...bondPage(), ...noAge })).toBe(true);
    expect(isFacets({ ...facetsBody(), ...noAge })).toBe(true);
    for (const key of ['latestTradeAgeDays', 'stale']) {
      expect(isBondPage(withoutKey(bondPage(), key))).toBe(false);
      expect(isFacets(withoutKey(facetsBody(), key))).toBe(false);
    }
    expect(isBondPage({ ...bondPage(), latestTradeAgeDays: '1' })).toBe(false);
    expect(isFacets({ ...facetsBody(), stale: 'false' })).toBe(false);
  });

  it('U-WEB-25 (decision 0012): accept each face-value basis, null and each youGetBack', () => {
    const detail = detailBody();
    const flows = detail.cashFlows;
    for (const basis of ['PARTIAL_REDEMPTION', 'FULL_REDEMPTION', 'LAST_TRADE']) {
      const face = { value: 0, basis, changedOn: basis === 'LAST_TRADE' ? null : '2026-06-10' };
      expect(isBondDetail({ ...detail, outstandingFaceValue: face })).toBe(true);
    }
    expect(
      isBondDetail({
        ...detail,
        lastTradeAgeDays: null,
        priceStale: null,
        outstandingFaceValue: null,
      }),
    ).toBe(true);
    for (const comparedWithYouPay of ['MORE', 'LESS', 'SAME']) {
      const sums = { youReceive: 1185, youEarn: 0, youGetBack: { comparedWithYouPay, by: 0 } };
      expect(isBondDetail({ ...detail, cashFlows: { ...flows, ...sums } })).toBe(true);
    }
    expect(isBondDetail({ ...detail, cashFlows: { ...flows, youPay: null } })).toBe(true);
    // A smaller return: youEarn is negative and youGetBack says LESS by a positive amount (W-1 R4)
    const less = {
      youPay: 100010,
      youReceive: 1185,
      youEarn: -98825,
      youGetBack: { comparedWithYouPay: 'LESS', by: 98825 },
    };
    expect(isBondDetail({ ...detail, cashFlows: { ...flows, ...less } })).toBe(true);
  });

  it.each(['youPay', 'youReceive', 'youEarn', 'youGetBack'])(
    'U-WEB-25 (decision 0012): reject cash flows without %s',
    (key) => {
      const detail = detailBody();
      expect(isBondDetail({ ...detail, cashFlows: withoutKey(detail.cashFlows, key) })).toBe(false);
    },
  );

  it('U-WEB-25 (decision 0012): reject a malformed face value, youGetBack or flag', () => {
    const detail = detailBody();
    const flows = detail.cashFlows;
    const face = { value: 100000, basis: 'ORIGINAL_FACE_VALUE', changedOn: null };
    for (const key of Object.keys(face)) {
      expect(isBondDetail({ ...detail, outstandingFaceValue: withoutKey(face, key) })).toBe(false);
    }
    expect(isBondDetail({ ...detail, outstandingFaceValue: { ...face, value: null } })).toBe(false);
    const getBack = { comparedWithYouPay: 'LESS', by: 1 };
    for (const key of Object.keys(getBack)) {
      const youGetBack = withoutKey(getBack, key);
      expect(isBondDetail({ ...detail, cashFlows: { ...flows, youGetBack } })).toBe(false);
    }
    expect(
      isBondDetail({ ...detail, cashFlows: { ...flows, youGetBack: { ...getBack, by: null } } }),
    ).toBe(false);
    expect(isBondDetail({ ...detail, thinlyTraded: null })).toBe(false);
    expect(isBondDetail({ ...detail, priceStale: 'true' })).toBe(false);
  });

  it('U-WEB-26 (decision 0012): accept statistics with nothing traded, refuse malformed ones', () => {
    const body = volumesBody();
    const statistics = body.statistics;
    const idle = { ...statistics, firstTradedDay: null, lastTradedDay: null, daysTraded: 0 };
    expect(isVolumes({ ...body, statistics: idle })).toBe(true);
    for (const key of Object.keys(statistics)) {
      expect(isVolumes({ ...body, statistics: withoutKey(statistics, key) })).toBe(false);
    }
    expect(isVolumes({ ...body, statistics: null })).toBe(false);
    expect(isVolumes({ ...body, statistics: { ...statistics, marketDays: null } })).toBe(false);
  });

  it('U-WEB-12 (decision 0017): accept a yield figure with a value or a reason, refuse a malformed one', () => {
    const row = bondRow();
    const unavailable = { value: null, percent: null, reason: 'OUT_OF_RANGE' };
    expect(isBondPage({ ...bondPage(), items: [{ ...row, ytm: unavailable }] })).toBe(true);
    for (const key of Object.keys(row.ytm)) {
      expect(
        isBondPage({ ...bondPage(), items: [{ ...row, ytm: withoutKey(row.ytm, key) }] }),
      ).toBe(false);
    }
    expect(isBondPage({ ...bondPage(), items: [{ ...row, ytm: null }] })).toBe(false);
    expect(
      isBondPage({ ...bondPage(), items: [{ ...row, ytm: { ...row.ytm, percent: '7.69' } }] }),
    ).toBe(false);
  });

  it('U-WEB-12 (decision 0017): accept each yield case of the details, refuse a missing or malformed record', () => {
    const detail = detailBody();
    const record = detail.yieldToMaturity;
    const reason = { value: null, percent: null, reason: 'NOT_YET_COMPUTED' };
    const notYet = {
      ...record,
      status: 'UNAVAILABLE',
      reason: 'NOT_YET_COMPUTED',
      priceDate: null,
      priceAgeDays: null,
      settlementDate: null,
      cleanPrice: null,
      accruedInterest: null,
      dirtyPrice: null,
      vwapPrice: null,
      streetYieldCompounding: null,
      xirr: reason,
      streetYield: reason,
      vwapYield: reason,
      calculationVersion: null,
      computedAt: null,
      priceBasis: null,
      priceBasisSource: null,
    };
    expect(isBondDetail(detail)).toBe(true);
    expect(isBondDetail({ ...detail, yieldToMaturity: notYet })).toBe(true);
    for (const key of Object.keys(record)) {
      expect(isBondDetail({ ...detail, yieldToMaturity: withoutKey(record, key) })).toBe(false);
    }
    expect(isBondDetail({ ...detail, yieldToMaturity: null })).toBe(false);
    expect(isBondDetail({ ...detail, yieldToMaturity: { ...record, xirr: null } })).toBe(false);
    expect(isBondDetail({ ...detail, yieldToMaturity: { ...record, cleanPrice: '1' } })).toBe(
      false,
    );
    expect(isBondDetail({ ...detail, bond: withoutKey(detail.bond, 'ytm') })).toBe(false);
  });

  it('decision 0018: accept the bond-page data with options and guarantors, refuse a malformed one', () => {
    const option = {
      firstDate: '2027-06-08',
      firstDatePassed: false,
      dates: '08-06-2027',
      deadline: null,
      notice: null,
      priceBasis: null,
    };
    const guarantor = {
      kind: 'CORPORATE',
      name: 'Example Holdings',
      nature: null,
      percent: 100,
      details: null,
    } as const;
    const detail: BondDetailView = {
      ...detailBody(),
      guarantee: { status: 'Guaranteed', guarantors: [guarantor] },
      redemption: { type: null, defaulted: null, callOption: option, putOption: option },
    };
    expect(isBondDetail(detail)).toBe(true);
    for (const key of ['names', 'issuer', 'issue', 'tax', 'guarantee', 'redemption'] as const) {
      for (const inner of Object.keys(detail[key])) {
        expect(isBondDetail({ ...detail, [key]: withoutKey(detail[key], inner) })).toBe(false);
      }
    }
    const { issuer, guarantee, redemption } = detail;
    for (const key of Object.keys(issuer.industry)) {
      const industry = withoutKey(issuer.industry, key);
      expect(isBondDetail({ ...detail, issuer: { ...issuer, industry } })).toBe(false);
    }
    for (const key of Object.keys(guarantor)) {
      const guarantors = [withoutKey(guarantor, key)];
      expect(isBondDetail({ ...detail, guarantee: { ...guarantee, guarantors } })).toBe(false);
    }
    for (const key of Object.keys(option)) {
      for (const side of ['callOption', 'putOption'] as const) {
        const broken = { ...redemption, [side]: withoutKey(option, key) };
        expect(isBondDetail({ ...detail, redemption: broken })).toBe(false);
      }
    }
  });

  it('decision 0018: refuse facets without the industries or a new chip group', () => {
    const facets = facetsBody();
    for (const key of ['industries', 'industryNotKnownCount']) {
      expect(isFacets(withoutKey(facets, key))).toBe(false);
    }
    for (const key of ['taxTreatment', 'sharesListed']) {
      expect(isFacets({ ...facets, groups: withoutKey(facets.groups, key) })).toBe(false);
    }
  });

  it('reject wrong JSON types, nulls where none is allowed, and non-objects', () => {
    const row = bondRow();
    expect(isBondPage(null)).toBe(false);
    expect(isBondPage([bondPage()])).toBe(false);
    expect(isBondPage({ ...bondPage(), items: [{ ...row, tradedVolume: '120' }] })).toBe(false);
    expect(isBondPage({ ...bondPage(), items: [{ ...row, matured: null }] })).toBe(false);
    expect(isBondPage({ ...bondPage(), items: [{ ...row, couponRate: { value: 8.94 } }] })).toBe(
      false,
    );
    expect(isBondPage({ ...bondPage(), items: [{ ...row, ratings: [null] }] })).toBe(false);
    expect(isBondPage({ ...bondPage(), items: [{ ...row, lastTrade: null }] })).toBe(false);
    expect(isBondPage({ ...bondPage(), groups: [{ groupKey: 'n' }] })).toBe(false);
    const [group] = groupPage().groups ?? [];
    expect(
      isBondPage({
        ...groupPage(),
        groups: [{ ...group, bestRating: { grade: 'AA', notch: null } }],
      }),
    ).toBe(false);
    expect(isBondPage({ ...bondPage(), items: null })).toBe(false);
    const facets = facetsBody();
    expect(isFacets({ ...facets, totals: { ...facets.totals, matching: null } })).toBe(false);
    expect(isFacets({ ...facets, groups: withoutKey(facets.groups, 'structure') })).toBe(false);
    expect(
      isFacets({ ...facets, couponHistogram: { bins: [{ from: 0, count: 1 }], unknownCount: 0 } }),
    ).toBe(false);
  });
});

describe('U-WEB-44: the position call (decision 0018)', () => {
  const body = {
    latestTradeDate: '2026-11-27',
    asOfDate: '2026-11-28',
    isin: 'INE831R08076',
    position: 2,
    total: 60,
    previous: { isin: 'INE001T07001', issuerName: null },
    next: null,
  };
  const request = {
    isin: 'INE831R08076',
    filters: { ...emptyFilters(), ratingGrades: ['AA' as const] },
    sort: { key: 'ytm' as const },
    volumePeriod: '1M' as const,
  };

  it('asks with the flat list query, the volume period only when not the default', async () => {
    const { client, calls } = clientAnswering(() => json(body));
    await expect(client.getPosition(request, signal())).resolves.toEqual(body);
    await client.getPosition({ ...request, isin: 'A/B', volumePeriod: '3M' }, signal());
    expect(calls.map((call) => call.url)).toEqual([
      '/v1/screener/bonds/INE831R08076/position?ratingGrade=AA&sort=ytm',
      '/v1/screener/bonds/A%2FB/position?ratingGrade=AA&sort=ytm&volumePeriod=3M',
    ]);
    expect(calls[0]?.init.credentials).toBe('omit');
  });

  it('reports a 404 as a client error and refuses a body of another shape', async () => {
    const missing = clientAnswering(() => new Response('{}', { status: 404 }));
    expect(await failure(missing.client.getPosition(request, signal()))).toMatchObject({
      kind: 'client',
      status: 404,
    });
    const wrong = clientAnswering(() => json({ ...body, total: null }));
    expect(await failure(wrong.client.getPosition(request, signal()))).toMatchObject({
      kind: 'server',
    });
    expect(isBondPosition({ ...body, position: null, previous: null })).toBe(true);
    expect(isBondPosition({ ...body, next: { isin: 'X' } })).toBe(false);
  });
});
