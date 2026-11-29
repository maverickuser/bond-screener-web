// U-WEB-01: the URL codec (LLD 3.3, AC-18) with a fake history and fake timers.
import { afterEach, describe, expect, it } from 'vitest';
import {
  BACKINGS,
  INTEREST_FREQUENCIES,
  ISSUER_TYPES,
  RATING_AGENCIES,
  RATING_GRADES,
  REPAYMENT_PRIORITIES,
  STRUCTURES,
} from '../domain/enums';
import { emptyFilters, type ScreenerFilters } from '../domain/filters';
import { SORT_KEYS, type ScreenerSort } from '../domain/sort';
import {
  MAX_ISSUERS,
  MAX_SEARCH_LENGTH,
  URL_SETTLE_MS,
  browserHistory,
  createUrlWriter,
  readFilters,
  writeFilters,
  type HistoryPort,
  type Timers,
} from './url';

/** fullFilters sets every filter to a non-default value. */
function fullFilters(): ScreenerFilters {
  return {
    q: 'power finance',
    issuers: ['Tata Capital', 'Bajaj Finance'],
    ratingGrades: ['AAA', 'AA'],
    ratingAgencies: ['CRISIL', 'CARE'],
    coupon: ['8.5', '12'],
    maturityYears: ['0', '1.25'],
    includeMatured: true,
    issuerTypes: ['NON_PSU'],
    security: ['SECURED'],
    seniority: ['SENIOR'],
    interestFrequencies: ['MONTHLY', 'YEARLY'],
    structures: ['REGULAR'],
    hideDefaults: true,
  };
}

/** FakeHistory records every write and keeps the current query. */
class FakeHistory implements HistoryPort {
  current = '';
  readonly calls: string[] = [];
  query(): string {
    return this.current;
  }
  replace(query: string): void {
    this.current = query;
    this.calls.push(`replace ${query}`);
  }
  push(query: string): void {
    this.current = query;
    this.calls.push(`push ${query}`);
  }
}

/** FakeTimers runs scheduled callbacks only when advanced. */
class FakeTimers implements Timers {
  now = 0;
  private next = 1;
  private readonly due = new Map<number, { at: number; callback: () => void }>();
  setTimeout(callback: () => void, ms: number): unknown {
    const handle = this.next++;
    this.due.set(handle, { at: this.now + ms, callback });
    return handle;
  }
  clearTimeout(handle: unknown): void {
    this.due.delete(handle as number);
  }
  advance(ms: number): void {
    this.now += ms;
    for (const [handle, entry] of [...this.due]) {
      if (entry.at <= this.now) {
        this.due.delete(handle);
        entry.callback();
      }
    }
  }
  get pending(): number {
    return this.due.size;
  }
}

describe('readFilters and writeFilters', () => {
  it('round-trips every filter and the sort with the API parameter names', () => {
    const filters = fullFilters();
    const sort: ScreenerSort = { key: 'coupon', order: 'asc' };

    const query = writeFilters(filters, sort);
    const read = readFilters(`?${query}`);

    expect(query).toBe(
      'couponMax=12&couponMin=8.5&hideDefaults=true&includeMatured=true&interestFrequency=MONTHLY' +
        '&interestFrequency=YEARLY&issuer=Bajaj%20Finance&issuer=Tata%20Capital&issuerType=NON_PSU' +
        '&maturityMaxYears=1.25&maturityMinYears=0&order=asc&q=power%20finance&ratingAgency=CARE&ratingAgency=CRISIL' +
        '&ratingGrade=AA&ratingGrade=AAA&security=SECURED&seniority=SENIOR&sort=coupon&structure=REGULAR',
    );
    expect(read.sort).toEqual(sort);
    expect(read.filters).toEqual({
      ...filters,
      issuers: ['Bajaj Finance', 'Tata Capital'],
      ratingAgencies: ['CRISIL', 'CARE'],
    });
    expect(writeFilters(read.filters, read.sort)).toBe(query);
  });

  it('round-trips every enum member of every multi-valued filter', () => {
    const filters: ScreenerFilters = {
      ...emptyFilters(),
      ratingGrades: [...RATING_GRADES],
      ratingAgencies: [...RATING_AGENCIES],
      issuerTypes: [...ISSUER_TYPES],
      security: [...BACKINGS],
      seniority: [...REPAYMENT_PRIORITIES],
      interestFrequencies: [...INTEREST_FREQUENCIES],
      structures: [...STRUCTURES],
    };

    expect(readFilters(writeFilters(filters, { key: 'rating' })).filters).toEqual(filters);
  });

  it('round-trips every sort key with both orders', () => {
    for (const key of SORT_KEYS) {
      for (const order of ['asc', 'desc'] as const) {
        const read = readFilters(writeFilters(emptyFilters(), { key, order }));
        expect(read.sort.key).toBe(key);
        expect(read.sort.order ?? (key === 'coupon' || key === 'volume' ? 'desc' : 'asc')).toBe(
          order,
        );
      }
    }
  });

  it('writes nothing for empty filters and the default sort, and reads that back as defaults', () => {
    expect(writeFilters(emptyFilters(), { key: 'rating', order: 'asc' })).toBe('');
    expect(readFilters('')).toEqual({ filters: emptyFilters(), sort: { key: 'rating' } });
  });

  it('gives one URL for the same screen in any input order, so a shared link reproduces the query', () => {
    const a = writeFilters(fullFilters(), { key: 'issuer' });
    const reordered: ScreenerFilters = {
      ...fullFilters(),
      issuers: ['Bajaj Finance', 'Tata Capital', 'Bajaj Finance'],
      ratingGrades: ['AA', 'AAA'],
      q: '  power   finance ',
    };

    expect(writeFilters(reordered, { key: 'issuer', order: 'asc' })).toBe(a);
    expect(writeFilters(readFilters(a).filters, readFilters(a).sort)).toBe(a);
  });

  it('drops unknown parameters and unknown enum values on read', () => {
    const read = readFilters(
      '?utm_source=x&volumePeriod=3M&ratingGrade=AAA&ratingGrade=ZZZ&structure=regular&security=NOT_KNOWN',
    );

    expect(read.filters).toEqual({
      ...emptyFilters(),
      ratingGrades: ['AAA'],
      security: ['NOT_KNOWN'],
    });
  });

  it('drops off-grid, out-of-range and crossed range bounds', () => {
    expect(readFilters('couponMin=8.3&couponMax=12').filters.coupon).toEqual(['0', '16']);
    expect(readFilters('couponMin=8&couponMax=17').filters.coupon).toEqual(['0', '16']);
    expect(readFilters('maturityMinYears=5&maturityMaxYears=2').filters.maturityYears).toEqual([
      '0',
      '10',
    ]);
    expect(readFilters('couponMin=7.50').filters.coupon).toEqual(['7.5', '16']);
    expect(readFilters('maturityMaxYears=3').filters.maturityYears).toEqual(['0', '3']);
  });

  it('drops invalid flags, sorts and orders, and repeated single-valued parameters', () => {
    const read = readFilters('includeMatured=yes&hideDefaults=1&sort=duration&order=up&q=a&q=b');

    expect(read).toEqual({ filters: emptyFilters(), sort: { key: 'rating' } });
    expect(readFilters('sort=price&sort=coupon').sort).toEqual({ key: 'rating' });
    expect(readFilters('order=desc').sort).toEqual({ key: 'rating', order: 'desc' });
  });

  it('never writes an invalid value it was given', () => {
    const invalid = {
      ...emptyFilters(),
      ratingGrades: ['NOPE'],
      coupon: ['9', '3'],
    } as unknown as ScreenerFilters;

    expect(writeFilters(invalid, { key: 'rating' })).toBe('');
  });

  it(`keeps search text of ${MAX_SEARCH_LENGTH} characters and drops longer text`, () => {
    const atLimit = 'a'.repeat(MAX_SEARCH_LENGTH);
    const over = 'a'.repeat(MAX_SEARCH_LENGTH + 1);

    expect(MAX_SEARCH_LENGTH).toBe(64);
    expect(readFilters(`q=${atLimit}`).filters.q).toBe(atLimit);
    expect(readFilters(`q=${over}`).filters.q).toBe('');
    expect(readFilters(`q=%20%20${atLimit}%20`).filters.q).toBe(atLimit);
    expect(writeFilters({ ...emptyFilters(), q: over }, { key: 'rating' })).toBe('');
  });

  it(`keeps the first ${MAX_ISSUERS} distinct issuers and drops the rest`, () => {
    const names = Array.from(
      { length: MAX_ISSUERS + 3 },
      (_, i) => `I${String(i).padStart(2, '0')}`,
    );
    const search = ['I00', ...names, ''].map((name) => `issuer=${name}`).join('&');

    const read = readFilters(search);

    expect(MAX_ISSUERS).toBe(20);
    expect(read.filters.issuers).toEqual(names.slice(0, MAX_ISSUERS));
    expect(
      readFilters(writeFilters({ ...emptyFilters(), issuers: names }, { key: 'rating' })).filters
        .issuers,
    ).toHaveLength(MAX_ISSUERS);
  });
});

describe('createUrlWriter', () => {
  const sort: ScreenerSort = { key: 'rating' };
  const withQ = (q: string): ScreenerFilters => ({ ...emptyFilters(), q });

  it('pushes the first change once settled, then replaces within the debounce window', () => {
    const history = new FakeHistory();
    const timers = new FakeTimers();
    const writer = createUrlWriter(history, timers);

    writer.write(withQ('t'), sort);
    timers.advance(URL_SETTLE_MS - 1);
    writer.write(withQ('ta'), sort);
    timers.advance(URL_SETTLE_MS - 1);
    writer.write(withQ('tata'), sort);

    expect(history.calls).toEqual(['push q=t', 'replace q=ta', 'replace q=tata']);
  });

  it('pushes a new entry for a change after the window settles, so Back returns to the previous set', () => {
    const history = new FakeHistory();
    const timers = new FakeTimers();
    const writer = createUrlWriter(history, timers);

    writer.write(withQ('tata'), sort);
    timers.advance(URL_SETTLE_MS);
    writer.write(withQ('tata'), { key: 'coupon' });

    expect(history.calls).toEqual(['push q=tata', 'push q=tata&sort=coupon']);
    expect(timers.pending).toBe(1);
  });

  it('writes nothing when the query is unchanged', () => {
    const history = new FakeHistory();
    history.current = 'q=tata';
    const timers = new FakeTimers();
    const writer = createUrlWriter(history, timers);

    writer.write(withQ(' tata '), sort);

    expect(history.calls).toEqual([]);
    expect(timers.pending).toBe(0);
  });

  it('settle ends the window, so the next change pushes', () => {
    const history = new FakeHistory();
    const timers = new FakeTimers();
    const writer = createUrlWriter(history, timers, 1000);

    writer.write(withQ('a'), sort);
    writer.settle();
    writer.settle();
    writer.write(withQ('b'), sort);

    expect(history.calls).toEqual(['push q=a', 'push q=b']);
    expect(timers.pending).toBe(1);
  });
});

describe('browserHistory', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('reads the query and writes same-document URLs on the current path', () => {
    window.history.replaceState(null, '', '/screen?q=old');
    const port = browserHistory();
    const before = window.history.length;

    expect(port.query()).toBe('q=old');
    port.push('q=new');
    expect(window.location.pathname + window.location.search).toBe('/screen?q=new');
    expect(window.history.length).toBe(before + 1);
    port.replace('');
    expect(window.location.pathname + window.location.search).toBe('/screen');
    expect(window.history.length).toBe(before + 1);
    expect(port.query()).toBe('');
  });
});
