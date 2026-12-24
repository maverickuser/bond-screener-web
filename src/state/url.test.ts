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
import { DEFAULT_SORT, SORT_KEYS, type ScreenerSort } from '../domain/sort';
import {
  MAX_ISSUERS,
  MAX_ISSUER_LENGTH,
  MAX_SEARCH_LENGTH,
  URL_SETTLE_MS,
  browserHistory,
  canonicalSearch,
  createUrlWriter,
  readFilters,
  writeFilters,
  type HistoryPort,
  type Timers,
  readBond,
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
    price: ['', ''],
    creditEnhanced: false,
    industries: ['Power Generation', 'Housing Finance Company'],
    industryNotKnown: true,
    taxTreatments: ['TAX_FREE'],
    sharesListed: ['LISTED', 'NOT_KNOWN'],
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
      'couponMax=12&couponMin=8.5&hideDefaults=true&includeMatured=true' +
        '&industry=Housing%20Finance%20Company&industry=Power%20Generation&industryNotKnown=true' +
        '&interestFrequency=MONTHLY&interestFrequency=YEARLY&issuer=Bajaj%20Finance&issuer=Tata%20Capital&issuerType=NON_PSU' +
        '&maturityMaxYears=1.25&maturityMinYears=0&order=asc&q=power%20finance&ratingAgency=CARE&ratingAgency=CRISIL' +
        '&ratingGrade=AA&ratingGrade=AAA&security=SECURED&seniority=SENIOR' +
        '&sharesListed=LISTED&sharesListed=NOT_KNOWN&sort=coupon&structure=REGULAR' +
        '&taxTreatment=TAX_FREE',
    );
    expect(read.sort).toEqual(sort);
    expect(read.filters).toEqual({
      ...filters,
      issuers: ['Bajaj Finance', 'Tata Capital'],
      ratingAgencies: ['CRISIL', 'CARE'],
      industries: ['Housing Finance Company', 'Power Generation'],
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
        expect(
          read.sort.order ??
            (key === 'coupon' || key === 'volume' || key === 'ytm' ? 'desc' : 'asc'),
        ).toBe(order);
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

  it(`keeps issuer values of 1 to ${MAX_ISSUER_LENGTH} characters and drops longer ones before the cap`, () => {
    const atLimit = 'b'.repeat(MAX_ISSUER_LENGTH);
    const over = 'b'.repeat(MAX_ISSUER_LENGTH + 1);
    const names = Array.from({ length: MAX_ISSUERS }, (_, i) => `I${String(i).padStart(2, '0')}`);
    const search = [over, ...names].map((name) => `issuer=${name}`).join('&');

    expect(MAX_ISSUER_LENGTH).toBe(256);
    expect(readFilters(`issuer=${atLimit}`).filters.issuers).toEqual([atLimit]);
    expect(readFilters(`issuer=${over}`).filters.issuers).toEqual([]);
    expect(readFilters(search).filters.issuers).toEqual(names);
    expect(writeFilters({ ...emptyFilters(), issuers: [over] }, { key: 'rating' })).toBe('');
  });

  it('drops the order with a present but invalid or repeated sort, and keeps a lone order', () => {
    expect(readFilters('sort=duration&order=desc').sort).toEqual({ key: 'rating' });
    expect(readFilters('sort=price&sort=coupon&order=desc').sort).toEqual({ key: 'rating' });
    expect(readFilters('sort=&order=desc').sort).toEqual({ key: 'rating' });
    expect(readFilters('order=desc').sort).toEqual({ key: 'rating', order: 'desc' });
    expect(readFilters('sort=price&order=desc').sort).toEqual({ key: 'price', order: 'desc' });
  });

  it('U-WEB-39: a link with sort=ytm round-trips, and the default sort stays rating', () => {
    expect(readFilters('sort=ytm').sort).toEqual({ key: 'ytm' });
    expect(readFilters('sort=ytm&order=asc').sort).toEqual({ key: 'ytm', order: 'asc' });
    expect(readFilters('sort=ytm&order=desc').sort).toEqual({ key: 'ytm' });
    expect(writeFilters(emptyFilters(), { key: 'ytm' })).toBe('sort=ytm');
    expect(writeFilters(emptyFilters(), { key: 'ytm', order: 'asc' })).toBe('order=asc&sort=ytm');
    expect(writeFilters(emptyFilters(), DEFAULT_SORT)).toBe('');
    expect(readFilters('').sort).toEqual(DEFAULT_SORT);
  });

  it('reads malformed percent-encoding without throwing and writes well-formed output', () => {
    const read = readFilters('q=%&issuer=%E0%A4&couponMin=%ZZ');
    const query = writeFilters(read.filters, read.sort);

    expect(read.filters.q).toBe('%');
    expect(read.filters.issuers).toEqual(['\uFFFD']);
    expect(read.filters.coupon).toEqual(['0', '16']);
    expect(query).toBe('issuer=%EF%BF%BD&q=%25');
    expect(() => decodeURIComponent(query)).not.toThrow();
    expect(canonicalSearch(query)).toBe(query);
  });
});

describe('U-WEB-24 price and credit enhancement in the URL', () => {
  it('round-trips the price ends and the CE flag in canonical form', () => {
    const filters: ScreenerFilters = {
      ...emptyFilters(),
      price: ['1000.50', ''],
      creditEnhanced: true,
    };

    expect(writeFilters(filters, DEFAULT_SORT)).toBe('creditEnhanced=true&priceMin=1000.5');
    expect(readFilters('creditEnhanced=true&priceMin=1000.5').filters).toEqual({
      ...filters,
      price: ['1000.5', ''],
    });
  });

  it('drops crossed, invalid and repeated prices and a CE flag that is not true', () => {
    for (const query of ['priceMin=500&priceMax=100', 'priceMin=01', 'priceMax=1&priceMax=2']) {
      expect(readFilters(query).filters.price).toEqual(['', '']);
    }
    expect(readFilters('creditEnhanced=yes').filters.creditEnhanced).toBe(false);
    expect(writeFilters({ ...emptyFilters(), creditEnhanced: false }, DEFAULT_SORT)).toBe('');
  });
});

describe('readBond (decision 0006)', () => {
  it('reads one 12-letter-or-digit ISIN, upper-cased, and nothing else', () => {
    expect(readBond('bond=ine831r08076')).toEqual({ isin: 'INE831R08076', list: null });
    expect(readBond('?bond=INE831R08076&ratingGrade=AA')?.isin).toBe('INE831R08076');
    for (const search of [
      '',
      'bond=',
      'bond=INE831R0807',
      'bond=INE831R080767',
      'bond=INE-31R08076',
    ]) {
      expect(readBond(search), search).toBeNull();
    }
    expect(readBond('bond=INE831R08076&bond=INE831R08076')).toBeNull();
  });
});

describe('U-WEB-43: the list context of a bond page URL (decision 0018)', () => {
  it('has none without exactly one from=list', () => {
    for (const rest of ['ratingGrade=AA', 'from=other', 'from=list&from=list', 'from=']) {
      expect(readBond(`bond=INE831R08076&${rest}`)?.list, rest).toBeNull();
    }
  });

  it('gives the filters and sort readFilters gives, with their canonical query', () => {
    const search = 'bond=INE831R08076&from=list&sort=ytm&ratingGrade=AA&utm_source=x&quantity=4';
    expect(readBond(search)?.list).toEqual({
      ...readFilters(search),
      query: 'ratingGrade=AA&sort=ytm',
    });
    expect(readBond('bond=INE831R08076&from=list')?.list?.query).toBe('');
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

  it('replaces a non-canonical landing query on the first write, adding no entry', () => {
    const history = new FakeHistory();
    history.current = 'utm_source=x&ratingGrade=AAA&ratingGrade=AA&sort=rating';
    const writer = createUrlWriter(history, new FakeTimers());

    writer.write({ ...emptyFilters(), ratingGrades: ['AAA', 'AA'] }, sort);

    expect(history.calls).toEqual(['replace ratingGrade=AA&ratingGrade=AAA']);
  });

  it('replaces a non-canonical landing query, then pushes a different first change', () => {
    const history = new FakeHistory();
    history.current = 'q=tata&order=asc';
    const writer = createUrlWriter(history, new FakeTimers());

    writer.write(withQ('bajaj'), sort);

    expect(history.calls).toEqual(['replace q=tata', 'push q=bajaj']);
  });

  it('writes nothing when the current query is non-canonical but equivalent, as after Back', () => {
    const history = new FakeHistory();
    const writer = createUrlWriter(history, new FakeTimers());
    writer.write(withQ("d'souza"), sort);
    writer.settle();
    history.current = 'sort=rating&q=d%27souza&utm_medium=x&q2=';
    history.calls.length = 0;

    writer.write(withQ("d'souza"), sort);

    expect(history.calls).toEqual([]);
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

  it('keeps the hash when it writes', () => {
    window.history.replaceState(null, '', '/screen?q=old#rows');
    const port = browserHistory();

    port.push('q=new');
    expect(window.location.search + window.location.hash).toBe('?q=new#rows');
    port.replace('');
    expect(window.location.pathname + window.location.search + window.location.hash).toBe(
      '/screen#rows',
    );
  });

  it('writes nothing again after the browser encodes an apostrophe', () => {
    window.history.replaceState(null, '', '/');
    const port = browserHistory();
    const writer = createUrlWriter(port, new FakeTimers());
    const filters: ScreenerFilters = { ...emptyFilters(), q: "d'souza" };
    const before = window.history.length;

    writer.write(filters, { key: 'rating' });
    writer.settle();
    const after = window.history.length;
    writer.write(filters, { key: 'rating' });

    expect(after).toBe(before + 1);
    expect(window.history.length).toBe(after);
    expect(readFilters(window.location.search).filters.q).toBe("d'souza");
  });
});

describe('U-WEB-40, U-WEB-46 industry, tax treatment and listed shares in the URL', () => {
  it('writes the four parameters in canonical order and reads them back', () => {
    const query = writeFilters(
      {
        ...emptyFilters(),
        industries: ['Power Generation', 'Housing Finance Company'],
        industryNotKnown: true,
        taxTreatments: ['TAXABLE', 'TAX_FREE'],
        sharesListed: ['LISTED'],
      },
      DEFAULT_SORT,
    );

    expect(query).toBe(
      'industry=Housing%20Finance%20Company&industry=Power%20Generation&industryNotKnown=true' +
        '&sharesListed=LISTED&taxTreatment=TAXABLE&taxTreatment=TAX_FREE',
    );
    expect(readFilters(query).filters.taxTreatments).toEqual(['TAX_FREE', 'TAXABLE']);
  });

  it('drops an industry over 256 code units or empty, and keeps the first 20 distinct', () => {
    const names = Array.from({ length: 22 }, (_, i) => `industry=I${i}`);
    const query = ['industry=', `industry=${'x'.repeat(257)}`, 'industry=I0', ...names].join('&');

    const { industries } = readFilters(query).filters;

    expect(industries).toEqual(Array.from({ length: 20 }, (_, i) => `I${i}`));
    expect(readFilters(`industry=${'x'.repeat(256)}`).filters.industries).toHaveLength(1);
  });

  it('drops unknown values and leaves a false flag out', () => {
    const { filters } = readFilters(
      'taxTreatment=EXEMPT&sharesListed=yes&sharesListed=NOT_LISTED&industryNotKnown=false',
    );

    expect(filters.taxTreatments).toEqual([]);
    expect(filters.sharesListed).toEqual(['NOT_LISTED']);
    expect(writeFilters(filters, DEFAULT_SORT)).toBe('sharesListed=NOT_LISTED');
  });
});
