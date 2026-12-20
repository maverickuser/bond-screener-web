// U-WEB-02: bonds and facets request paths are relative with canonical query strings (LLD 3.2, AC-3).
import { describe, expect, it } from 'vitest';
import { emptyFilters, type ScreenerFilters } from '../domain/filters';
import { DEFAULT_SORT } from '../domain/sort';
import { DEFAULT_VOLUME_PERIOD } from '../domain/volumePeriod';
import {
  bondDetailUrl,
  volumesUrl,
  BONDS_PATH,
  FACETS_PATH,
  bondsUrl,
  facetsUrl,
  toBondsQuery,
  toFacetsQuery,
  type BondsRequest,
} from './queries';

/** LIST_PARAMETERS are the bonds-only parameters, which facets refuses. */
const LIST_PARAMETERS = ['sort', 'order', 'volumePeriod', 'groupBy', 'group', 'pageToken'];

/** someFilters sets several filters, with values out of canonical order. */
function someFilters(): ScreenerFilters {
  return {
    ...emptyFilters(),
    q: '  tata   capital ',
    ratingGrades: ['AA', 'AAA', 'AA'],
    coupon: ['8.50', '16'],
    maturityYears: ['0', '1.0'],
    hideDefaults: true,
  };
}

/** firstPage is a default bonds request on empty filters. */
const firstPage: BondsRequest = {
  filters: emptyFilters(),
  sort: DEFAULT_SORT,
  volumePeriod: DEFAULT_VOLUME_PERIOD,
  mode: { kind: 'bonds' },
};

describe('bonds requests', () => {
  it('are the bare relative path when every value is the default', () => {
    expect(bondsUrl(firstPage)).toBe('/v1/screener/bonds');
    expect(BONDS_PATH.startsWith('/')).toBe(true);
  });

  it("omit a sort order equal to its key's default", () => {
    expect(
      toBondsQuery(emptyFilters(), { key: 'rating', order: 'asc' }, '1M', { kind: 'bonds' }),
    ).toBe('');
    expect(
      toBondsQuery(emptyFilters(), { key: 'coupon', order: 'desc' }, '1M', { kind: 'bonds' }),
    ).toBe('sort=coupon');
  });

  it('carry the filters, sort, period, grouping and page token in canonical order', () => {
    const url = bondsUrl({
      filters: someFilters(),
      sort: { key: 'price', order: 'desc' },
      volumePeriod: '3M',
      mode: { kind: 'groups' },
      pageToken: 'djEK+/=',
    });
    expect(url).toBe(
      '/v1/screener/bonds?couponMax=16&couponMin=8.5&groupBy=issuer&hideDefaults=true&maturityMaxYears=1' +
        '&maturityMinYears=0&order=desc&pageToken=djEK%2B%2F%3D&q=tata%20capital' +
        '&ratingGrade=AA&ratingGrade=AAA&sort=price&volumePeriod=3M',
    );
  });

  it('send both grid bounds of an active range and neither for a whole range', () => {
    const whole = {
      ...emptyFilters(),
      coupon: ['0', '16'] as const,
      maturityYears: ['0', '10'] as const,
    };
    expect(toBondsQuery(whole, DEFAULT_SORT, '1M', { kind: 'bonds' })).toBe('');
    const capped = { ...emptyFilters(), coupon: ['0', '9.75'] as const };
    expect(toBondsQuery(capped, DEFAULT_SORT, '1M', { kind: 'bonds' })).toBe(
      'couponMax=9.75&couponMin=0',
    );
  });

  it('send the group key of an expanded group, without groupBy', () => {
    const query = toBondsQuery(emptyFilters(), DEFAULT_SORT, '1M', {
      kind: 'group',
      groupKey: 'i.VEFUQQ',
    });
    expect(query).toBe('group=i.VEFUQQ');
  });

  it('give byte-identical strings for the same screen in any value order', () => {
    const reordered = { ...someFilters(), ratingGrades: ['AAA', 'AA'] as const };
    expect(toBondsQuery(reordered, DEFAULT_SORT, '1M', { kind: 'bonds' })).toBe(
      toBondsQuery(someFilters(), DEFAULT_SORT, '1M', { kind: 'bonds' }),
    );
  });
});

describe('facets requests', () => {
  it('are the bare relative path for empty filters', () => {
    expect(facetsUrl({ filters: emptyFilters() })).toBe('/v1/screener/facets');
    expect(FACETS_PATH.startsWith('/')).toBe(true);
  });

  it('carry the filters and issuerSearch and never a list parameter', () => {
    const url = facetsUrl({ filters: someFilters(), issuerSearch: 'tata' });
    expect(url).toBe(
      '/v1/screener/facets?couponMax=16&couponMin=8.5&hideDefaults=true&issuerSearch=tata' +
        '&maturityMaxYears=1&maturityMinYears=0&q=tata%20capital&ratingGrade=AA&ratingGrade=AAA',
    );
  });

  it('use the same filter parameters as the bonds query', () => {
    const facets = new URLSearchParams(toFacetsQuery(someFilters()));
    const bonds = new URLSearchParams(
      toBondsQuery(someFilters(), { key: 'volume' }, '6M', { kind: 'groups' }, 'token'),
    );
    for (const name of LIST_PARAMETERS) {
      expect(facets.has(name)).toBe(false);
    }
    for (const name of LIST_PARAMETERS) {
      bonds.delete(name);
    }
    expect(facets.toString()).toBe(bonds.toString());
  });

  it('omit an empty issuerSearch', () => {
    expect(toFacetsQuery(emptyFilters(), '')).toBe('');
    expect(toFacetsQuery(emptyFilters(), 'hdfc bank')).toBe('issuerSearch=hdfc%20bank');
  });
});

describe('volume series requests (decision 0007)', () => {
  it('are the bond path then /volumes, sending only the choices that are not defaults', () => {
    expect(volumesUrl({ isin: 'INE831R08076', scope: 'BOND', period: '3M', bucket: 'DAY' })).toBe(
      '/v1/screener/bonds/INE831R08076/volumes',
    );
    expect(volumesUrl({ isin: 'A/B', scope: 'ISSUER', period: '1W', bucket: 'WEEK' })).toBe(
      '/v1/screener/bonds/A%2FB/volumes?bucket=WEEK&period=1W&scope=ISSUER',
    );
    // U-WEB-35: chosen days replace the period, and unset entries are left out
    expect(
      volumesUrl({
        isin: 'INE831R08076',
        scope: 'BOND',
        period: '1W',
        bucket: 'DAY',
        from: '2026-10-01',
        to: '',
        minUnits: '5',
        maxUnits: '',
      }),
    ).toBe('/v1/screener/bonds/INE831R08076/volumes?from=2026-10-01&minUnits=5');
  });
});

describe('bond details requests (decision 0006)', () => {
  it('are the bond path with the ISIN as one encoded segment and quantity only when not 1', () => {
    expect(bondDetailUrl({ isin: 'INE831R08076', quantity: 1 })).toBe(
      '/v1/screener/bonds/INE831R08076',
    );
    expect(bondDetailUrl({ isin: 'INE831R08076', quantity: 10_000 })).toBe(
      '/v1/screener/bonds/INE831R08076?quantity=10000',
    );
    expect(bondDetailUrl({ isin: 'A/B?C', quantity: 2 })).toBe(
      '/v1/screener/bonds/A%2FB%3FC?quantity=2',
    );
  });
});
