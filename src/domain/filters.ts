// The filter model (LLD 3.1, data-processing-service LLD 20.7). Range bounds are decimal strings on
// the 0.25 grid, handled as whole quarters, so no floating-point value is ever built or sent.
import type {
  Backing,
  InterestFrequency,
  IssuerType,
  RatingAgency,
  RatingGrade,
  RepaymentPriority,
  SharesListed,
  Structure,
  TaxTreatment,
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
/** MAX_INDUSTRIES is the API's limit on distinct industry values (decision 0018). */
export const MAX_INDUSTRIES = 20;
/** MAX_INDUSTRY_LENGTH is the API's limit on one industry value, in UTF-16 code units. */
export const MAX_INDUSTRY_LENGTH = 256;

/**
 * PriceRange is a [min, max] pair of rupee prices as decimal texts; '' leaves that end open. The API
 * takes up to 10 whole digits and 2 decimals (DPS decision 0013).
 */
export type PriceRange = readonly [string, string];

/** PRICE_TEXT matches a price the API accepts: no sign, no leading zero, at most 2 decimals. */
const PRICE_TEXT = /^(0|[1-9][0-9]{0,9})(\.[0-9]{1,2})?$/;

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
  readonly price: PriceRange;
  readonly creditEnhanced: boolean;
  readonly industries: readonly string[];
  readonly industryNotKnown: boolean;
  readonly taxTreatments: readonly TaxTreatment[];
  readonly sharesListed: readonly SharesListed[];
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
    price: ['', ''],
    creditEnhanced: false,
    industries: [],
    industryNotKnown: false,
    taxTreatments: [],
    sharesListed: [],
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
 * priceText returns a typed price in its canonical text, without trailing zeros in the decimals
 * ("1000.50" is "1000.5", "1000.00" is "1000"), or null when the API would refuse it. The text is
 * only rewritten, never computed on.
 */
export function priceText(text: string): string | null {
  const match = PRICE_TEXT.exec(text.trim());
  if (!match) {
    return null;
  }
  const decimals = (match[2] ?? '').replace(/0+$/, '');
  return `${match[1] ?? ''}${decimals === '.' ? '' : decimals}`;
}

/**
 * canonicalPrice returns the price range's canonical ends when it is active ('' for an open end),
 * or null when both ends are open, an end is not a price, or min is above max: never sent.
 */
export function canonicalPrice(range: PriceRange): PriceRange | null {
  const min = range[0] === '' ? '' : priceText(range[0]);
  const max = range[1] === '' ? '' : priceText(range[1]);
  if (min === null || max === null || (min === '' && max === '')) {
    return null;
  }
  if (min !== '' && max !== '' && Number(min) > Number(max)) {
    return null;
  }
  return [min, max];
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
  const price = canonicalPrice(filters.price);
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
    priceMin: price?.[0],
    priceMax: price?.[1],
    creditEnhanced: filters.creditEnhanced,
    industry: filters.industries,
    industryNotKnown: filters.industryNotKnown,
    taxTreatment: filters.taxTreatments,
    sharesListed: filters.sharesListed,
  };
}
