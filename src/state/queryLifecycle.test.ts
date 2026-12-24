// U-WEB-03, U-WEB-04, U-WEB-05: the query lifecycle (LLD 4.1, AC-3, AC-16) with a fake client, fake
// timers and a fixed random source: debounce, the calls each change sends, abort and discard, the
// retry states and paging.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScreenerClient } from '../api/client';
import { ApiError } from '../api/errors';
import type { BondsRequest, FacetsRequest } from '../api/queries';
import { emptyFilters, type ScreenerFilters } from '../domain/filters';
import { DEFAULT_SORT } from '../domain/sort';
import type {
  BondDetailView,
  BondPageView,
  BondView,
  FacetsView,
  IssuerGroupView,
  BondPositionView,
  VolumesView,
} from '../domain/viewTypes';
import {
  abortableSleep,
  createQueryLifecycle,
  QUERY_DEBOUNCE_MS,
  type QueryInputs,
  type QueryLifecycle,
} from './queryLifecycle';
import type { Timers } from './url';

/** Pending is one call the fake client received, settled by the test. */
interface Pending {
  readonly kind: 'bonds' | 'facets';
  readonly request: BondsRequest | FacetsRequest;
  readonly signal: AbortSignal;
  resolve(value: unknown): void;
  reject(error: unknown): void;
}

/** FakeClient records every call and leaves it pending until the test settles it. */
class FakeClient implements ScreenerClient {
  readonly calls: Pending[] = [];

  listBonds(request: BondsRequest, signal: AbortSignal): Promise<BondPageView> {
    return this.record<BondPageView>('bonds', request, signal);
  }

  getFacets(request: FacetsRequest, signal: AbortSignal): Promise<FacetsView> {
    return this.record<FacetsView>('facets', request, signal);
  }

  /** getBondDetail is never called by the screener's lifecycle. */
  getBondDetail(): Promise<BondDetailView> {
    return Promise.reject(new Error('not used by the lifecycle'));
  }

  /** getVolumes is never called by the screener's lifecycle. */
  getVolumes(): Promise<VolumesView> {
    return Promise.reject(new Error('not used by the lifecycle'));
  }

  /** getPosition is never called by the screener's lifecycle. */
  getPosition(): Promise<BondPositionView> {
    return Promise.reject(new Error('not used by the lifecycle'));
  }

  /** kinds returns the kinds of every call so far. */
  kinds(): string[] {
    return this.calls.map((call) => call.kind);
  }

  /** last returns the last call of `kind`. */
  last(kind: 'bonds' | 'facets'): Pending {
    const found = this.calls.filter((call) => call.kind === kind).at(-1);
    if (found === undefined) {
      throw new Error(`no ${kind} call`);
    }
    return found;
  }

  private record<T>(
    kind: 'bonds' | 'facets',
    request: BondsRequest | FacetsRequest,
    signal: AbortSignal,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.calls.push({ kind, request, signal, resolve: (v) => resolve(v as T), reject });
    });
  }
}

/** row returns a bond row with `isin`; only the isin matters to the lifecycle. */
function row(isin: string): BondView {
  return { isin } as BondView;
}

/** page returns a bonds page of the given rows and nextToken. */
function page(isins: string[], nextToken: string | null = null): BondPageView {
  return {
    latestTradeDate: '2026-11-27',
    asOfDate: '2026-11-28',
    latestTradeAgeDays: 1,
    stale: false,
    volumePeriod: '1M',
    items: isins.map(row),
    groups: null,
    nextToken,
  };
}

/** groupPage returns a group-mode page of the given group keys. */
function groupPage(keys: string[], nextToken: string | null = null): BondPageView {
  return {
    ...page([], nextToken),
    groups: keys.map((groupKey) => ({ groupKey }) as IssuerGroupView),
  };
}

/** facets returns a facets body whose match count is `matching`. */
function facets(matching: number): FacetsView {
  return { totals: { matching, ratedAOrBetter: 0, issuers: 0 } } as FacetsView;
}

/** filters returns empty filters with search text `q`. */
function filters(q: string): ScreenerFilters {
  return { ...emptyFilters(), q };
}

/** INITIAL are the inputs every test starts from. */
const INITIAL: QueryInputs = {
  filters: emptyFilters(),
  sort: DEFAULT_SORT,
  volumePeriod: '1M',
  grouped: false,
  issuerSearch: '',
};

/** fakeTimers adapts Vitest's fake timers to the Timers port. */
const fakeTimers: Timers = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** almostOne is the largest random value below 1, as the full-jitter worst case. */
const almostOne = (): number => 1 - Number.EPSILON;

let client: FakeClient;
let lifecycle: QueryLifecycle;

/** setup creates the lifecycle under test with the fake client and `inputs`. */
function setup(inputs: QueryInputs = INITIAL): void {
  client = new FakeClient();
  lifecycle = createQueryLifecycle({ client, timers: fakeTimers, random: almostOne }, inputs);
}

/** settle lets pending promise callbacks run. */
async function settle(ms = 0): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
}

/** loaded starts the lifecycle and answers both calls with `first` and facets. */
async function loaded(first: BondPageView = page(['A'], 't1'), inputs = INITIAL): Promise<void> {
  setup(inputs);
  lifecycle.start();
  client.last('bonds').resolve(first);
  client.last('facets').resolve(facets(1));
  await settle();
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  lifecycle.dispose();
  vi.useRealTimers();
});

describe('U-WEB-03: debounce, calls per change, abort and discard', () => {
  it('start sends bonds page 1 and facets in parallel and loads both', async () => {
    await loaded();
    expect(client.kinds()).toEqual(['bonds', 'facets']);
    expect(client.calls[0]?.request).toEqual({
      filters: INITIAL.filters,
      sort: DEFAULT_SORT,
      volumePeriod: '1M',
      mode: { kind: 'bonds' },
    });
    expect(client.calls[1]?.request).toEqual({ filters: INITIAL.filters });
    const state = lifecycle.getState();
    expect(state.list.status).toBe('loaded');
    expect(state.list.data?.items.map((r) => r.isin)).toEqual(['A']);
    expect(state.facets.data?.totals.matching).toBe(1);
  });

  it('sends one bonds and one facets call for changes within 250 ms', async () => {
    await loaded();
    lifecycle.setFilters(filters('a'));
    await settle(100);
    lifecycle.setFilters(filters('ab'));
    await settle(QUERY_DEBOUNCE_MS - 1);
    expect(client.calls).toHaveLength(2);
    await settle(1);
    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds', 'facets']);
    expect(client.last('bonds').request.filters.q).toBe('ab');
    expect(client.last('facets').request.filters.q).toBe('ab');
  });

  it.each([
    ['sort', (l: QueryLifecycle) => l.setSort({ key: 'coupon' })],
    ['volume period', (l: QueryLifecycle) => l.setVolumePeriod('3M')],
    ['grouping', (l: QueryLifecycle) => l.setGrouped(true)],
  ])('a %s change sends only a bonds call', async (_name, act) => {
    await loaded();
    act(lifecycle);
    await settle(QUERY_DEBOUNCE_MS);
    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds']);
    expect(lifecycle.getState().facets.status).toBe('loaded');
  });

  it('a grouping change asks for issuer groups', async () => {
    await loaded();
    lifecycle.setGrouped(true);
    await settle(QUERY_DEBOUNCE_MS);
    expect(client.last('bonds').request).toMatchObject({ mode: { kind: 'groups' } });
  });

  it('issuer-search typing sends only a facets call with issuerSearch, debounced', async () => {
    await loaded();
    lifecycle.setIssuerSearch('ad');
    await settle(50);
    lifecycle.setIssuerSearch('adi');
    await settle(QUERY_DEBOUNCE_MS);
    expect(client.kinds()).toEqual(['bonds', 'facets', 'facets']);
    expect(client.last('facets').request).toEqual({
      filters: INITIAL.filters,
      issuerSearch: 'adi',
    });
    expect(lifecycle.getState().list.status).toBe('loaded');
  });

  it('a new change aborts in-flight calls and marks the list and counts loading at once', async () => {
    setup();
    lifecycle.start();
    const [bonds, facetsCall] = client.calls;
    lifecycle.setFilters(filters('x'));
    expect(bonds?.signal.aborted).toBe(true);
    expect(facetsCall?.signal.aborted).toBe(true);
    expect(lifecycle.getState().list.status).toBe('loading');
    expect(lifecycle.getState().facets.status).toBe('loading');
  });

  it('discards a superseded response even when it arrives', async () => {
    await loaded();
    lifecycle.setFilters(filters('x'));
    await settle(QUERY_DEBOUNCE_MS);
    const [oldBonds] = client.calls.slice(2);
    lifecycle.setFilters(filters('y'));
    oldBonds?.resolve(page(['OLD']));
    await settle();
    const state = lifecycle.getState();
    expect(state.list.status).toBe('loading');
    expect(state.list.data?.items.map((r) => r.isin)).toEqual(['A']);
    await settle(QUERY_DEBOUNCE_MS);
    client.last('bonds').resolve(page(['NEW']));
    await settle();
    expect(lifecycle.getState().list.data?.items.map((r) => r.isin)).toEqual(['NEW']);
  });

  it('marks the list loading while a new query loads, keeping its rows only until replaced', async () => {
    await loaded();
    lifecycle.setSort({ key: 'issuer' });
    expect(lifecycle.getState().list).toMatchObject({ status: 'loading', error: null });
  });

  it('notifies subscribers of every change until they unsubscribe', async () => {
    setup();
    const listener = vi.fn();
    const unsubscribe = lifecycle.subscribe(listener);
    lifecycle.start();
    const count = listener.mock.calls.length;
    expect(count).toBeGreaterThan(0);
    unsubscribe();
    lifecycle.setSort({ key: 'coupon' });
    expect(listener).toHaveBeenCalledTimes(count);
  });

  it('dispose cancels the debounce and aborts every call', async () => {
    await loaded();
    lifecycle.setFilters(filters('x'));
    await settle(QUERY_DEBOUNCE_MS);
    lifecycle.setIssuerSearch('a');
    lifecycle.dispose();
    await settle(QUERY_DEBOUNCE_MS);
    expect(client.calls).toHaveLength(4);
    expect(client.last('bonds').signal.aborted).toBe(true);
  });

  it('start cancels a pending debounce and sends at once', async () => {
    setup();
    lifecycle.setFilters(filters('x'));
    lifecycle.start();
    await settle(QUERY_DEBOUNCE_MS);
    expect(client.kinds()).toEqual(['bonds', 'facets']);
  });

  it('discards a superseded call that fails: the list stays loading, then loads the new rows', async () => {
    await loaded();
    lifecycle.setFilters(filters('x'));
    await settle(QUERY_DEBOUNCE_MS);
    const oldBonds = client.last('bonds');
    lifecycle.setFilters(filters('y'));
    oldBonds.reject(new ApiError('server', 500));
    await settle();
    expect(lifecycle.getState().list).toMatchObject({ status: 'loading', error: null });
    expect(lifecycle.getState().facets.status).toBe('loading');
    await settle(QUERY_DEBOUNCE_MS);
    client.last('bonds').resolve(page(['NEW']));
    client.last('facets').resolve(facets(3));
    await settle();
    expect(lifecycle.getState().list.status).toBe('loaded');
    expect(lifecycle.getState().list.data?.items.map((r) => r.isin)).toEqual(['NEW']);
  });

  it('a sort change keeps the facets call in flight, and its answer applies', async () => {
    setup();
    lifecycle.start();
    const facetsCall = client.last('facets');
    lifecycle.setSort({ key: 'coupon' });
    expect(facetsCall.signal.aborted).toBe(false);
    facetsCall.resolve(facets(5));
    await settle();
    expect(lifecycle.getState().facets).toMatchObject({ status: 'loaded' });
    expect(lifecycle.getState().facets.data?.totals.matching).toBe(5);
  });

  it('a listener subscribed before dispose is never called after it, even by late answers (W13 review R12)', async () => {
    setup();
    const listener = vi.fn();
    lifecycle.subscribe(listener);
    lifecycle.start();
    const calls = [...client.calls];
    listener.mockClear();
    lifecycle.dispose();
    calls.forEach((call) => {
      call.resolve(call.kind === 'bonds' ? page(['LATE']) : facets(9));
    });
    await settle(QUERY_DEBOUNCE_MS);
    lifecycle.setFilters(filters('x'));
    await settle(QUERY_DEBOUNCE_MS);
    expect(listener).not.toHaveBeenCalled();
    expect(lifecycle.getState().list.data).toBeNull();
  });

  it('after dispose every command does nothing: no call and no listener', async () => {
    await loaded(groupPage(['g1'], 't1'), { ...INITIAL, grouped: true });
    lifecycle.dispose();
    const listener = vi.fn();
    lifecycle.subscribe(listener);
    lifecycle.start();
    lifecycle.setFilters(filters('x'));
    lifecycle.setSort({ key: 'coupon' });
    lifecycle.setVolumePeriod('3M');
    lifecycle.setGrouped(false);
    lifecycle.setIssuerSearch('a');
    lifecycle.loadMore();
    lifecycle.retry();
    lifecycle.expand('g1');
    lifecycle.collapse('g1');
    await settle(QUERY_DEBOUNCE_MS * 2);
    expect(client.calls).toHaveLength(2);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('U-WEB-04: retry states', () => {
  it.each([
    [429, 'throttled'],
    [503, 'unavailable'],
  ] as const)(
    '%i is retried 3 times within 1, 2 and 4 s while showing busy, then errors',
    async (status, kind) => {
      setup();
      lifecycle.start();
      client.last('facets').resolve(facets(1));
      const caps = [1_000, 2_000, 4_000];
      for (const cap of caps) {
        const before = client.calls.length;
        client.last('bonds').reject(new ApiError(kind, status));
        await settle();
        expect(lifecycle.getState().list).toMatchObject({ status: 'loading', retrying: 'busy' });
        await settle(cap - 2);
        expect(client.calls).toHaveLength(before);
        await settle(1);
        expect(client.calls).toHaveLength(before + 1);
      }
      client.last('bonds').reject(new ApiError(kind, status));
      await settle();
      expect(lifecycle.getState().list).toEqual({
        status: 'error',
        retrying: null,
        data: null,
        error: { kind, status },
      });
      expect(lifecycle.getState().facets.status).toBe('error');
      expect(lifecycle.getState().facets.data).toBeNull();
    },
  );

  it('a network error is retried once within 1 s, then succeeds', async () => {
    setup();
    lifecycle.start();
    client.last('bonds').reject(new ApiError('network'));
    await settle();
    expect(lifecycle.getState().list.retrying).toBe('network');
    await settle(999);
    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds']);
    client.last('bonds').resolve(page(['A']));
    await settle();
    expect(lifecycle.getState().list).toMatchObject({ status: 'loaded', retrying: null });
  });

  it('a busy facets call shows busy on the counts and keeps the narrowed issuer search', async () => {
    await loaded();
    lifecycle.setIssuerSearch('adi');
    await settle(QUERY_DEBOUNCE_MS);
    lifecycle.setFilters(filters('x'));
    await settle(QUERY_DEBOUNCE_MS);
    expect(client.last('facets').request).toEqual({ filters: filters('x'), issuerSearch: 'adi' });
    client.last('facets').reject(new ApiError('throttled', 429));
    await settle();
    expect(lifecycle.getState().facets).toMatchObject({ status: 'loading', retrying: 'busy' });
  });

  it('a second network error is the error state', async () => {
    setup();
    lifecycle.start();
    client.last('bonds').reject(new ApiError('network'));
    await settle(1_000);
    client.last('bonds').reject(new ApiError('network'));
    await settle();
    expect(lifecycle.getState().list.error).toEqual({ kind: 'network' });
  });

  it.each([
    ['400', new ApiError('client', 400), { kind: 'client', status: 400 }],
    ['403', new ApiError('client', 403), { kind: 'client', status: 403 }],
    ['500', new ApiError('server', 500), { kind: 'server', status: 500 }],
    ['a timeout', new ApiError('timeout'), { kind: 'timeout' }],
    ['an unexpected error', new Error('boom'), { kind: 'unexpected' }],
  ])('%s is not retried: rows and counts are cleared', async (_name, error, failure) => {
    await loaded();
    lifecycle.setFilters(filters('x'));
    await settle(QUERY_DEBOUNCE_MS);
    client.last('bonds').reject(error);
    await settle(10_000);
    expect(client.calls).toHaveLength(4);
    const state = lifecycle.getState();
    expect(state.list).toEqual({ status: 'error', retrying: null, data: null, error: failure });
    expect(state.facets).toMatchObject({ status: 'error', data: null });
    expect(client.last('facets').signal.aborted).toBe(true);
  });

  it('a failed facets call of a filter change clears the loaded rows too', async () => {
    await loaded();
    lifecycle.setFilters(filters('x'));
    await settle(QUERY_DEBOUNCE_MS);
    client.last('bonds').resolve(page(['B']));
    await settle();
    client.last('facets').reject(new ApiError('server', 500));
    await settle();
    expect(lifecycle.getState().list).toMatchObject({ status: 'error', data: null });
  });

  it('a failed bonds-only call clears the rows and keeps the current counts', async () => {
    await loaded();
    lifecycle.setSort({ key: 'coupon' });
    await settle(QUERY_DEBOUNCE_MS);
    client.last('bonds').reject(new ApiError('server', 500));
    await settle();
    expect(lifecycle.getState().list.status).toBe('error');
    expect(lifecycle.getState().facets.status).toBe('loaded');
  });

  it('a failed issuer search clears the counts and keeps the rows', async () => {
    await loaded();
    lifecycle.setIssuerSearch('a');
    await settle(QUERY_DEBOUNCE_MS);
    client.last('facets').reject(new ApiError('server', 500));
    await settle();
    expect(lifecycle.getState().facets.status).toBe('error');
    expect(lifecycle.getState().list.status).toBe('loaded');
  });

  it('Retry resends the failed calls and loads', async () => {
    await loaded();
    lifecycle.setFilters(filters('x'));
    await settle(QUERY_DEBOUNCE_MS);
    client.last('bonds').reject(new ApiError('server', 500));
    await settle();
    lifecycle.retry();
    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds', 'facets', 'bonds', 'facets']);
    expect(lifecycle.getState().list.status).toBe('loading');
    client.last('bonds').resolve(page(['B']));
    client.last('facets').resolve(facets(2));
    await settle();
    expect(lifecycle.getState().list.status).toBe('loaded');
    expect(lifecycle.getState().facets.status).toBe('loaded');
  });

  it('Retry after a failed issuer search resends only facets', async () => {
    await loaded();
    lifecycle.setIssuerSearch('a');
    await settle(QUERY_DEBOUNCE_MS);
    client.last('facets').reject(new ApiError('server', 500));
    await settle();
    lifecycle.retry();
    expect(client.kinds()).toEqual(['bonds', 'facets', 'facets', 'facets']);
  });

  it('an abort during the retry wait stops the call: no resend and no state change', async () => {
    await loaded();
    lifecycle.setSort({ key: 'coupon' });
    await settle(QUERY_DEBOUNCE_MS);
    client.last('bonds').reject(new ApiError('throttled', 429));
    await settle();
    expect(lifecycle.getState().list.retrying).toBe('busy');
    lifecycle.setSort({ key: 'issuer' });
    expect(lifecycle.getState().list.retrying).toBeNull();
    await settle(QUERY_DEBOUNCE_MS - 1);
    expect(client.calls).toHaveLength(3);
    await settle(10_000);
    expect(client.calls).toHaveLength(4);
    expect(client.last('bonds').request).toMatchObject({ sort: { key: 'issuer' } });
  });

  it('abortableSleep resolves after its delay and rejects with the reason on abort', async () => {
    setup();
    const controller = new AbortController();
    const sleep = abortableSleep(fakeTimers, controller.signal);
    const done = vi.fn();
    void sleep(100).then(done);
    await settle(100);
    expect(done).toHaveBeenCalled();
    const waiting = sleep(100);
    controller.abort(new Error('superseded'));
    await expect(waiting).rejects.toThrow('superseded');
    await expect(sleep(1)).rejects.toThrow('superseded');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a superseded call that answers 429 after a sort change shows no retrying', async () => {
    await loaded();
    lifecycle.setSort({ key: 'coupon' });
    await settle(QUERY_DEBOUNCE_MS);
    const oldBonds = client.last('bonds');
    lifecycle.setSort({ key: 'issuer' });
    oldBonds.reject(new ApiError('throttled', 429));
    await settle();
    expect(lifecycle.getState().list.retrying).toBeNull();
  });

  it('a failed facets call of a filter change leaves a newer sort call alone', async () => {
    await loaded();
    lifecycle.setFilters(filters('x'));
    await settle(QUERY_DEBOUNCE_MS);
    const q1Facets = client.last('facets');
    lifecycle.setSort({ key: 'coupon' });
    await settle(QUERY_DEBOUNCE_MS);
    const q2Bonds = client.last('bonds');
    q1Facets.reject(new ApiError('server', 500));
    await settle();
    expect(q2Bonds.signal.aborted).toBe(false);
    expect(lifecycle.getState().facets.status).toBe('error');
    expect(lifecycle.getState().list.status).toBe('loading');
    q2Bonds.resolve(page(['S'], 't2'));
    await settle();
    expect(lifecycle.getState().list.status).toBe('loaded');
    expect(lifecycle.getState().list.data?.items.map((r) => r.isin)).toEqual(['S']);
    expect(lifecycle.getState().facets.status).toBe('error');
  });

  it('a failed facets call of a filter change leaves a debouncing sort loading', async () => {
    await loaded();
    lifecycle.setFilters(filters('x'));
    await settle(QUERY_DEBOUNCE_MS);
    const q1Facets = client.last('facets');
    lifecycle.setSort({ key: 'coupon' });
    q1Facets.reject(new ApiError('server', 500));
    await settle();
    expect(lifecycle.getState().list).toMatchObject({ status: 'loading', error: null });
    await settle(QUERY_DEBOUNCE_MS);
    expect(client.last('bonds').request).toMatchObject({ sort: { key: 'coupon' } });
  });

  it('a failed bonds call of a filter change leaves a debouncing issuer search loading', async () => {
    await loaded();
    lifecycle.setFilters(filters('x'));
    await settle(QUERY_DEBOUNCE_MS);
    const q1Bonds = client.last('bonds');
    lifecycle.setIssuerSearch('a');
    q1Bonds.reject(new ApiError('server', 500));
    await settle();
    expect(lifecycle.getState().list.status).toBe('error');
    expect(lifecycle.getState().facets).toMatchObject({ status: 'loading', error: null });
    await settle(QUERY_DEBOUNCE_MS);
    expect(client.last('facets').request).toEqual({ filters: filters('x'), issuerSearch: 'a' });
  });

  it('a failed facets call of a filter change aborts a page call of its rows', async () => {
    await loaded();
    lifecycle.setFilters(filters('x'));
    await settle(QUERY_DEBOUNCE_MS);
    client.last('bonds').resolve(page(['B'], 't2'));
    await settle();
    lifecycle.loadMore();
    const pageCall = client.last('bonds');
    client.last('facets').reject(new ApiError('server', 500));
    await settle();
    expect(pageCall.signal.aborted).toBe(true);
    expect(lifecycle.getState().paging).toEqual({ status: 'idle', retrying: null, error: null });
    expect(lifecycle.getState().list).toMatchObject({ status: 'error', data: null });
  });

  it('after a Retry of both, a failed facets call clears the rows', async () => {
    await loaded();
    lifecycle.setFilters(filters('x'));
    await settle(QUERY_DEBOUNCE_MS);
    client.last('bonds').reject(new ApiError('server', 500));
    await settle();
    lifecycle.retry();
    client.last('bonds').resolve(page(['B']));
    await settle();
    expect(lifecycle.getState().list.status).toBe('loaded');
    client.last('facets').reject(new ApiError('server', 500));
    await settle();
    expect(lifecycle.getState().list).toMatchObject({ status: 'error', data: null });
  });

  it('a failed sort with expanded groups leaves no group', async () => {
    await loaded(groupPage(['g1']), { ...INITIAL, grouped: true });
    lifecycle.expand('g1');
    client.last('bonds').resolve(page(['G']));
    await settle();
    expect(Object.keys(lifecycle.getState().groups)).toEqual(['g1']);
    lifecycle.setSort({ key: 'coupon' });
    await settle(QUERY_DEBOUNCE_MS);
    client.last('bonds').reject(new ApiError('server', 500));
    await settle();
    expect(lifecycle.getState().list.status).toBe('error');
    expect(lifecycle.getState().groups).toEqual({});
  });
  it('a joint failure after the rows answered clears an expanded group (W13 review R11)', async () => {
    setup({ ...INITIAL, grouped: true });
    lifecycle.start();
    client.last('bonds').resolve(groupPage(['g1']));
    await settle();
    lifecycle.expand('g1');
    const groupCall = client.last('bonds');
    groupCall.resolve(page(['G']));
    await settle();
    expect(Object.keys(lifecycle.getState().groups)).toEqual(['g1']);
    client.last('facets').reject(new ApiError('server', 500));
    await settle();
    const { list, facets: counts, groups } = lifecycle.getState();
    expect(list).toMatchObject({ status: 'error', data: null });
    expect(counts).toMatchObject({ status: 'error', data: null });
    expect(groups).toEqual({});
  });
});

describe('U-WEB-05: paging and group expansion', () => {
  it('nextToken fetches the next page and appends its rows', async () => {
    await loaded(page(['A'], 't1'));
    lifecycle.loadMore();
    expect(client.last('bonds').request).toMatchObject({
      pageToken: 't1',
      mode: { kind: 'bonds' },
    });
    expect(lifecycle.getState().paging.status).toBe('loading');
    client.last('bonds').resolve(page(['B'], null));
    await settle();
    const { list, paging } = lifecycle.getState();
    expect(list.data?.items.map((r) => r.isin)).toEqual(['A', 'B']);
    expect(list.data?.nextToken).toBeNull();
    expect(paging.status).toBe('idle');
  });

  it('only one page call is in flight', async () => {
    await loaded();
    lifecycle.loadMore();
    lifecycle.loadMore();
    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds']);
  });

  it('a null nextToken stops paging, and so does a list that is not loaded', async () => {
    await loaded(page(['A'], null));
    lifecycle.loadMore();
    lifecycle.setSort({ key: 'coupon' });
    lifecycle.loadMore();
    expect(client.calls).toHaveLength(2);
  });

  it('appends issuer groups in group mode', async () => {
    await loaded(groupPage(['g1'], 't1'), { ...INITIAL, grouped: true });
    lifecycle.loadMore();
    expect(client.last('bonds').request).toMatchObject({
      mode: { kind: 'groups' },
      pageToken: 't1',
    });
    client.last('bonds').resolve(groupPage(['g2']));
    await settle();
    expect(lifecycle.getState().list.data?.groups?.map((g) => g.groupKey)).toEqual(['g1', 'g2']);
  });

  it('a filter change resets paging and drops a late page of the old query', async () => {
    await loaded();
    lifecycle.loadMore();
    const pageCall = client.last('bonds');
    lifecycle.setFilters(filters('x'));
    expect(pageCall.signal.aborted).toBe(true);
    expect(lifecycle.getState().paging.status).toBe('idle');
    pageCall.resolve(page(['LATE']));
    await settle(QUERY_DEBOUNCE_MS);
    client.last('bonds').resolve(page(['N'], 't2'));
    await settle();
    expect(lifecycle.getState().list.data?.items.map((r) => r.isin)).toEqual(['N']);
  });

  it('a page failure keeps the rows and offers Retry, which loads the page', async () => {
    await loaded();
    lifecycle.loadMore();
    client.last('bonds').reject(new ApiError('throttled', 429));
    await settle();
    expect(lifecycle.getState().paging.retrying).toBe('busy');
    for (const cap of [1_000, 2_000, 4_000]) {
      await settle(cap);
      client.last('bonds').reject(new ApiError('throttled', 429));
      await settle();
    }
    const failed = lifecycle.getState();
    expect(failed.paging).toEqual({
      status: 'error',
      retrying: null,
      error: { kind: 'throttled', status: 429 },
    });
    expect(failed.list).toMatchObject({ status: 'loaded' });
    expect(failed.list.data?.items.map((r) => r.isin)).toEqual(['A']);
    lifecycle.loadMore();
    client.last('bonds').resolve(page(['B']));
    await settle();
    expect(lifecycle.getState().list.data?.items.map((r) => r.isin)).toEqual(['A', 'B']);
  });

  it('expanding a group sends one bonds call with group and holds its rows', async () => {
    await loaded(groupPage(['g1']), { ...INITIAL, grouped: true });
    lifecycle.expand('g1');
    lifecycle.expand('g1');
    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds']);
    expect(client.last('bonds').request).toMatchObject({ mode: { kind: 'group', groupKey: 'g1' } });
    client.last('bonds').reject(new ApiError('unavailable', 503));
    await settle();
    expect(lifecycle.getState().groups['g1']).toMatchObject({
      status: 'loading',
      retrying: 'busy',
    });
    await settle(1_000);
    client.last('bonds').resolve(page(['G']));
    await settle();
    expect(lifecycle.getState().groups['g1']).toMatchObject({ status: 'loaded', retrying: null });
    expect(lifecycle.getState().list.data?.groups?.map((g) => g.groupKey)).toEqual(['g1']);
  });

  it('a failed expansion is retried by expanding again', async () => {
    await loaded(groupPage(['g1']), { ...INITIAL, grouped: true });
    lifecycle.expand('g1');
    client.last('bonds').reject(new ApiError('server', 500));
    await settle();
    expect(lifecycle.getState().groups['g1']).toMatchObject({ status: 'error' });
    lifecycle.expand('g1');
    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds', 'bonds']);
  });

  it('collapse aborts the group call and drops its rows; a list change drops every group', async () => {
    await loaded(groupPage(['g1', 'g2']), { ...INITIAL, grouped: true });
    lifecycle.expand('g1');
    const g1 = client.last('bonds');
    lifecycle.collapse('g1');
    expect(g1.signal.aborted).toBe(true);
    expect(lifecycle.getState().groups).toEqual({});
    lifecycle.expand('g2');
    const g2 = client.last('bonds');
    lifecycle.setSort({ key: 'coupon' });
    expect(g2.signal.aborted).toBe(true);
    expect(lifecycle.getState().groups).toEqual({});
  });

  it('loadMore during a pending sort sends nothing, though the old page had a nextToken', async () => {
    await loaded(page(['A'], 't1'));
    lifecycle.setSort({ key: 'coupon' });
    lifecycle.loadMore();
    expect(client.calls).toHaveLength(2);
  });

  it('expand on a grouped list that is still loading sends nothing', async () => {
    setup({ ...INITIAL, grouped: true });
    lifecycle.start();
    lifecycle.expand('g1');
    expect(client.kinds()).toEqual(['bonds', 'facets']);
  });

  it('expand on an already loaded group sends nothing again', async () => {
    await loaded(groupPage(['g1']), { ...INITIAL, grouped: true });
    lifecycle.expand('g1');
    client.last('bonds').resolve(page(['G']));
    await settle();
    lifecycle.expand('g1');
    expect(client.calls).toHaveLength(3);
  });

  it('expanding needs a loaded grouped list', async () => {
    await loaded();
    lifecycle.expand('g1');
    expect(client.calls).toHaveLength(2);
  });
});

describe('U-WEB-05: paging inside an expanded group (W16c)', () => {
  /** expanded loads a grouped list of `keys`, expands g1 and answers it with `first`. */
  async function expanded(first: BondPageView, keys = ['g1']): Promise<void> {
    await loaded(groupPage(keys), { ...INITIAL, grouped: true });
    lifecycle.expand('g1');
    client.last('bonds').resolve(first);
    await settle();
  }

  /** groupIsins returns the ISINs g1 holds. */
  function groupIsins(): string[] | undefined {
    return lifecycle.getState().groups['g1']?.data?.items.map((r) => r.isin);
  }

  it("requests the group's next page with its token and appends the rows as the API sent them", async () => {
    await expanded(page(['A', 'B'], 'gt1'));
    expect(lifecycle.getState().groups['g1']?.paging).toEqual({
      status: 'idle',
      retrying: null,
      error: null,
    });
    lifecycle.loadMoreInGroup('g1');
    expect(client.last('bonds').request).toEqual({
      filters: INITIAL.filters,
      sort: INITIAL.sort,
      volumePeriod: INITIAL.volumePeriod,
      mode: { kind: 'group', groupKey: 'g1' },
      pageToken: 'gt1',
    });
    expect(lifecycle.getState().groups['g1']).toMatchObject({
      status: 'loaded',
      paging: { status: 'loading', retrying: null },
    });
    client.last('bonds').resolve(page(['C', 'A2'], 'gt2'));
    await settle();
    expect(groupIsins()).toEqual(['A', 'B', 'C', 'A2']);
    expect(lifecycle.getState().groups['g1']?.data?.nextToken).toBe('gt2');
    expect(lifecycle.getState().groups['g1']?.paging.status).toBe('idle');
    lifecycle.loadMoreInGroup('g1');
    expect(client.last('bonds').request).toMatchObject({ pageToken: 'gt2' });
    client.last('bonds').resolve(page(['D']));
    await settle();
    expect(groupIsins()).toEqual(['A', 'B', 'C', 'A2', 'D']);
    expect(lifecycle.getState().groups['g1']?.data?.nextToken).toBeNull();
    expect(lifecycle.getState().list.data?.groups?.map((g) => g.groupKey)).toEqual(['g1']);
  });

  it('sends only one call per group, and none without a nextToken or a loaded group', async () => {
    await expanded(page(['A'], 'gt1'), ['g1', 'g2']);
    lifecycle.loadMoreInGroup('g1');
    lifecycle.loadMoreInGroup('g1');
    lifecycle.loadMoreInGroup('g2');
    lifecycle.loadMoreInGroup('unknown');
    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds', 'bonds']);
    client.last('bonds').resolve(page(['B']));
    await settle();
    lifecycle.loadMoreInGroup('g1');
    lifecycle.expand('g2');
    lifecycle.loadMoreInGroup('g2');
    expect(client.calls).toHaveLength(5);
  });

  it('a busy or network page is retried with its state shown; a failure keeps the rows and Retry loads it', async () => {
    await expanded(page(['A'], 'gt1'));
    lifecycle.loadMoreInGroup('g1');
    client.last('bonds').reject(new ApiError('network'));
    await settle();
    expect(lifecycle.getState().groups['g1']?.paging.retrying).toBe('network');
    await settle(1_000);
    client.last('bonds').reject(new ApiError('throttled', 429));
    await settle();
    expect(lifecycle.getState().groups['g1']?.paging).toEqual({
      status: 'loading',
      retrying: 'busy',
      error: null,
    });
    for (const cap of [1_000, 2_000, 4_000]) {
      await settle(cap);
      client.last('bonds').reject(new ApiError('throttled', 429));
      await settle();
    }
    expect(lifecycle.getState().groups['g1']).toMatchObject({
      status: 'loaded',
      paging: { status: 'error', retrying: null, error: { kind: 'throttled', status: 429 } },
    });
    expect(groupIsins()).toEqual(['A']);
    expect(client.calls.filter((call) => call.kind === 'bonds')).toHaveLength(7);
    lifecycle.loadMoreInGroup('g1');
    expect(client.last('bonds').request).toMatchObject({ pageToken: 'gt1' });
    client.last('bonds').resolve(page(['B']));
    await settle();
    expect(groupIsins()).toEqual(['A', 'B']);
    expect(lifecycle.getState().groups['g1']?.paging.status).toBe('idle');
  });

  it('a list change aborts the group page call, collapses the group and drops its late page', async () => {
    await expanded(page(['A'], 'gt1'));
    lifecycle.loadMoreInGroup('g1');
    const pageCall = client.last('bonds');
    lifecycle.setFilters(filters('x'));
    expect(pageCall.signal.aborted).toBe(true);
    expect(lifecycle.getState().groups).toEqual({});
    pageCall.resolve(page(['LATE']));
    await settle();
    expect(lifecycle.getState().groups).toEqual({});
  });

  it('a page call of a collapsed group that answers after the group is expanded again is dropped (R5)', async () => {
    await expanded(page(['A'], 'gt1'));
    lifecycle.loadMoreInGroup('g1');
    const oldPage = client.last('bonds');
    lifecycle.collapse('g1');
    lifecycle.expand('g1');
    client.last('bonds').resolve(page(['A'], 'gt1'));
    await settle();
    oldPage.resolve(page(['OLD'], null));
    await settle();
    expect(groupIsins()).toEqual(['A']);
    expect(lifecycle.getState().groups['g1']).toMatchObject({
      status: 'loaded',
      data: { nextToken: 'gt1' },
      paging: { status: 'idle' },
    });
  });

  it('collapse aborts the group page call and dispose stops further pages', async () => {
    await expanded(page(['A'], 'gt1'));
    lifecycle.loadMoreInGroup('g1');
    const pageCall = client.last('bonds');
    lifecycle.collapse('g1');
    expect(pageCall.signal.aborted).toBe(true);
    pageCall.reject(new ApiError('server', 500));
    await settle();
    expect(lifecycle.getState().groups).toEqual({});
    lifecycle.expand('g1');
    client.last('bonds').resolve(page(['A'], 'gt1'));
    await settle();
    lifecycle.dispose();
    lifecycle.loadMoreInGroup('g1');
    expect(client.calls).toHaveLength(5);
  });
});
