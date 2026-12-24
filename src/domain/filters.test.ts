// Filter model (LLD 3.1): range bounds on the 0.25 grid, whole ranges inactive, API parameter names.
import { describe, expect, it } from 'vitest';
import {
  RATING_AGENCIES,
  RATING_GRADES,
  INTEREST_FREQUENCIES,
  ISSUER_TYPES,
  STRUCTURES,
  BACKINGS,
  REPAYMENT_PRIORITIES,
  NOTCHES,
} from './enums';
import {
  canonicalPrice,
  priceText,
  boundQuarters,
  canonicalRange,
  emptyFilters,
  filterParams,
  gridValues,
  isRangeActive,
  normaliseSearch,
  type BoundRange,
  type RangeKind,
} from './filters';

describe('enums', () => {
  it('are exactly the API enums, in the API order', () => {
    expect(RATING_GRADES).toEqual(['AAA', 'AA', 'A', 'BBB', 'BELOW_BBB', 'DEFAULT', 'UNRATED']);
    expect(RATING_AGENCIES).toEqual(['CRISIL', 'ICRA', 'INDIA_RATINGS', 'CARE', 'OTHER']);
    expect(ISSUER_TYPES).toEqual(['GOVERNMENT_PSU', 'NON_PSU', 'NOT_KNOWN']);
    expect(BACKINGS).toEqual(['SECURED', 'UNSECURED', 'NOT_KNOWN']);
    expect(REPAYMENT_PRIORITIES).toEqual(['SENIOR', 'SUBORDINATED', 'NOT_KNOWN']);
    expect(INTEREST_FREQUENCIES).toEqual([
      'MONTHLY',
      'QUARTERLY',
      'HALF_YEARLY',
      'YEARLY',
      'AT_MATURITY',
      'OTHER',
    ]);
    expect(STRUCTURES).toEqual(['REGULAR', 'ZERO_COUPON', 'PART_REPAYMENT', 'NOT_KNOWN']);
    expect(NOTCHES).toHaveLength(18);
    expect(NOTCHES[0]).toBe('AAA');
    expect(NOTCHES[17]).toBe('D');
  });
});

describe('emptyFilters', () => {
  it('restricts nothing and sends no parameter that is not a default', () => {
    const filters = emptyFilters();

    expect(filters.coupon).toEqual(['0', '16']);
    expect(filters.maturityYears).toEqual(['0', '10']);
    expect(isRangeActive(filters.coupon, 'coupon')).toBe(false);
    expect(isRangeActive(filters.maturityYears, 'maturityYears')).toBe(false);
    expect(filterParams(filters)).toMatchObject({
      couponMin: undefined,
      maturityMaxYears: undefined,
    });
  });

  it('returns a fresh object each time', () => {
    expect(emptyFilters()).not.toBe(emptyFilters());
    expect(emptyFilters()).toEqual(emptyFilters());
  });
});

describe('boundQuarters', () => {
  it.each<[string, RangeKind, number | null]>([
    ['0', 'coupon', 0],
    ['0.25', 'coupon', 1],
    ['1.5', 'coupon', 6],
    ['1.50', 'coupon', 6],
    ['8.75', 'coupon', 35],
    ['16', 'coupon', 64],
    ['16.00', 'coupon', 64],
    ['16.25', 'coupon', null],
    ['10', 'maturityYears', 40],
    ['10.25', 'maturityYears', null],
    ['1.1', 'coupon', null],
    ['1.333', 'coupon', null],
    ['01', 'coupon', null],
    ['-1', 'coupon', null],
    ['1e1', 'coupon', null],
    ['', 'coupon', null],
    ['100', 'coupon', null],
  ])('reads %s of %s as %s quarters', (text, kind, quarters) => {
    expect(boundQuarters(text, kind)).toBe(quarters);
  });
});

describe('gridValues', () => {
  it('lists every canonical bound from 0 to the top', () => {
    const coupon = gridValues('coupon');

    expect(coupon).toHaveLength(65);
    expect(coupon.slice(0, 5)).toEqual(['0', '0.25', '0.5', '0.75', '1']);
    expect(coupon.at(-1)).toBe('16');
    expect(gridValues('maturityYears')).toHaveLength(41);
  });
});

describe('canonicalRange and isRangeActive', () => {
  it.each<[BoundRange, RangeKind, BoundRange | null]>([
    [['0', '16'], 'coupon', null],
    [['0.00', '16.00'], 'coupon', null],
    [['0', '10'], 'maturityYears', null],
    [['9.00', '16'], 'coupon', ['9', '16']],
    [['0', '15.75'], 'coupon', ['0', '15.75']],
    [['0', '1'], 'maturityYears', ['0', '1']],
    [['2.50', '2.5'], 'maturityYears', ['2.5', '2.5']],
    [['5', '4'], 'coupon', null],
    [['1.1', '2'], 'coupon', null],
    [['0', '11'], 'maturityYears', null],
  ])('maps %j of %s to %j', (range, kind, expected) => {
    expect(canonicalRange(range, kind)).toEqual(expected);
    expect(isRangeActive(range, kind)).toBe(expected !== null);
  });
});

describe('filterParams', () => {
  it('names each filter as the API does and collapses search whitespace', () => {
    const params = filterParams({
      ...emptyFilters(),
      q: ' a \t b ',
      coupon: ['9.50', '16'],
      maturityYears: ['0', '1'],
      interestFrequencies: ['MONTHLY'],
    });

    expect(params).toEqual({
      q: 'a b',
      issuer: [],
      ratingGrade: [],
      ratingAgency: [],
      couponMin: '9.5',
      couponMax: '16',
      maturityMinYears: '0',
      maturityMaxYears: '1',
      includeMatured: false,
      issuerType: [],
      security: [],
      seniority: [],
      interestFrequency: ['MONTHLY'],
      structure: [],
      hideDefaults: false,
      priceMin: undefined,
      priceMax: undefined,
      creditEnhanced: false,
      industry: [],
      industryNotKnown: false,
      taxTreatment: [],
      sharesListed: [],
    });
  });

  it('U-WEB-24: sends the price ends as canonical text, an open end empty, and the CE flag', () => {
    const params = filterParams({
      ...emptyFilters(),
      price: ['1000.50', ''],
      creditEnhanced: true,
    });

    expect([params['priceMin'], params['priceMax'], params['creditEnhanced']]).toEqual([
      '1000.5',
      '',
      true,
    ]);
  });
});

describe('U-WEB-24 price range', () => {
  it('rewrites a price without trailing decimal zeros and refuses what the API would', () => {
    expect(priceText('1000')).toBe('1000');
    expect(priceText(' 1000.00 ')).toBe('1000');
    expect(priceText('99.90')).toBe('99.9');
    expect(priceText('0')).toBe('0');
    for (const refused of ['', '-1', '01', '1.234', '1e3', '12345678901', '1,000', 'abc']) {
      expect(priceText(refused)).toBeNull();
    }
  });

  it('is active with either end set, and never sent open, invalid or crossed', () => {
    expect(canonicalPrice(['', ''])).toBeNull();
    expect(canonicalPrice(['100', ''])).toEqual(['100', '']);
    expect(canonicalPrice(['', '5000.0'])).toEqual(['', '5000']);
    expect(canonicalPrice(['100', '100'])).toEqual(['100', '100']);
    expect(canonicalPrice(['5000', '100'])).toBeNull();
    expect(canonicalPrice(['x', '100'])).toBeNull();
  });
});

describe('normaliseSearch', () => {
  it('trims and collapses inner whitespace, as filterParams sends it', () => {
    expect(normaliseSearch('  hdfc \t\n bank  ')).toBe('hdfc bank');
    expect(normaliseSearch('   ')).toBe('');
    expect(filterParams({ ...emptyFilters(), q: ' a   b ' }).q).toBe(normaliseSearch(' a   b '));
  });
});

describe('U-WEB-40, U-WEB-46 bond-page filters as parameters', () => {
  it('maps industries, the Not known flag, tax treatments and listed shares to the API names', () => {
    const params = filterParams({
      ...emptyFilters(),
      industries: ['Power Generation'],
      industryNotKnown: true,
      taxTreatments: ['TAX_FREE'],
      sharesListed: ['NOT_KNOWN'],
    });

    expect(params).toMatchObject({
      industry: ['Power Generation'],
      industryNotKnown: true,
      taxTreatment: ['TAX_FREE'],
      sharesListed: ['NOT_KNOWN'],
    });
  });
});
