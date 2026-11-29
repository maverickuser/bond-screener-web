// Sort defaults and the column-header toggle (LLD 3.1, AC-10), and the volume period labels.
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SORT,
  SORT_KEYS,
  defaultOrder,
  effectiveOrder,
  isSortKey,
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
    expect(SORT_KEYS).toEqual(['rating', 'coupon', 'maturity', 'price', 'issuer', 'volume']);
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
  ])('defaults %s to %s', (key, order) => {
    expect(defaultOrder(key)).toBe(order);
    expect(effectiveOrder({ key })).toBe(order);
  });

  it.each<[ScreenerSort, SortKey, ScreenerSort]>([
    [{ key: 'rating' }, 'rating', { key: 'rating', order: 'desc' }],
    [{ key: 'rating', order: 'desc' }, 'rating', { key: 'rating', order: 'asc' }],
    [{ key: 'coupon' }, 'coupon', { key: 'coupon', order: 'asc' }],
    [{ key: 'volume', order: 'asc' }, 'volume', { key: 'volume', order: 'desc' }],
    [{ key: 'rating', order: 'desc' }, 'coupon', { key: 'coupon' }],
    [{ key: 'coupon', order: 'asc' }, 'price', { key: 'price' }],
  ])('toggles %j on a click of %s to %j', (sort, key, expected) => {
    expect(toggleOrder(sort, key)).toEqual(expected);
  });

  it('recognises only API sort keys', () => {
    expect(isSortKey('volume')).toBe(true);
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
