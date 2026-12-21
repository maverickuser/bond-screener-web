// The list sort (LLD 3.1, data-processing-service LLD 20.7) and the column-header toggle (AC-10).

/** SORT_KEYS are the API's sort values. */
export const SORT_KEYS = [
  'rating',
  'coupon',
  'maturity',
  'price',
  'issuer',
  'volume',
  'ytm',
] as const;

/** SortKey is one sort value. */
export type SortKey = (typeof SORT_KEYS)[number];

/** SortOrder is the API's order parameter. */
export type SortOrder = 'asc' | 'desc';

/** ScreenerSort is a sort key with an optional order; an absent order is the key's default. */
export interface ScreenerSort {
  readonly key: SortKey;
  readonly order?: SortOrder;
}

/** DEFAULT_SORT is the API's default sort: rating, best first. */
export const DEFAULT_SORT: ScreenerSort = { key: 'rating' };

/** DEFAULT_ORDERS are the API's default orders per sort key. */
const DEFAULT_ORDERS: Readonly<Record<SortKey, SortOrder>> = {
  rating: 'asc',
  coupon: 'desc',
  maturity: 'asc',
  price: 'asc',
  issuer: 'asc',
  volume: 'desc',
  ytm: 'desc',
};

/** isSortKey reports whether text is one of the API's sort keys. */
export function isSortKey(text: string): text is SortKey {
  return (SORT_KEYS as readonly string[]).includes(text);
}

/** defaultOrder returns the API's default order for a sort key. */
export function defaultOrder(key: SortKey): SortOrder {
  return DEFAULT_ORDERS[key];
}

/** effectiveOrder returns the order a sort applies: its own, or its key's default. */
export function effectiveOrder(sort: ScreenerSort): SortOrder {
  return sort.order ?? defaultOrder(sort.key);
}

/**
 * toggleOrder returns the sort after a click on the column header for `key`: the same key reverses
 * the current order; a new key takes its default order (left absent).
 */
export function toggleOrder(sort: ScreenerSort, key: SortKey): ScreenerSort {
  if (sort.key !== key) {
    return { key };
  }
  return { key, order: effectiveOrder(sort) === 'asc' ? 'desc' : 'asc' };
}

/**
 * SORT_LABELS name the toolbar's sort options (LLD 4.2, AC-10); each describes its key's default
 * order, which the toolbar applies.
 */
export const SORT_LABELS: Readonly<Record<SortKey, string>> = {
  rating: 'Rating best first',
  coupon: 'Coupon high to low',
  maturity: 'Maturity soonest',
  price: 'Price in ₹ low to high',
  issuer: 'Issuer A to Z',
  volume: 'Traded volume high to low',
  ytm: 'YTM high to low',
};

/**
 * REVERSED_SORT_LABELS name each key's reversed order, set from a column header. The toolbar shows
 * one as an extra selected option while that order applies, so the select never claims the default.
 */
export const REVERSED_SORT_LABELS: Readonly<Record<SortKey, string>> = {
  rating: 'Rating worst first',
  coupon: 'Coupon low to high',
  maturity: 'Maturity latest',
  price: 'Price in ₹ high to low',
  issuer: 'Issuer Z to A',
  volume: 'Traded volume low to high',
  ytm: 'YTM low to high',
};

/** isReversed reports whether a sort applies the opposite of its key's default order. */
export function isReversed(sort: ScreenerSort): boolean {
  return effectiveOrder(sort) !== defaultOrder(sort.key);
}
