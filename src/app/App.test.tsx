// App wiring (LLD 2, 4.1, 4.2): the page joins the URL, the preferences and the query lifecycle to
// the components, with a fake client, fake timers, a fake history, store, media queries and observer.
// Unit counterparts of I-WEB-01 and I-WEB-02, and the W10a, W10b and W13 hand-offs.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import everyDay from '../../tests/e2e/fixtures/volumes-every-day.json';
import issuerSeries from '../../tests/e2e/fixtures/volumes-issuer-3m.json';
import sizeFilter from '../../tests/e2e/fixtures/volumes-size-filter.json';
import type { ScreenerClient } from '../api/client';
import { ApiError } from '../api/errors';
import type {
  BondDetailRequest,
  BondsRequest,
  FacetsRequest,
  PositionRequest,
  VolumesRequest,
} from '../api/queries';
import type { ObserverFactory } from '../components/ResultsTable';
import { CARDS_MEDIA_QUERY, DRAWER_MEDIA_QUERY } from '../components/ScreenerLayout';
import type {
  BondDetailView,
  BondPageView,
  BondView,
  FacetsView,
  RatingView,
  BondPositionView,
  VolumesView,
} from '../domain/viewTypes';
import { PREFERENCES_KEY, type KeyValueStore } from '../state/preferences';
import { QUERY_DEBOUNCE_MS } from '../state/queryLifecycle';
import type { HistoryPort } from '../state/url';
import { loadPreferences, savePreferences } from '../state/preferences';
import { App } from './App';
import type { AppDeps, MediaQuery } from './deps';

/** Pending is one call the fake client received, settled by the test. */
interface Pending {
  readonly kind: 'bonds' | 'facets' | 'detail' | 'volumes' | 'position';
  readonly request:
    BondsRequest | FacetsRequest | BondDetailRequest | VolumesRequest | PositionRequest;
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

  getBondDetail(request: BondDetailRequest, signal: AbortSignal): Promise<BondDetailView> {
    return this.record<BondDetailView>('detail', request, signal);
  }

  getVolumes(request: VolumesRequest, signal: AbortSignal): Promise<VolumesView> {
    return this.record<VolumesView>('volumes', request, signal);
  }

  getPosition(request: PositionRequest, signal: AbortSignal): Promise<BondPositionView> {
    return this.record<BondPositionView>('position', request, signal);
  }

  /** kinds returns the kinds of every call so far. */
  kinds(): string[] {
    return this.calls.map((call) => call.kind);
  }

  /** last returns the last call of `kind`. */
  last(kind: 'bonds' | 'facets' | 'detail' | 'volumes' | 'position'): Pending {
    const found = this.calls.filter((call) => call.kind === kind).at(-1);
    if (found === undefined) {
      throw new Error(`no ${kind} call`);
    }
    return found;
  }

  private record<T>(
    kind: 'bonds' | 'facets' | 'detail' | 'volumes' | 'position',
    request: BondsRequest | FacetsRequest | BondDetailRequest | VolumesRequest | PositionRequest,
    signal: AbortSignal,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.calls.push({ kind, request, signal, resolve: (v) => resolve(v as T), reject });
    });
  }
}

/** FakeHistory is a history port over a query string, recording pushes and replaces. */
class FakeHistory implements HistoryPort {
  readonly writes: string[] = [];

  constructor(public current = '') {}

  query(): string {
    return this.current;
  }

  replace(query: string): void {
    this.writes.push(`replace ${query}`);
    this.current = query;
  }

  push(query: string): void {
    this.writes.push(`push ${query}`);
    this.current = query;
  }
}

/** FakeMedia is a media query whose match the test changes. */
class FakeMedia implements MediaQuery {
  matches = false;
  readonly listeners = new Set<() => void>();

  addEventListener(_type: 'change', listener: () => void): void {
    this.listeners.add(listener);
  }

  removeEventListener(_type: 'change', listener: () => void): void {
    this.listeners.delete(listener);
  }

  /** set changes the match and tells the listeners. */
  set(matches: boolean): void {
    this.matches = matches;
    this.listeners.forEach((listener) => listener());
  }
}

/** FakeObserver is the sentinel observer the fake factory created, with its callback. */
interface FakeObserver {
  readonly onChange: (entries: readonly { readonly isIntersecting: boolean }[]) => void;
  observed: number;
  disconnected: boolean;
}

const CRISIL_AAA: RatingView = {
  grade: 'AAA',
  notch: 'AAA',
  text: null,
  agency: 'CRISIL',
  agencyName: 'CRISIL',
  ratingDate: '2026-06-08',
  outlook: 'Stable',
};

/** bond returns a bond row with the given ISIN. */
function bond(isin: string): BondView {
  return {
    isin,
    issuerName: `Issuer ${isin}`,
    bseScripCode: null,
    rating: CRISIL_AAA,
    ratings: [CRISIL_AAA],
    couponRate: { value: 9, unit: 'PERCENT' },
    incomePerLakhFaceValuePerYear: 9000,
    interestFrequency: 'YEARLY',
    structure: 'REGULAR',
    redemptionDate: '2027-11-30',
    timeToMaturity: { value: 1, unit: 'YEARS' },
    matured: false,
    lastTrade: { tradeDate: '2026-11-27', closePrice: 1000, faceValue: 1000, tradedVolume: 3 },
    tradedVolume: 40,
    backing: 'SECURED',
    repaymentPriority: 'SENIOR',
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

/** page returns a bonds page of the given ISINs and nextToken. */
function page(isins: string[], nextToken: string | null = null): BondPageView {
  return {
    latestTradeDate: '2026-11-27',
    asOfDate: '2026-11-28',
    latestTradeAgeDays: 1,
    stale: false,
    volumePeriod: '1M',
    items: isins.map(bond),
    groups: null,
    nextToken,
  };
}

/** STALE is the data age the API sends for data 13 days old (decision 0012). */
const STALE = { latestTradeAgeDays: 13, stale: true } as const;

/** groupPage returns a group-mode page with one issuer group of three bonds. */
function groupPage(): BondPageView {
  return {
    ...page([]),
    groups: [
      {
        groupKey: 'g1',
        issuerName: 'Group One Limited',
        bondCount: 3,
        bestRating: { grade: 'AAA', notch: 'AAA' },
        worstRating: { grade: 'AA', notch: 'AA' },
        couponRange: null,
        maturityRange: null,
        tradedVolume: 5,
        issuerType: 'NON_PSU',
        defaultOnRecordCount: 0,
        bond: null,
      },
    ],
  };
}

/** facets returns a facets body with `matching` bonds, all rated AAA. */
function facets(matching: number): FacetsView {
  return {
    latestTradeDate: '2026-11-27',
    asOfDate: '2026-11-28',
    latestTradeAgeDays: 1,
    stale: false,
    totals: { matching, ratedAOrBetter: matching, issuers: 2 },
    groups: {
      ratingGrade: [{ value: 'AAA', count: matching }],
      ratingAgency: [],
      issuerType: [],
      security: [],
      seniority: [],
      interestFrequency: [],
      structure: [],
      taxTreatment: [],
      sharesListed: [],
    },
    issuers: [],
    industries: [],
    industryNotKnownCount: 0,
    couponHistogram: { bins: [], unknownCount: 0 },
    priceHistogram: { bins: [], unknownCount: 0 },
    creditEnhancedCount: 0,
    maturityHistogram: { bins: [], unknownCount: 0, maturedCount: 0 },
  };
}

/** fakeTimers adapts Vitest's fake timers to the Timers port. */
const fakeTimers = {
  setTimeout: (callback: () => void, ms: number): unknown => setTimeout(callback, ms),
  clearTimeout: (handle: unknown): void => {
    clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
};

let client: FakeClient;
let history: FakeHistory;
let stored: Map<string, string>;
let media: Record<string, FakeMedia>;
let observers: FakeObserver[];
let popListeners: Set<() => void>;
let deps: AppDeps;

/** store is a key-value store over `stored`. */
const store = (): KeyValueStore => ({
  getItem: (key) => stored.get(key) ?? null,
  setItem: (key, value) => {
    stored.set(key, value);
  },
});

/** createObserver records each observer it creates; it is one stable reference per test. */
const createObserver: ObserverFactory = (onChange) => {
  const observer: FakeObserver = { onChange, observed: 0, disconnected: false };
  observers.push(observer);
  return {
    observe: () => {
      observer.observed += 1;
    },
    disconnect: () => {
      observer.disconnected = true;
    },
  };
};

beforeEach(() => {
  vi.useFakeTimers();
  client = new FakeClient();
  history = new FakeHistory();
  stored = new Map();
  media = { [DRAWER_MEDIA_QUERY]: new FakeMedia(), [CARDS_MEDIA_QUERY]: new FakeMedia() };
  observers = [];
  popListeners = new Set();
  deps = {
    client,
    timers: fakeTimers,
    random: () => 0,
    history,
    store,
    matchMedia: (query) => media[query] ?? new FakeMedia(),
    onPopState: (listener) => {
      popListeners.add(listener);
      return () => popListeners.delete(listener);
    },
    createObserver,
    copyText: () => Promise.resolve(),
  };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** flush lets pending promise callbacks and `ms` of fake time run inside act. */
async function flush(ms = 0): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

/** answer resolves the last call of `kind` with `body` and lets the page render it. */
async function answer(
  kind: 'bonds' | 'facets' | 'detail' | 'volumes' | 'position',
  body: unknown,
): Promise<void> {
  client.last(kind).resolve(body);
  await flush();
}

/** loaded renders the app and answers the first bonds and facets calls. */
async function loaded(first: BondPageView = page(['A', 'B'], 't1'), matching = 2): Promise<void> {
  render(<App deps={deps} />);
  await flush();
  await answer('bonds', first);
  await answer('facets', facets(matching));
}

/** shownIsins returns the ISINs of the rows on screen, in order. */
function shownIsins(): string[] {
  return [...document.querySelectorAll('.bond-isin')].map((node) => node.textContent);
}

describe('App: default load (I-WEB-01, AC-1, AC-4)', () => {
  it('sends exactly one bonds and one facets call and shows their rows and counts', async () => {
    await loaded(page(['A', 'B', 'C']), 3);

    expect(client.kinds()).toEqual(['bonds', 'facets']);
    expect(client.last('bonds').request).toMatchObject({ mode: { kind: 'bonds' } });
    expect(client.last('bonds').request).not.toHaveProperty('pageToken');
    expect(shownIsins()).toEqual(['A', 'B', 'C']);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Bond Screener');
    expect(screen.getByText('3 bonds match')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'AAA 3' })).toBeTruthy();
  });

  it('starts from the URL filters and sort and the stored grouping and period', async () => {
    history.current = 'q=power&sort=coupon';
    stored.set(PREFERENCES_KEY, JSON.stringify({ grouped: true, volumePeriod: '3M' }));
    render(<App deps={deps} />);
    await flush();

    expect(client.last('bonds').request).toMatchObject({
      filters: { q: 'power' },
      sort: { key: 'coupon' },
      volumePeriod: '3M',
      mode: { kind: 'groups' },
    });
    expect(client.last('facets').request).toEqual({
      filters: expect.objectContaining({ q: 'power' }),
    });
  });

  it('shows the stale banner from the rows age and stale flag as sent, which win over the facets', async () => {
    render(<App deps={deps} />);
    await flush();
    await answer('bonds', { ...page(['A']), ...STALE });
    await answer('facets', facets(1));

    expect(screen.getByRole('note', { name: 'Data age' }).textContent).toBe(
      'Prices as of 27 Nov 2026 (13 days ago).',
    );
  });

  it('shows no stale banner when the rows are not stale, even if the facets are', async () => {
    render(<App deps={deps} />);
    await flush();
    await answer('bonds', page(['A']));
    await answer('facets', { ...facets(1), ...STALE });

    expect(screen.queryByRole('note', { name: 'Data age' })).toBeNull();
  });

  it('disposes the lifecycle on unmount: calls in flight are aborted', async () => {
    const { unmount } = render(<App deps={deps} />);
    await flush();
    unmount();

    expect(client.calls.every((call) => call.signal.aborted)).toBe(true);
    expect(popListeners.size).toBe(0);
  });
});

describe('App: infinite scroll (I-WEB-02, AC-3)', () => {
  it('asks for the next page with its token when the sentinel is visible, and appends it', async () => {
    await loaded(page(['A', 'B'], 't1'));

    act(() => {
      observers.at(-1)?.onChange([{ isIntersecting: true }]);
    });
    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds']);
    expect(client.last('bonds').request).toMatchObject({ pageToken: 't1' });
    await answer('bonds', page(['C'], null));

    expect(shownIsins()).toEqual(['A', 'B', 'C']);
    expect(document.querySelector('.scroll-sentinel')).toBeNull();
  });

  it('a paging error with the sentinel visible creates no new observer and asks nothing more', async () => {
    await loaded(page(['A'], 't1'));
    const created = observers.length;
    act(() => {
      observers.at(-1)?.onChange([{ isIntersecting: true }]);
    });
    client.last('bonds').reject(new ApiError('server', 500));
    await flush();

    expect(screen.getByRole('alert').textContent).toContain('Could not load more.');
    expect(observers).toHaveLength(created);
    expect(observers.at(-1)?.disconnected).toBe(false);
    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds']);
  });
});

describe('App: page parts from the lifecycle state (R7)', () => {
  it('marks the results busy while the list loads, and not once it has loaded', async () => {
    render(<App deps={deps} />);
    await flush();
    const results = screen.getByRole('region', { name: 'Results' });
    expect(results.getAttribute('aria-busy')).toBe('true');
    await answer('bonds', page(['A']));
    expect(results.getAttribute('aria-busy')).toBe('false');
  });

  it('shows the stale banner from the facets age and stale flag while the rows have not arrived', async () => {
    render(<App deps={deps} />);
    await flush();
    expect(screen.queryByRole('note', { name: 'Data age' })).toBeNull();
    await answer('facets', { ...facets(2), ...STALE });

    expect(screen.getByRole('note', { name: 'Data age' }).textContent).toContain('(13 days ago)');
  });

  it('passes the match count to the layout: the drawer offers Show N bonds', async () => {
    media[DRAWER_MEDIA_QUERY]?.set(true);
    await loaded(page(['A']), 7);
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));

    expect(screen.getByRole('button', { name: 'Show 7 bonds' })).toBeTruthy();
  });

  it('has exactly one complementary landmark named "Filters", and none in the drawer (W16b)', async () => {
    await loaded();

    const landmarks = screen.getAllByRole('complementary');
    expect(landmarks.map((landmark) => landmark.getAttribute('aria-label'))).toEqual(['Filters']);
    expect(landmarks[0]?.querySelector('.filter-rail')).not.toBeNull();

    act(() => {
      media[DRAWER_MEDIA_QUERY]?.set(true);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    expect(screen.queryAllByRole('complementary')).toEqual([]);
    expect(
      screen.getByRole('dialog', { name: 'Filters' }).querySelector('.filter-rail'),
    ).not.toBeNull();
  });

  it('hides the empty state while a new list loads', async () => {
    await loaded(page([]), 0);
    expect(screen.getByRole('heading', { name: 'No bonds match all of these' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pays monthly' }));

    expect(screen.queryByRole('heading', { name: 'No bonds match all of these' })).toBeNull();
  });
});

describe('App: filters, sort and the URL (LLD 3.3)', () => {
  it('a filter change sends bonds and facets after the debounce and pushes the URL', async () => {
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Pays monthly' }));
    expect(history.writes).toEqual(['push interestFrequency=MONTHLY']);
    await flush(QUERY_DEBOUNCE_MS);

    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds', 'facets']);
    expect(client.last('facets').request).toMatchObject({
      filters: { interestFrequencies: ['MONTHLY'] },
    });
  });

  it('a sort change sends only bonds and writes the sort with the current filters', async () => {
    history.current = 'q=power';
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Pays monthly' }));
    await flush(QUERY_DEBOUNCE_MS);
    await answer('bonds', page(['M']));
    await answer('facets', facets(1));
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
      target: { value: 'coupon' },
    });
    await flush(QUERY_DEBOUNCE_MS);

    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds', 'facets', 'bonds']);
    expect(history.current).toBe('interestFrequency=MONTHLY&sort=coupon');
  });

  it('Back restores that entry’s filters and sort and closes the write window', async () => {
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Pays monthly' }));
    history.current = 'sort=coupon';
    act(() => {
      popListeners.forEach((listener) => listener());
    });
    // Within the write window of the first click: only the settled window makes this a new entry.
    fireEvent.click(screen.getByRole('button', { name: 'Pays monthly' }));
    expect(history.writes.at(-1)).toBe('push interestFrequency=MONTHLY&sort=coupon');
    act(() => {
      history.current = 'sort=coupon';
      popListeners.forEach((listener) => listener());
    });
    await flush(QUERY_DEBOUNCE_MS);

    expect(client.last('bonds').request).toMatchObject({
      filters: { interestFrequencies: [] },
      sort: { key: 'coupon' },
    });
  });

  it('Back sets only what changed: a sort-only step sends only bonds, an equal query nothing (R8)', async () => {
    await loaded();
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
      target: { value: 'coupon' },
    });
    await flush(QUERY_DEBOUNCE_MS);
    await answer('bonds', page(['C']));
    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds']);

    act(() => {
      history.current = '';
      popListeners.forEach((listener) => listener());
    });
    await flush(QUERY_DEBOUNCE_MS);
    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds', 'bonds']);
    expect(client.last('bonds').request).toMatchObject({ sort: { key: 'rating' } });
    await answer('bonds', page(['A']));

    act(() => {
      history.current = 'q=power&sort=rating';
      popListeners.forEach((listener) => listener());
    });
    await flush(QUERY_DEBOUNCE_MS);
    expect(client.kinds()).toEqual(['bonds', 'facets', 'bonds', 'bonds', 'bonds', 'facets']);

    // A step to an entry with the same query in another form (a hash change) sends nothing.
    act(() => {
      history.current = 'sort=rating&q=power';
      popListeners.forEach((listener) => listener());
    });
    await flush(QUERY_DEBOUNCE_MS);
    expect(client.calls).toHaveLength(6);
  });

  it('issuer search in the rail sends only a facets call with the text', async () => {
    await loaded();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find an issuer' }), {
      target: { value: 'pow' },
    });
    await flush(QUERY_DEBOUNCE_MS);

    expect(client.kinds()).toEqual(['bonds', 'facets', 'facets']);
    expect(client.last('facets').request).toMatchObject({ issuerSearch: 'pow' });
    expect(screen.getByRole<HTMLInputElement>('searchbox', { name: 'Find an issuer' }).value).toBe(
      'pow',
    );
  });
});

describe('App: preferences and layout (AC-12, AC-18, AC-19)', () => {
  it('Group by issuer saves the preference and lists issuer groups, which expand', async () => {
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Group by issuer' }));
    await flush(QUERY_DEBOUNCE_MS);
    expect(client.last('bonds').request).toMatchObject({ mode: { kind: 'groups' } });
    expect(JSON.parse(stored.get(PREFERENCES_KEY) ?? '{}')).toMatchObject({ grouped: true });
    await answer('bonds', groupPage());

    fireEvent.click(screen.getByText('Group One Limited'));
    expect(client.last('bonds').request).toMatchObject({ mode: { kind: 'group', groupKey: 'g1' } });
    await answer('bonds', page(['G1']));
    expect(shownIsins()).toEqual(['G1']);
    fireEvent.click(screen.getByText('Group One Limited'));
    expect(shownIsins()).toEqual([]);
  });

  it("Show more bonds in an expanded group asks for the group's next page and appends it (W16c)", async () => {
    stored.set(PREFERENCES_KEY, JSON.stringify({ grouped: true }));
    await loaded(groupPage());
    fireEvent.click(screen.getByText('Group One Limited'));
    await answer('bonds', page(['G1'], 'gt1'));

    fireEvent.click(screen.getByRole('button', { name: 'Show more bonds in Group One Limited' }));
    expect(client.last('bonds').request).toMatchObject({
      mode: { kind: 'group', groupKey: 'g1' },
      pageToken: 'gt1',
    });
    await answer('bonds', page(['G2', 'G3']));
    expect(shownIsins()).toEqual(['G1', 'G2', 'G3']);
    expect(screen.queryByRole('button', { name: /more bonds in Group One Limited$/ })).toBeNull();
    expect(document.activeElement?.textContent).toContain('G2');

    fireEvent.click(screen.getByText('Group One Limited'));
    fireEvent.click(screen.getByText('Group One Limited'));
    await answer('bonds', page(['G1'], 'gt1'));
    fireEvent.click(screen.getByRole('button', { name: 'Show more bonds in Group One Limited' }));
    const pageCall = client.last('bonds');
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
      target: { value: 'coupon' },
    });
    expect(pageCall.signal.aborted).toBe(true);
    expect(shownIsins()).toEqual([]);
  });

  it('compact rows, columns and the volume period are saved; the period re-requests bonds', async () => {
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Compact rows' }));
    expect(document.querySelector('.results.compact')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    fireEvent.click(screen.getByRole('button', { name: 'Income' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Traded volume period' }), {
      target: { value: '3M' },
    });
    await flush(QUERY_DEBOUNCE_MS);

    expect(client.last('bonds').request).toMatchObject({ volumePeriod: '3M' });
    expect(JSON.parse(stored.get(PREFERENCES_KEY) ?? '{}')).toEqual({
      v: 2,
      columns: ['bond', 'ytm', 'rating', 'coupon', 'maturity', 'price', 'volume', 'income'],
      compact: true,
      grouped: false,
      volumePeriod: '3M',
      startNoteDismissed: false,
      staleDismissedFor: null,
    });
  });

  it('saves a dismissed tip and stale banner, and keeps them closed on the next visit (decision 0010)', async () => {
    const { unmount } = render(<App deps={deps} />);
    await flush();
    await answer('bonds', { ...page(['A']), ...STALE });
    await answer('facets', { ...facets(1), ...STALE });
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss tip' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss data age' }));

    expect(screen.queryByRole('note')).toBeNull();
    expect(JSON.parse(stored.get(PREFERENCES_KEY) ?? '{}')).toMatchObject({
      startNoteDismissed: true,
      staleDismissedFor: '2026-11-27',
    });
    unmount();
    render(<App deps={deps} />);
    await flush();
    await answer('bonds', { ...page(['A']), ...STALE });
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('Hide filters leaves the rail out', async () => {
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Hide filters' }));

    expect(document.querySelector('.rail-column')).toBeNull();
  });

  it('follows the drawer and cards media queries, also when they change', async () => {
    media[DRAWER_MEDIA_QUERY]?.set(true);
    await loaded();
    expect(screen.getByRole('button', { name: 'Filters' })).toBeTruthy();
    expect(document.querySelector('table')).not.toBeNull();

    act(() => {
      media[CARDS_MEDIA_QUERY]?.set(true);
      media[DRAWER_MEDIA_QUERY]?.set(false);
    });
    expect(document.querySelector('.result-cards')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
    expect(document.querySelector('.rail-column')).not.toBeNull();
  });
});

describe('App: list states (AC-15, AC-16)', () => {
  it('a failed load shows the error with Retry, and Retry resends and shows the rows', async () => {
    render(<App deps={deps} />);
    await flush();
    client.last('bonds').reject(new ApiError('server', 500));
    await flush();
    expect(screen.getByRole('alert').textContent).toContain('Could not load the bonds.');
    expect(document.querySelector('.bond-isin')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await answer('bonds', page(['A']));
    await answer('facets', facets(1));
    expect(shownIsins()).toEqual(['A']);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a 400 offers Clear filters, which clears the filters', async () => {
    history.current = 'q=power';
    render(<App deps={deps} />);
    await flush();
    client.last('bonds').reject(new ApiError('client', 400));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await flush(QUERY_DEBOUNCE_MS);

    expect(client.last('bonds').request).toMatchObject({ filters: { q: '' } });
    expect(history.current).toBe('');
  });

  it('a failed issuer search shows the error while the rows stay', async () => {
    await loaded();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find an issuer' }), {
      target: { value: 'pow' },
    });
    await flush(QUERY_DEBOUNCE_MS);
    client.last('facets').reject(new ApiError('server', 500));
    await flush();

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(shownIsins()).toEqual(['A', 'B']);
  });

  it('an empty list shows the empty state, with suggestions only while facets are loaded', async () => {
    history.current = 'ratingGrade=AAA&q=zzz';
    render(<App deps={deps} />);
    await flush();
    await answer('bonds', page([]));
    const none = facets(0);
    await answer('facets', {
      ...none,
      groups: { ...none.groups, ratingGrade: [{ value: 'AA', count: 7 }] },
    });
    expect(screen.getByRole('heading', { name: 'No bonds match all of these' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Remove ‘Rating AAA’/ })).toBeTruthy();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Find an issuer' }), {
      target: { value: 'pow' },
    });
    expect(screen.getByRole('heading', { name: 'No bonds match all of these' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Remove ‘Rating AAA’/ })).toBeNull();
  });
});

/**
 * detail is a bond's details answer for `quantity` bonds, with one payment. Its bond has no close
 * price, so the API sends no `youPay`, `youEarn` or `youGetBack` (W-1 review R3).
 */
function detail(
  isin: string,
  quantity: number,
  issuerName: string | null = 'ACME',
): BondDetailView {
  const amounts = { interest: 90, principal: 0, total: 90 };
  const row = bond(isin);
  return {
    latestTradeDate: '2026-11-27',
    asOfDate: '2026-11-28',
    volumePeriod: '1M',
    bond: { ...row, issuerName, lastTrade: { ...row.lastTrade, closePrice: null } },
    lastTradeAgeDays: 1,
    priceStale: false,
    thinlyTraded: false,
    outstandingFaceValue: { value: 1000, basis: 'ORIGINAL_FACE_VALUE', changedOn: null },
    issueDate: '2020-01-01',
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
    trading: { issuerBondCount: 1, periods: [] },
    cashFlows: {
      quantity,
      payments: [
        {
          repair: null,
          dueDate: '2027-01-01',
          kind: 'INTEREST',
          perBond: amounts,
          forQuantity: amounts,
        },
      ],
      totalPerBond: amounts,
      totalForQuantity: amounts,
      youPay: null,
      youReceive: 90,
      youEarn: null,
      youGetBack: null,
    },
  };
}

describe('U-WEB-25: the bond page wiring (decision 0006)', () => {
  it('opens the bond page for ?bond=<ISIN>, sending no screener call, then lists the issuer', async () => {
    history.current = 'bond=inea00000001';
    render(<App deps={deps} />);
    await flush();

    expect(client.kinds()).toEqual(['detail']);
    expect(client.last('detail').request).toEqual({ isin: 'INEA00000001', quantity: 1 });
    expect(screen.getByRole('status').textContent).toBe('Loading the bond…');

    await answer('detail', detail('INEA00000001', 1));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('ACME');
    expect(client.kinds()).toEqual(['detail', 'bonds', 'volumes']);
    const issuerCall = client.last('bonds').request as BondsRequest;
    expect(issuerCall.filters.issuers).toEqual(['ACME']);
    expect(issuerCall.filters.includeMatured).toBe(true);
    expect(issuerCall.sort).toEqual({ key: 'maturity', order: 'asc' });
    await answer('bonds', page(['A', 'B']));
    expect(screen.getByText(/See all of ACME/)).toBeTruthy();
    expect(history.writes).toEqual([]);
  });

  it('asks again for a valid number of bonds after the pause, aborting the call it replaces', async () => {
    history.current = 'bond=INEA00000001';
    render(<App deps={deps} />);
    await flush();
    await answer('detail', detail('INEA00000001', 1, null));
    expect(client.kinds().filter((kind) => kind === 'detail')).toEqual(['detail']);

    const box = screen.getByLabelText('Number of bonds');
    fireEvent.change(box, { target: { value: '0' } });
    await flush(1000);
    expect(client.kinds().filter((kind) => kind === 'detail')).toEqual(['detail']);
    expect(box.getAttribute('aria-invalid')).toBe('true');

    fireEvent.change(box, { target: { value: '2' } });
    await flush(100);
    fireEvent.change(box, { target: { value: '25' } });
    await flush(299);
    expect(client.kinds().filter((kind) => kind === 'detail')).toEqual(['detail']);
    await flush(1);
    expect(client.last('detail').request).toEqual({ isin: 'INEA00000001', quantity: 25 });

    fireEvent.change(box, { target: { value: '30' } });
    await flush(300);
    const replaced = client.calls.filter((call) => call.kind === 'detail')[1];
    expect(replaced?.signal.aborted).toBe(true);
    await answer('detail', detail('INEA00000001', 30, null));
    expect(screen.getByText(/for 30 bonds/)).toBeTruthy();
  });

  it('shows a bond outside the universe as not found and another failure with Try again', async () => {
    history.current = 'bond=INEA00000001';
    render(<App deps={deps} />);
    await flush();
    client.last('detail').reject(new ApiError('client', 404));
    await flush();
    expect(screen.getByRole('status').textContent).toContain('No bond with ISIN INEA00000001');

    cleanup();
    render(<App deps={deps} />);
    await flush();
    client.last('detail').reject(new ApiError('server', 500));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await flush();
    expect(client.kinds().filter((kind) => kind === 'detail')).toHaveLength(3);
    await answer('detail', detail('INEA00000001', 1));
    expect(screen.getByText('Loading the issuer’s bonds…')).toBeTruthy();
    client.last('bonds').reject(new ApiError('server', 500));
    await flush();
    const issuerSection = screen.getByRole('region', { name: 'Bonds from this issuer' });
    expect(within(issuerSection).getByRole('alert').textContent).toContain(
      'The issuer’s bonds could not be loaded.',
    );
    const bondsCalls = client.kinds().filter((kind) => kind === 'bonds').length;
    fireEvent.click(within(issuerSection).getByRole('button', { name: 'Try again' }));
    await flush();
    expect(client.kinds().filter((kind) => kind === 'bonds')).toHaveLength(bondsCalls + 1);
    await answer('bonds', page(['A']));
    expect(screen.getByText(/See all of ACME/)).toBeTruthy();
  });

  it('keeps the latest answer when a replaced call answers or fails after it', async () => {
    history.current = 'bond=INEA00000001';
    render(<App deps={deps} />);
    await flush();
    await answer('detail', detail('INEA00000001', 1, null));
    const box = screen.getByLabelText('Number of bonds');
    fireEvent.change(box, { target: { value: '25' } });
    await flush(300);
    const replaced = client.last('detail');
    fireEvent.change(box, { target: { value: '30' } });
    await flush(300);
    await answer('detail', detail('INEA00000001', 30, null));
    replaced.resolve(detail('INEA00000001', 25, null));
    await flush();
    expect(screen.getByText(/for 30 bonds/)).toBeTruthy();
    replaced.reject(new ApiError('server', 500));
    await flush();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ignores an aborted call when the page closes', async () => {
    history.current = 'bond=INEA00000001';
    const { unmount } = render(<App deps={deps} />);
    await flush();
    const call = client.last('detail');
    unmount();
    expect(call.signal.aborted).toBe(true);
    call.reject(new DOMException('aborted', 'AbortError'));
    await flush();
  });
});

/** SERIES are the fixtures' answers: the bond's 3 months, the issuer's, and one with a size range. */
const SERIES = {
  bond: everyDay as unknown as VolumesView,
  issuer: issuerSeries as unknown as VolumesView,
  sizeFilter: sizeFilter as unknown as VolumesView,
};

/** tiles returns the labels of the chart's tiles on screen. */
function tiles(): (string | null)[] {
  return [...document.querySelectorAll('.trading-chart .chart-tile dt')].map(
    (label) => label.textContent,
  );
}

/** openBond opens the bond page of INEA00000001 and answers its details, so the chart is asked for. */
async function openBond(): Promise<void> {
  history.current = 'bond=INEA00000001';
  render(<App deps={deps} />);
  await flush();
  await answer('detail', detail('INEA00000001', 1));
}

/** openDialog opens the chart dialog from the list's first volume figure and returns the figure. */
async function openDialog(): Promise<HTMLElement> {
  await loaded(page(['A', 'B'], 't1'));
  const figure = required(
    screen.getAllByRole('button', { name: /show the trading chart of/ })[0] ?? null,
  );
  fireEvent.click(figure);
  await flush();
  return figure;
}

describe('U-WEB-26: the trading chart’s calls from the bond page (decisions 0007 and 0045)', () => {
  it('asks for the bond’s 3-month daily series once the bond is known, then each choice', async () => {
    history.current = 'bond=INEA00000001';
    render(<App deps={deps} />);
    await flush();
    expect(client.kinds()).toEqual(['detail']);
    await answer('detail', detail('INEA00000001', 1));
    expect(client.last('volumes').request).toEqual({
      isin: 'INEA00000001',
      scope: 'BOND',
      period: '3M',
      bucket: 'DAY',
    });
    expect(screen.getByText('Loading the chart…')).toBeTruthy();
    await answer('volumes', SERIES.bond);
    expect(tiles()).toEqual(['Last price', 'Yield to maturity', 'Bonds traded', 'Days traded']);

    // Another number of bonds asks for the details again, never for the series
    const first = client.last('volumes');
    fireEvent.change(screen.getByLabelText('Number of bonds'), { target: { value: '4' } });
    await flush(300);
    expect(client.last('detail').request).toEqual({ isin: 'INEA00000001', quantity: 4 });
    expect(client.kinds().filter((kind) => kind === 'volumes')).toHaveLength(1);
    expect(first.signal.aborted).toBe(false);
    await answer('detail', detail('INEA00000001', 4));

    fireEvent.click(screen.getByRole('button', { name: '6M' }));
    await flush();
    const second = client.last('volumes');
    expect(second.request).toMatchObject({ scope: 'BOND', period: '6M', bucket: 'DAY' });
    fireEvent.click(screen.getByLabelText(/of the issuer’s bonds/));
    await flush();
    expect(second.signal.aborted).toBe(true);
    expect(client.last('volumes').request).toMatchObject({ scope: 'ISSUER', period: '6M' });
    // The replaced call's late answer never replaces the latest one
    await answer('volumes', SERIES.issuer);
    second.resolve(SERIES.bond);
    await flush();
    expect(tiles()).toEqual(['Bonds traded', 'Days traded']);
  });

  it('shows a failed series with Try again, which asks again', async () => {
    await openBond();
    client.last('volumes').reject(new ApiError('server', 500));
    await flush();
    const before = client.kinds().filter((kind) => kind === 'volumes').length;
    const chart = screen.getByText(/The chart could not be loaded/);
    fireEvent.click(within(chart).getByRole('button', { name: 'Try again' }));
    await flush();
    expect(client.kinds().filter((kind) => kind === 'volumes')).toHaveLength(before + 1);
  });

  it('sends no series call for a bond outside the universe, and none after the page closes', async () => {
    history.current = 'bond=INEA00000001';
    const { unmount } = render(<App deps={deps} />);
    await flush();
    client.last('detail').reject(new ApiError('client', 404));
    await flush();
    expect(client.kinds()).toEqual(['detail']);
    cleanup();
    render(<App deps={deps} />);
    await flush();
    await answer('detail', detail('INEA00000001', 1, null));
    const call = client.last('volumes');
    expect(screen.getByLabelText(/no issuer name on record/)).toHaveProperty('disabled', true);
    cleanup();
    expect(call.signal.aborted).toBe(true);
    call.reject(new DOMException('aborted', 'AbortError'));
    await flush();
    unmount();
  });
});

for (const [where, open] of [
  ['bond page', openBond],
  ['dialog', openDialog],
] as const) {
  describe(`U-WEB-73 and U-WEB-75: the trading chart on the ${where}`, () => {
    it('sends one call for each of 1W, 1M, 3M and 6M and aborts the one it replaces', async () => {
      await open();
      await answer('volumes', SERIES.bond);
      for (const period of ['1W', '1M', '3M', '6M'] as const) {
        const sent = client.kinds().filter((kind) => kind === 'volumes').length;
        const replaced = client.last('volumes');
        fireEvent.click(screen.getByRole('button', { name: period }));
        await flush();
        expect(client.kinds().filter((kind) => kind === 'volumes')).toHaveLength(sent + 1);
        expect(client.last('volumes').request).toMatchObject({ period, bucket: 'DAY' });
        expect(client.last('volumes').signal.aborted).toBe(false);
        expect(replaced.signal.aborted).toBe(true);
      }
    });

    it('offers Try again for a failed call and for an answer whose chart is null', async () => {
      await open();
      client.last('volumes').reject(new ApiError('server', 500));
      await flush();
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      await flush();
      await answer('volumes', { ...SERIES.bond, chart: null });
      expect(screen.getByRole('alert').textContent).toContain('The chart could not be loaded.');
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      await flush();
      await answer('volumes', SERIES.bond);
      expect(screen.queryByRole('alert')).toBeNull();
      expect(tiles()).toHaveLength(4);
    });

    it('sends the reader’s size range, and outlines and counts as the API answers (U-WEB-35)', async () => {
      await open();
      await answer('volumes', SERIES.bond);
      expect(document.querySelector('.chart-bar-outside, .chart-size-filter')).toBeNull();
      fireEvent.change(screen.getByLabelText('At least'), { target: { value: '5' } });
      fireEvent.change(screen.getByLabelText('At most'), { target: { value: '10' } });
      fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
      await flush();
      expect(client.last('volumes').request).toMatchObject({ minUnits: '5', maxUnits: '10' });
      await answer('volumes', SERIES.sizeFilter);
      const outside = sizeFilter.chart.days.filter((day) => day.traded && day.outsideRange);
      expect(outside.length).toBeGreaterThan(0);
      expect(document.querySelectorAll('.chart-bar-outside')).toHaveLength(outside.length);
      expect(document.querySelector('.chart-size-filter')?.textContent).toBe(
        '18 of 37 traded days are within your range (5 to 10); any others are outlined.',
      );
    });
  });
}

describe('U-WEB-75: one chart on the page and in the dialog', () => {
  it('draws the same tiles, panes and table in both, and no traded-by-period table', async () => {
    /** drawn returns the chart's markup without the issuer choice, whose count only the page knows. */
    const drawn = (): string[] =>
      ['.chart-tiles', '.chart-readout', '.chart-panes', '.chart-basis', '.chart-table'].map(
        (part) => required(document.querySelector(`.trading-chart ${part}`)).outerHTML,
      );
    await openBond();
    await answer('volumes', SERIES.bond);
    const section = required(document.getElementById('bond-trading'));
    expect(within(section).getByRole('heading').textContent).toBe('Price, yield and trading');
    expect(section.querySelectorAll('table')).toHaveLength(1);
    expect(section.querySelector('[class*="liquidity"]')).toBeNull();
    const onPage = drawn();
    cleanup();

    history.current = '';
    await openDialog();
    await answer('volumes', SERIES.bond);
    expect(drawn()).toEqual(onPage);
  });
});

/** placed is the position answer of bond B between A and C, with `over` fields. */
function placed(over: Partial<BondPositionView> = {}): BondPositionView {
  return {
    latestTradeDate: '2026-11-27',
    asOfDate: '2026-11-28',
    isin: 'INEA00000001',
    position: 3,
    total: 779,
    previous: { isin: 'INEB00000001', issuerName: 'BETA' },
    next: { isin: 'INEC00000001', issuerName: null },
    ...over,
  };
}

/** listNav returns the Previous and Next navigation, or null. */
function listNav(): HTMLElement | null {
  return screen.queryByRole('navigation', { name: 'Bonds in your list' });
}

/** openFromList renders a bond page reached from a filtered, sorted list, details answered. */
async function openFromList(): Promise<() => void> {
  history.current = 'bond=INEA00000001&from=list&ratingGrade=AA&sort=ytm';
  const { unmount } = render(<App deps={deps} />);
  await flush();
  expect(client.kinds()).toEqual(['detail']);
  await answer('detail', detail('INEA00000001', 1));
  return unmount;
}

describe('U-WEB-45: Previous and Next wiring (decision 0018)', () => {
  it('sends one position call after the details, with the list and the stored period', async () => {
    stored.clear();
    savePreferences({ ...loadPreferences(store), volumePeriod: '3M' }, store);
    await openFromList();

    const call = client.last('position');
    expect(call.request).toMatchObject({
      isin: 'INEA00000001',
      sort: { key: 'ytm' },
      volumePeriod: '3M',
      filters: { ratingGrades: ['AA'] },
    });
    expect(listNav()).toBeNull();
    await answer('position', placed());

    const nav = required(listNav());
    expect(nav.textContent).toBe('← Previous3 of 779Next →');
    expect(within(nav).getByRole('link', { name: 'Previous: BETA' }).getAttribute('href')).toBe(
      '/?bond=INEB00000001&from=list&ratingGrade=AA&sort=ytm',
    );
    expect(
      within(nav).getByRole('link', { name: 'Next: Not on record' }).getAttribute('href'),
    ).toBe('/?bond=INEC00000001&from=list&ratingGrade=AA&sort=ytm');
    expect(screen.getByRole('link', { name: '← All bonds' }).getAttribute('href')).toBe(
      '/?ratingGrade=AA&sort=ytm',
    );

    fireEvent.change(screen.getByLabelText('Number of bonds'), { target: { value: '4' } });
    await flush(1000);
    await answer('detail', detail('INEA00000001', 4));
    expect(client.kinds().filter((kind) => kind === 'position')).toHaveLength(1);
  });

  it.each([
    ['only Next at the start', { position: 1, previous: null }, ['Next →']],
    ['only Previous at the end', { position: 779, next: null }, ['← Previous']],
  ])('shows %s', async (_name, over, links) => {
    await openFromList();
    await answer('position', placed(over));
    expect(
      within(required(listNav()))
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(links);
  });

  it('shows nothing for a bond outside the list or a failed call', async () => {
    await openFromList();
    await answer('position', placed({ position: null, previous: null, next: null }));
    expect(listNav()).toBeNull();
    cleanup();

    client = new FakeClient();
    deps = { ...deps, client };
    await openFromList();
    client.last('position').reject(new ApiError('server', 500));
    await flush();
    expect(listNav()).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('aborts the call when the page closes', async () => {
    const unmount = await openFromList();
    const call = client.last('position');
    unmount();
    expect(call.signal.aborted).toBe(true);
  });

  it('sends none for a bare bond link, which goes back to the unfiltered list', async () => {
    history.current = 'bond=INEA00000001';
    render(<App deps={deps} />);
    await flush();
    await answer('detail', detail('INEA00000001', 1));
    expect(client.kinds()).not.toContain('position');
    expect(listNav()).toBeNull();
    expect(screen.getByRole('link', { name: '← All bonds' }).getAttribute('href')).toBe('/');
  });
});

describe('U-WEB-43: a row carries the list to the bond page (decision 0018)', () => {
  it('links View full details with the current canonical query', async () => {
    history.current = 'ratingGrade=AA&sort=ytm';
    await loaded(page(['A']), 1);
    fireEvent.click(required(document.querySelector<HTMLElement>('.row-toggle')));
    await flush();
    expect(screen.getByRole('link', { name: 'View full details →' }).getAttribute('href')).toBe(
      '/?bond=A&from=list&ratingGrade=AA&sort=ytm',
    );
  });
});

/** required returns a value the test expects to exist, and fails the test when it does not. */
function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error('expected a value');
  }
  return value;
}

describe('U-WEB-27: the row Cash flow wiring (decision 0008)', () => {
  /** openCashFlow opens bond A's row detail, then its Cash flow section. */
  async function openCashFlow(): Promise<HTMLDetailsElement> {
    await loaded();
    fireEvent.click(required(document.querySelector('.bond-row')));
    await flush();
    expect(client.kinds()).toEqual(['bonds', 'facets']);
    const section = required(document.querySelector<HTMLDetailsElement>('.row-cash-flow'));
    section.open = true;
    fireEvent(section, new Event('toggle'));
    await flush();
    return section;
  }

  it('asks for the payments only once opened, then again for another number of bonds', async () => {
    const section = await openCashFlow();
    expect(client.last('detail').request).toEqual({ isin: 'A', quantity: 1 });
    expect(within(section).getByRole('status').textContent).toBe('Loading the payments…');
    await answer('detail', detail('A', 1));
    expect(within(section).getByRole('table')).toBeTruthy();

    fireEvent.click(within(section).getByRole('button', { name: 'One bond more' }));
    await flush(299);
    expect(client.kinds().filter((kind) => kind === 'detail')).toHaveLength(1);
    await flush(1);
    expect(client.last('detail').request).toEqual({ isin: 'A', quantity: 2 });
    await answer('detail', detail('A', 2));
    expect(within(section).getByText(/for 2 bonds/)).toBeTruthy();

    fireEvent.change(within(section).getByLabelText('Number of bonds'), {
      target: { value: '0' },
    });
    await flush(1000);
    expect(client.kinds().filter((kind) => kind === 'detail')).toHaveLength(2);
  });

  it('offers Try again after a failure, ignores a replaced answer, and aborts on close', async () => {
    const section = await openCashFlow();
    client.last('detail').reject(new ApiError('server', 500));
    await flush();
    fireEvent.click(within(section).getByRole('button', { name: 'Try again' }));
    await flush();
    expect(client.kinds().filter((kind) => kind === 'detail')).toHaveLength(2);
    const replaced = client.last('detail');

    fireEvent.change(within(section).getByLabelText('Number of bonds'), {
      target: { value: '5' },
    });
    await flush(300);
    expect(replaced.signal.aborted).toBe(true);
    await answer('detail', detail('A', 5));
    replaced.resolve(detail('A', 1));
    replaced.reject(new ApiError('server', 500));
    await flush();
    expect(within(section).getByText(/for 5 bonds/)).toBeTruthy();
    expect(within(section).queryByRole('alert')).toBeNull();

    fireEvent.change(within(section).getByLabelText('Number of bonds'), {
      target: { value: '6' },
    });
    await flush(300);
    const open = client.last('detail');
    fireEvent.click(required(document.querySelector('.bond-row')));
    await flush();
    expect(open.signal.aborted).toBe(true);
  });
});

describe('U-WEB-34: the list’s trading chart', () => {
  it('opens from a volume figure without opening the row, asks for that bond’s series and closes', async () => {
    const figure = await openDialog();
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('· A');
    expect(dialog.textContent).toContain('All the issuer’s bonds');
    expect(document.querySelector('.detail-row')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(figure);
  });
});
