// Active tags and Clear all (LLD 3.1, AC-9): one removable tag per selected value and per active
// range; removing a tag removes only that filter.
import { issuerLabel } from './issuerNames';
import {
  canonicalPrice,
  canonicalRange,
  emptyFilters,
  MAX_INDUSTRIES,
  MAX_ISSUERS,
  normaliseSearch,
  type RangeKind,
  type ScreenerFilters,
} from './filters';
import { formatFaceValue } from './format';
import {
  BACKING_LABELS,
  INTEREST_FREQUENCY_LABELS,
  ISSUER_TYPE_LABELS,
  RATING_AGENCY_LABELS,
  RATING_GRADE_LABELS,
  REPAYMENT_PRIORITY_LABELS,
  SHARES_LISTED_LABELS,
  STRUCTURE_LABELS,
  TAX_TREATMENT_LABELS,
} from './labels';

/** ListField names the filters that hold selected values. */
export type ListField =
  | 'issuers'
  | 'ratingGrades'
  | 'ratingAgencies'
  | 'issuerTypes'
  | 'security'
  | 'seniority'
  | 'interestFrequencies'
  | 'structures'
  | 'industries'
  | 'taxTreatments'
  | 'sharesListed';

/**
 * ActiveTag is one removable tag: a selected value of a list filter, an active range, a set flag, or
 * the search text. `id` is unique among the tags of one filter set and stable across renders.
 */
export type ActiveTag =
  | { readonly id: string; readonly label: string; readonly kind: 'q' }
  | {
      readonly id: string;
      readonly label: string;
      readonly kind: 'range';
      readonly field: RangeKind;
    }
  | { readonly id: string; readonly label: string; readonly kind: 'price' }
  | {
      readonly id: string;
      readonly label: string;
      readonly kind: 'flag';
      readonly field: 'includeMatured' | 'hideDefaults' | 'creditEnhanced' | 'industryNotKnown';
    }
  | {
      readonly id: string;
      readonly label: string;
      readonly kind: 'value';
      readonly field: ListField;
      readonly value: string;
    };

/** LIST_LABELS label each list filter's values; issuers are labelled by their own name. */
const LIST_LABELS: Readonly<Record<ListField, (value: string) => string>> = {
  issuers: issuerLabel,
  ratingGrades: (value) => `Rating ${lookup(RATING_GRADE_LABELS, value)}`,
  ratingAgencies: (value) => `Rated by ${lookup(RATING_AGENCY_LABELS, value)}`,
  issuerTypes: (value) => lookup(ISSUER_TYPE_LABELS, value),
  security: (value) => lookup(BACKING_LABELS, value),
  seniority: (value) => lookup(REPAYMENT_PRIORITY_LABELS, value),
  interestFrequencies: (value) => lookup(INTEREST_FREQUENCY_LABELS, value),
  structures: (value) => lookup(STRUCTURE_LABELS, value),
  industries: (value) => `Industry ${value}`,
  taxTreatments: (value) => lookup(TAX_TREATMENT_LABELS, value),
  sharesListed: (value) => lookup(SHARES_LISTED_LABELS, value),
};

/** LIST_FIELDS are the list filters in the order their tags are shown. */
const LIST_FIELDS: readonly ListField[] = [
  'issuers',
  'ratingGrades',
  'ratingAgencies',
  'issuerTypes',
  'security',
  'seniority',
  'interestFrequencies',
  'structures',
  'industries',
  'taxTreatments',
  'sharesListed',
];

/** CAPS are the most distinct values of the list filters the API limits. */
const CAPS: Partial<Record<ListField, number>> = {
  issuers: MAX_ISSUERS,
  industries: MAX_INDUSTRIES,
};

/** RANGE_UNITS are the [name, unit after a bound, unit after the range] of each range's label. */
const RANGE_UNITS: Readonly<Record<RangeKind, readonly [string, string, string]>> = {
  coupon: ['Coupon', '%', '%'],
  maturityYears: ['Maturity', '', ' yrs'],
};

/** lookup returns the label of an enum value, or the value itself when it has none. */
function lookup(labels: Readonly<Record<string, string>>, value: string): string {
  return labels[value] ?? value;
}

/**
 * rangeLabel returns an active range's label: "Coupon ≥ 9%" when the top is "no upper bound",
 * otherwise "Maturity 0 to 1 yrs" or "Coupon 8% to 10%". Null when the range is inactive.
 */
function rangeLabel(filters: ScreenerFilters, kind: RangeKind): string | null {
  const range = canonicalRange(filters[kind], kind);
  if (range === null) {
    return null;
  }
  const [name, boundUnit, rangeUnit] = RANGE_UNITS[kind];
  const [min, max] = range;
  if (max === emptyFilters()[kind][1]) {
    return `${name} ≥ ${min}${rangeUnit}`;
  }
  return `${name} ${min}${boundUnit} to ${max}${rangeUnit}`;
}

/**
 * priceLabel returns an active price range's label: "Price ₹1,000 to ₹5,000", "Price ≥ ₹1,000" or
 * "Price ≤ ₹5,000". Null when the range is inactive. The bounds are formatted, never computed on.
 */
function priceLabel(filters: ScreenerFilters): string | null {
  const range = canonicalPrice(filters.price);
  if (range === null) {
    return null;
  }
  const [min, max] = range;
  if (max === '') {
    return `Price ≥ ${formatFaceValue(Number(min))}`;
  }
  if (min === '') {
    return `Price ≤ ${formatFaceValue(Number(max))}`;
  }
  return `Price ${formatFaceValue(Number(min))} to ${formatFaceValue(Number(max))}`;
}

/**
 * activeTags returns one tag per selected value and per active range, then the set flags and the
 * search text, with their labels. Values within a list keep their selection order.
 */
export function activeTags(filters: ScreenerFilters): readonly ActiveTag[] {
  const tags: ActiveTag[] = [];
  for (const field of LIST_FIELDS) {
    for (const value of new Set<string>(filters[field])) {
      tags.push({
        id: `${field}:${value}`,
        label: LIST_LABELS[field](value),
        kind: 'value',
        field,
        value,
      });
    }
    // "Not known" follows the named industries, as in the rail
    if (field === 'industries' && filters.industryNotKnown) {
      tags.push({
        id: 'industryNotKnown',
        label: 'Industry not known',
        kind: 'flag',
        field: 'industryNotKnown',
      });
    }
  }
  for (const field of ['coupon', 'maturityYears'] as const) {
    const label = rangeLabel(filters, field);
    if (label !== null) {
      tags.push({ id: field, label, kind: 'range', field });
    }
  }
  const price = priceLabel(filters);
  if (price !== null) {
    tags.push({ id: 'price', label: price, kind: 'price' });
  }
  if (filters.includeMatured) {
    tags.push({
      id: 'includeMatured',
      label: 'Including matured',
      kind: 'flag',
      field: 'includeMatured',
    });
  }
  if (filters.hideDefaults) {
    tags.push({
      id: 'hideDefaults',
      label: 'No default on record',
      kind: 'flag',
      field: 'hideDefaults',
    });
  }
  if (filters.creditEnhanced) {
    tags.push({
      id: 'creditEnhanced',
      label: 'Credit enhanced only',
      kind: 'flag',
      field: 'creditEnhanced',
    });
  }
  const q = normaliseSearch(filters.q);
  if (q !== '') {
    tags.push({ id: 'q', label: `Search: ${q}`, kind: 'q' });
  }
  return tags;
}

/** removeTag returns the filters without the tag's filter; every other filter is unchanged. */
export function removeTag(filters: ScreenerFilters, tag: ActiveTag): ScreenerFilters {
  switch (tag.kind) {
    case 'q':
      return { ...filters, q: '' };
    case 'range':
      return { ...filters, [tag.field]: emptyFilters()[tag.field] };
    case 'price':
      return { ...filters, price: emptyFilters().price };
    case 'flag':
      return { ...filters, [tag.field]: false };
    case 'value':
      return {
        ...filters,
        [tag.field]: (filters[tag.field] as readonly string[]).filter(
          (value) => value !== tag.value,
        ),
      };
  }
}

/**
 * toggleValue returns the filters with a list filter's value removed when it is selected, otherwise
 * added at the end. An issuer past MAX_ISSUERS or an industry past MAX_INDUSTRIES is refused: the
 * filters are returned unchanged.
 */
export function toggleValue(
  filters: ScreenerFilters,
  field: ListField,
  value: string,
): ScreenerFilters {
  const values = filters[field] as readonly string[];
  if (values.includes(value)) {
    return { ...filters, [field]: values.filter((selected) => selected !== value) };
  }
  if (new Set(values).size >= (CAPS[field] ?? Infinity)) {
    return filters;
  }
  return { ...filters, [field]: [...values, value] };
}

/** clearAll returns filters that restrict nothing (the "Clear all" button). */
export function clearAll(): ScreenerFilters {
  return emptyFilters();
}
