// U-WEB-17: canonicalQuery sorts names and repeated values, removes duplicates and defaults, and gives
// byte-identical strings for every input order of the same filters (AC-3, AC-18).
import { describe, expect, it } from 'vitest';
import { canonicalQuery, type QueryParams } from './canonicalQuery';
import { emptyFilters, filterParams, type ScreenerFilters } from './filters';

/** FILTERS sets every filter, with values out of order and repeated. */
const FILTERS: ScreenerFilters = {
  ...emptyFilters(),
  q: '  housing   finance ',
  issuers: ['Zeta Ltd', 'Alpha & Sons', 'Zeta Ltd'],
  ratingGrades: ['BBB', 'AAA', 'AA', 'AAA'],
  ratingAgencies: ['ICRA', 'CRISIL'],
  coupon: ['8.50', '16'],
  maturityYears: ['0', '1'],
  includeMatured: true,
  issuerTypes: ['NON_PSU'],
  security: ['UNSECURED', 'SECURED'],
  seniority: ['SENIOR'],
  interestFrequencies: ['YEARLY', 'MONTHLY'],
  structures: ['ZERO_COUPON', 'REGULAR'],
  hideDefaults: true,
};

/** EXPECTED is FILTERS in canonical form. */
const EXPECTED = [
  'couponMax=16',
  'couponMin=8.5',
  'hideDefaults=true',
  'includeMatured=true',
  'interestFrequency=MONTHLY',
  'interestFrequency=YEARLY',
  'issuer=Alpha%20%26%20Sons',
  'issuer=Zeta%20Ltd',
  'issuerType=NON_PSU',
  'maturityMaxYears=1',
  'maturityMinYears=0',
  'q=housing%20finance',
  'ratingAgency=CRISIL',
  'ratingAgency=ICRA',
  'ratingGrade=AA',
  'ratingGrade=AAA',
  'ratingGrade=BBB',
  'security=SECURED',
  'security=UNSECURED',
  'seniority=SENIOR',
  'sort=coupon',
  'structure=REGULAR',
  'structure=ZERO_COUPON',
].join('&');

/** nextSeed is a fixed linear congruential sequence, so the shuffles are the same on every run. */
function nextSeed(seed: number): number {
  return (seed * 1103515245 + 12345) % 2147483648;
}

/** shuffled returns a copy of items in an order fixed by seed (Fisher-Yates over nextSeed). */
function shuffled<T>(items: readonly T[], seed: number): T[] {
  const copy = [...items];
  let state = seed;
  for (let index = copy.length - 1; index > 0; index -= 1) {
    state = nextSeed(state);
    const other = state % (index + 1);
    [copy[index], copy[other]] = [copy[other] as T, copy[index] as T];
  }
  return copy;
}

/** reordered returns params with names inserted, and repeated values listed, in a seeded order. */
function reordered(params: QueryParams, seed: number): QueryParams {
  return Object.fromEntries(
    shuffled(Object.entries(params), seed).map(([key, value], index) => [
      key,
      Array.isArray(value) ? shuffled(value as readonly string[], seed + index) : value,
    ]),
  );
}

describe('canonicalQuery', () => {
  it('drops only the defaults of the endpoint it is given', () => {
    expect(canonicalQuery({ period: '3M', quantity: '1' })).toBe('period=3M&quantity=1');
    expect(canonicalQuery({ period: '3M', scope: 'ISSUER' }, { period: '3M', scope: 'BOND' })).toBe(
      'scope=ISSUER',
    );
  });

  const params: QueryParams = { ...filterParams(FILTERS), sort: 'coupon', order: 'desc' };

  it('sorts names and values, de-duplicates, encodes, and omits defaults and empty values', () => {
    expect(canonicalQuery(params)).toBe(EXPECTED);
  });

  it('gives byte-identical output for 200 seeded input orders of the same filters', () => {
    const outputs = new Set(
      Array.from({ length: 200 }, (_, seed) => canonicalQuery(reordered(params, seed + 1))),
    );
    expect([...outputs]).toEqual([EXPECTED]);
  });

  it('gives the same output for the reversed order of every name and value', () => {
    const reversed = Object.fromEntries(
      Object.entries(params)
        .reverse()
        .map(([key, value]) => [key, Array.isArray(value) ? [...value].reverse() : value]),
    );
    expect(canonicalQuery(reversed)).toBe(EXPECTED);
  });

  it.each<[string, QueryParams, string]>([
    ['empty filters', filterParams(emptyFilters()), ''],
    ['the default sort and its order', { sort: 'rating', order: 'asc' }, ''],
    ['the default order of a non-default sort', { sort: 'volume', order: 'desc' }, 'sort=volume'],
    ['a non-default order of the default sort', { order: 'desc' }, 'order=desc'],
    ['the default order when sort is unknown', { sort: 'unknown', order: 'asc' }, 'sort=unknown'],
    ['the default volume period', { volumePeriod: '1M' }, ''],
    ['another volume period', { volumePeriod: '12M' }, 'volumePeriod=12M'],
    ['false flags', { includeMatured: false, hideDefaults: false }, ''],
    ['undefined and empty values', { q: '', group: undefined, issuer: ['', ''] }, ''],
    [
      'list parameters as given',
      { pageToken: 'a/b+c=', groupBy: 'issuer' },
      'groupBy=issuer&pageToken=a%2Fb%2Bc%3D',
    ],
    [
      'code-unit order, not locale order',
      { issuer: ['b', 'B', 'a', 'A'] },
      'issuer=A&issuer=B&issuer=a&issuer=b',
    ],
    ['a lone high surrogate as U+FFFD', { q: 'a\uD800b' }, 'q=a%EF%BF%BDb'],
    ['a lone low surrogate as U+FFFD', { q: '\uDC00z' }, 'q=%EF%BF%BDz'],
    [
      'lone surrogates that become one value once',
      { issuer: ['a\uD800', 'a\uD801'] },
      'issuer=a%EF%BF%BD',
    ],
    ['a lone surrogate in a name', { ['x\uD800']: 'v' }, 'x%EF%BF%BD=v'],
    ['a surrogate pair unchanged', { q: '\uD83D\uDE00' }, 'q=%F0%9F%98%80'],
  ])('handles %s', (_, input, expected) => {
    expect(canonicalQuery(input)).toBe(expected);
  });
});
