// Sort defaults and the column-header toggle (LLD 3.1, AC-10), and the volume period labels.
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SORT,
  SORT_KEYS,
  defaultOrder,
  effectiveOrder,
  isReversed,
  isSortKey,
  REVERSED_SORT_LABELS,
  toggleOrder,
  type ScreenerSort,
  type SortKey,
  type SortOrder,
} from './sort';
import {
  DEFAULT_VOLUME_PERIOD,
  VOLUME_PERIODS,
  isVolumePeriod,
  volumePeriodLabel,
  type VolumePeriod,
} from './volumePeriod';

describe('sort', () => {
  it('has the API keys and default rating, best first', () => {
    expect(SORT_KEYS).toEqual(['rating', 'coupon', 'maturity', 'price', 'issuer', 'volume', 'ytm']);
    expect(DEFAULT_SORT).toEqual({ key: 'rating' });
    expect(effectiveOrder(DEFAULT_SORT)).toBe('asc');
  });

  it.each<[SortKey, SortOrder]>([
    ['rating', 'asc'],
    ['coupon', 'desc'],
    ['maturity', 'asc'],
    ['price', 'asc'],
    ['issuer', 'asc'],
    ['volume', 'desc'],
    ['ytm', 'desc'],
  ])('defaults %s to %s', (key, order) => {
    expect(defaultOrder(key)).toBe(order);
    expect(effectiveOrder({ key })).toBe(order);
  });

  it.each<[ScreenerSort, SortKey, ScreenerSort]>([
    [{ key: 'rating' }, 'rating', { key: 'rating', order: 'desc' }],
    [{ key: 'rating', order: 'desc' }, 'rating', { key: 'rating', order: 'asc' }],
    [{ key: 'coupon' }, 'coupon', { key: 'coupon', order: 'asc' }],
    [{ key: 'volume', order: 'asc' }, 'volume', { key: 'volume', order: 'desc' }],
    [{ key: 'ytm' }, 'ytm', { key: 'ytm', order: 'asc' }],
    [{ key: 'ytm', order: 'asc' }, 'ytm', { key: 'ytm', order: 'desc' }],
    [{ key: 'price' }, 'ytm', { key: 'ytm' }],
    [{ key: 'rating', order: 'desc' }, 'coupon', { key: 'coupon' }],
    [{ key: 'coupon', order: 'asc' }, 'price', { key: 'price' }],
  ])('toggles %j on a click of %s to %j', (sort, key, expected) => {
    expect(toggleOrder(sort, key)).toEqual(expected);
  });

  it('recognises only API sort keys', () => {
    expect(isSortKey('volume')).toBe(true);
    expect(isSortKey('ytm')).toBe(true);
    expect(isSortKey('Volume')).toBe(false);
  });
});

describe('volume period', () => {
  it('has the API periods and the 1M default', () => {
    expect(VOLUME_PERIODS).toEqual([
      '1D',
      '1W',
      '1M',
      '2M',
      '3M',
      '4M',
      '5M',
      '6M',
      '7M',
      '8M',
      '9M',
      '10M',
      '11M',
      '12M',
    ]);
    expect(DEFAULT_VOLUME_PERIOD).toBe('1M');
    expect(isVolumePeriod('12M')).toBe(true);
    expect(isVolumePeriod('13M')).toBe(false);
  });

  it.each<[VolumePeriod, string]>([
    ['1D', '1 day'],
    ['1W', '1 week'],
    ['1M', '1 month'],
    ['2M', '2 months'],
    ['10M', '10 months'],
    ['12M', '12 months'],
  ])('labels %s as %s', (period, label) => {
    expect(volumePeriodLabel(period)).toBe(label);
  });
});

describe('reversed sort labels (LLD 4.2, W8 review R3)', () => {
  it('names the reversed order of every key and reports when a sort is reversed', () => {
    expect(SORT_KEYS.map((key) => REVERSED_SORT_LABELS[key])).toEqual([
      'Rating worst first',
      'Coupon low to high',
      'Maturity latest',
      'Price in ₹ high to low',
      'Issuer Z to A',
      'Traded volume low to high',
      'YTM low to high',
    ]);
    expect(isReversed({ key: 'coupon', order: 'asc' })).toBe(true);
    expect(isReversed({ key: 'coupon', order: 'desc' })).toBe(false);
    expect(isReversed({ key: 'rating' })).toBe(false);
    expect(isReversed({ key: 'rating', order: 'desc' })).toBe(true);
  });
});
