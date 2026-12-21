// Column definitions and column sets (LLD 3.1, AC-12). Bond is always shown.
import type { SortKey } from './sort';

/** COLUMN_IDS are every column, in the order the table shows them. */
export const COLUMN_IDS = [
  'bond',
  'rating',
  'coupon',
  'maturity',
  'price',
  'ytm',
  'volume',
  'income',
  'security',
  'ratedOn',
  'issuerType',
] as const;

/** ColumnId is one column. */
export type ColumnId = (typeof COLUMN_IDS)[number];

/** ColumnDefinition is a column's table header and its field label on a mobile card. */
export interface ColumnDefinition {
  readonly id: ColumnId;
  readonly header: string;
  readonly cardLabel: string;
}

/** COLUMNS define every column, keyed by id. */
export const COLUMNS: Readonly<Record<ColumnId, ColumnDefinition>> = {
  bond: { id: 'bond', header: 'Bond', cardLabel: 'Bond' },
  rating: { id: 'rating', header: 'Rating', cardLabel: 'Rating' },
  coupon: { id: 'coupon', header: 'Coupon · pays', cardLabel: 'Coupon · pays' },
  maturity: { id: 'maturity', header: 'Matures', cardLabel: 'Matures' },
  price: { id: 'price', header: 'Price · face value', cardLabel: 'Price · face value' },
  ytm: { id: 'ytm', header: 'YTM', cardLabel: 'YTM' },
  volume: { id: 'volume', header: 'Traded volume', cardLabel: 'Traded volume' },
  income: {
    id: 'income',
    header: 'Income per ₹1 lakh face value / yr',
    cardLabel: 'Income per ₹1 lakh face value / yr',
  },
  security: { id: 'security', header: 'Security', cardLabel: 'Security' },
  ratedOn: { id: 'ratedOn', header: 'Rated on · outlook', cardLabel: 'Rated on · outlook' },
  issuerType: { id: 'issuerType', header: 'Issuer type', cardLabel: 'Issuer type' },
};

/** COLUMN_SETS are the presets of the columns menu. */
export const COLUMN_SETS = ['essentials', 'income', 'risk'] as const;

/** ColumnSet is one column preset. */
export type ColumnSet = (typeof COLUMN_SETS)[number];

/** ESSENTIALS are the columns of the Essentials set, which the other sets extend. */
const ESSENTIALS: readonly ColumnId[] = [
  'bond',
  'rating',
  'coupon',
  'maturity',
  'price',
  'ytm',
  'volume',
];

/** COLUMN_SET_COLUMNS are each set's columns, in table order. */
export const COLUMN_SET_COLUMNS: Readonly<Record<ColumnSet, readonly ColumnId[]>> = {
  essentials: ESSENTIALS,
  income: [...ESSENTIALS, 'income'],
  risk: [...ESSENTIALS, 'security', 'ratedOn', 'issuerType'],
};

/** COLUMN_SET_LABELS are the sets' names in the columns menu. */
export const COLUMN_SET_LABELS: Readonly<Record<ColumnSet, string>> = {
  essentials: 'Essentials',
  income: 'Income',
  risk: 'Risk',
};

/** isColumnId reports whether text names a column (used when reading stored preferences). */
export function isColumnId(text: string): text is ColumnId {
  return (COLUMN_IDS as readonly string[]).includes(text);
}

/**
 * shownColumns returns the columns to show for a selection: known ids only, each once, in table
 * order, and always Bond.
 */
export function shownColumns(selected: readonly string[]): readonly ColumnId[] {
  return COLUMN_IDS.filter((id) => id === 'bond' || selected.includes(id));
}

/** toggleColumn returns the selection after a column's checkbox is clicked; Bond stays shown. */
export function toggleColumn(selected: readonly string[], id: ColumnId): readonly ColumnId[] {
  const shown = shownColumns(selected);
  if (id === 'bond') {
    return shown;
  }
  return shown.includes(id)
    ? shown.filter((column) => column !== id)
    : shownColumns([...shown, id]);
}

/**
 * COLUMN_SORT_KEYS map each sortable column to the API sort key its header toggles (LLD 4.2, AC-10).
 * The Bond cell leads with the issuer name, so Bond sorts by issuer; the optional columns have no
 * API sort key and their headers do not sort.
 */
const COLUMN_SORT_KEYS: Readonly<Partial<Record<ColumnId, SortKey>>> = {
  bond: 'issuer',
  rating: 'rating',
  coupon: 'coupon',
  maturity: 'maturity',
  price: 'price',
  ytm: 'ytm',
  volume: 'volume',
};

/** columnSortKey returns the sort key a column's header toggles, or null when it does not sort. */
export function columnSortKey(id: ColumnId): SortKey | null {
  return COLUMN_SORT_KEYS[id] ?? null;
}
