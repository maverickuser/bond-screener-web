// The filter model (LLD 3.1, data-processing-service LLD 20.7). Range bounds are decimal strings on
// the 0.25 grid, handled as whole quarters, so no floating-point value is ever built or sent.
import type {
  Backing,
  InterestFrequency,
  IssuerType,
  RatingAgency,
  RatingGrade,
  RepaymentPriority,
  Structure,
} from './enums';
import type { QueryParams } from './canonicalQuery';

/** BoundRange is a [min, max] pair of decimal strings on the 0.25 grid, such as ["0", "1.5"]. */
export type BoundRange = readonly [string, string];

/** MAX_SEARCH_LENGTH is the API's limit on the search text, in UTF-16 code units after trimming. */
export const MAX_SEARCH_LENGTH = 64;
/** MAX_ISSUERS is the API's limit on distinct issuer values. */
export const MAX_ISSUERS = 20;
/** MAX_ISSUER_LENGTH is the API's limit on one issuer value, in UTF-16 code units (maxLength 256). */
export const MAX_ISSUER_LENGTH = 256;

/** RangeKind names the two range filters. */
export type RangeKind = 'coupon' | 'maturityYears';

/** RANGE_TOPS are the top values of each range ("no upper bound"), in whole units: 16 % and 10 years. */
const RANGE_TOPS: Readonly<Record<RangeKind, number>> = { coupon: 16, maturityYears: 10 };

/** QUARTER_FRACTIONS are the canonical fraction texts of 0, 1, 2 and 3 quarters. */
const QUARTER_FRACTIONS = ['', '.25', '.5', '.75'] as const;

/** FRACTION_QUARTERS maps every fraction text the API accepts to its quarters. */
const FRACTION_QUARTERS: Readonly<Record<string, number>> = {
  '': 0,
  '.0': 0,
  '.00': 0,
  '.25': 1,
  '.5': 2,
  '.50': 2,
  '.75': 3,
};

/** BOUND_TEXT matches a whole number without leading zeros and an optional fraction of 1 or 2 digits. */
const BOUND_TEXT = /^(0|[1-9][0-9]?)(\.[0-9]{1,2})?$/;

/** ScreenerFilters is every filter of the screener, named as in LLD 3.1. */
export interface ScreenerFilters {
  readonly q: string;
  readonly issuers: readonly string[];
  readonly ratingGrades: readonly RatingGrade[];
  readonly ratingAgencies: readonly RatingAgency[];
  readonly coupon: BoundRange;
  readonly maturityYears: BoundRange;
  readonly includeMatured: boolean;
  readonly issuerTypes: readonly IssuerType[];
  readonly security: readonly Backing[];
  readonly seniority: readonly RepaymentPriority[];
  readonly interestFrequencies: readonly InterestFrequency[];
  readonly structures: readonly Structure[];
  readonly hideDefaults: boolean;
}

/** emptyFilters returns filters that restrict nothing: whole ranges, no selections, matured hidden. */
export function emptyFilters(): ScreenerFilters {
  return {
    q: '',
    issuers: [],
    ratingGrades: [],
    ratingAgencies: [],
    coupon: ['0', String(RANGE_TOPS.coupon)],
    maturityYears: ['0', String(RANGE_TOPS.maturityYears)],
    includeMatured: false,
    issuerTypes: [],
    security: [],
    seniority: [],
    interestFrequencies: [],
    structures: [],
    hideDefaults: false,
  };
}

/**
 * boundQuarters returns a bound's whole number of 0.25 steps, or null when the text is not on the
 * grid from 0 to the range's top (as the API's pattern defines: "1.5", "1.50" and "16.00" are on it).
 */
export function boundQuarters(bound: string, kind: RangeKind): number | null {
  const match = BOUND_TEXT.exec(bound);
  const quarters = match ? FRACTION_QUARTERS[match[2] ?? ''] : undefined;
  if (!match || quarters === undefined) {
    return null;
  }
  const total = Number(match[1]) * 4 + quarters;
  return total <= RANGE_TOPS[kind] * 4 ? total : null;
}

/** quartersText returns the canonical text of a whole number of 0.25 steps: 6 is "1.5". */
function quartersText(quarters: number): string {
  return `${Math.floor(quarters / 4)}${QUARTER_FRACTIONS[quarters % 4] ?? ''}`;
}

/** gridValues returns every canonical bound of a range, lowest first: "0", "0.25", "0.5" … top. */
export function gridValues(kind: RangeKind): readonly string[] {
  return Array.from({ length: RANGE_TOPS[kind] * 4 + 1 }, (_, quarters) => quartersText(quarters));
}

/**
 * canonicalRange returns the range's canonical bounds when it is active, or null when it is the
 * whole range, or invalid (a bound off the grid, or min above max), which is never sent.
 */
export function canonicalRange(range: BoundRange, kind: RangeKind): BoundRange | null {
  const min = boundQuarters(range[0], kind);
  const max = boundQuarters(range[1], kind);
  if (min === null || max === null || min > max || (min === 0 && max === RANGE_TOPS[kind] * 4)) {
    return null;
  }
  return [quartersText(min), quartersText(max)];
}

/** isRangeActive reports whether a range restricts rows: valid and not the whole range. */
export function isRangeActive(range: BoundRange, kind: RangeKind): boolean {
  return canonicalRange(range, kind) !== null;
}

/**
 * normaliseSearch returns the search text as sent: trimmed, with inner whitespace collapsed to one
 * space (the API matches whitespace-separated words). The search tag shows the same text.
 */
export function normaliseSearch(q: string): string {
  return q.trim().replace(/\s+/g, ' ');
}

/**
 * filterParams returns the filters as the API's query parameters, for canonicalQuery. The search
 * text is trimmed with inner whitespace collapsed (the API matches whitespace-separated words), and
 * an inactive range sends neither bound.
 */
export function filterParams(filters: ScreenerFilters): QueryParams {
  const coupon = canonicalRange(filters.coupon, 'coupon');
  const maturity = canonicalRange(filters.maturityYears, 'maturityYears');
  return {
    q: normaliseSearch(filters.q),
    issuer: filters.issuers,
    ratingGrade: filters.ratingGrades,
    ratingAgency: filters.ratingAgencies,
    couponMin: coupon?.[0],
    couponMax: coupon?.[1],
    maturityMinYears: maturity?.[0],
    maturityMaxYears: maturity?.[1],
    includeMatured: filters.includeMatured,
    issuerType: filters.issuerTypes,
    security: filters.security,
    seniority: filters.seniority,
    interestFrequency: filters.interestFrequencies,
    structure: filters.structures,
    hideDefaults: filters.hideDefaults,
  };
}
