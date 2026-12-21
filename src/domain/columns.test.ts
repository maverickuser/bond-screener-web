// U-WEB-13: column definitions and sets (LLD 3.1, AC-12).
import { describe, expect, it } from 'vitest';
import {
  COLUMN_IDS,
  COLUMN_SET_COLUMNS,
  COLUMN_SET_LABELS,
  COLUMN_SETS,
  COLUMNS,
  columnSortKey,
  isColumnId,
  shownColumns,
  toggleColumn,
} from './columns';

/** headers returns the table headers of columns. */
function headers(ids: readonly (typeof COLUMN_IDS)[number][]): readonly string[] {
  return ids.map((id) => COLUMNS[id].header);
}

const ESSENTIAL_HEADERS = [
  'Bond',
  'Rating',
  'Coupon · pays',
  'Matures',
  'Price · face value',
  'YTM',
  'Traded volume',
];

describe('U-WEB-13 column sets', () => {
  it('Essentials is exactly the LLD columns', () => {
    expect(headers(COLUMN_SET_COLUMNS.essentials)).toEqual(ESSENTIAL_HEADERS);
  });

  it('Income is Essentials plus income per 1 lakh face value a year', () => {
    expect(headers(COLUMN_SET_COLUMNS.income)).toEqual([
      ...ESSENTIAL_HEADERS,
      'Income per ₹1 lakh face value / yr',
    ]);
  });

  it('Risk is Essentials plus security, rated on and outlook, and issuer type', () => {
    expect(headers(COLUMN_SET_COLUMNS.risk)).toEqual([
      ...ESSENTIAL_HEADERS,
      'Security',
      'Rated on · outlook',
      'Issuer type',
    ]);
  });

  it('names the three sets in the columns menu', () => {
    expect(COLUMN_SETS.map((set) => COLUMN_SET_LABELS[set])).toEqual([
      'Essentials',
      'Income',
      'Risk',
    ]);
  });

  it('every set includes Bond first', () => {
    for (const set of COLUMN_SETS) {
      expect(COLUMN_SET_COLUMNS[set][0]).toBe('bond');
    }
  });

  it('every column has its own id, a header and a mobile card label', () => {
    for (const id of COLUMN_IDS) {
      expect(COLUMNS[id].id).toBe(id);
      expect(COLUMNS[id].header).not.toBe('');
      expect(COLUMNS[id].cardLabel).not.toBe('');
    }
    expect(Object.keys(COLUMNS).sort()).toEqual([...COLUMN_IDS].sort());
  });
});

describe('shownColumns', () => {
  it('always shows Bond, even for an empty selection', () => {
    expect(shownColumns([])).toEqual(['bond']);
  });

  it('drops unknown ids and duplicates and keeps table order', () => {
    expect(shownColumns(['issuerType', 'unknown', 'rating', 'rating'])).toEqual([
      'bond',
      'rating',
      'issuerType',
    ]);
  });
});

describe('toggleColumn', () => {
  it('adds an unselected column in table order', () => {
    expect(toggleColumn(COLUMN_SET_COLUMNS.essentials, 'income')).toEqual(
      COLUMN_SET_COLUMNS.income,
    );
  });

  it('removes a selected column', () => {
    expect(toggleColumn(COLUMN_SET_COLUMNS.income, 'income')).toEqual(
      COLUMN_SET_COLUMNS.essentials,
    );
  });

  it('never hides Bond', () => {
    expect(toggleColumn(['bond', 'rating'], 'bond')).toEqual(['bond', 'rating']);
  });
});

describe('isColumnId', () => {
  it('accepts every column id and rejects other text', () => {
    expect(COLUMN_IDS.every((id) => isColumnId(id))).toBe(true);
    expect(isColumnId('toMaturity')).toBe(false);
    expect(isColumnId('Bond')).toBe(false);
  });
});

describe('column sort keys (LLD 4.2, AC-10)', () => {
  it('maps Bond to issuer and the other Essentials to their own keys; optional columns do not sort', () => {
    expect(COLUMN_IDS.map((id) => columnSortKey(id))).toEqual([
      'issuer',
      'rating',
      'coupon',
      'maturity',
      'price',
      'ytm',
      'volume',
      null,
      null,
      null,
      null,
    ]);
  });
});
