// The screener API's enums (data-processing-service LLD 20.7, read OpenAPI 1.1.0), member for member
// and in the API's order. Facet groups list their values in this order too.

/** RATING_GRADES are the values of the ratingGrade filter and of a rating's grade. */
export const RATING_GRADES = ['AAA', 'AA', 'A', 'BBB', 'BELOW_BBB', 'DEFAULT', 'UNRATED'] as const;
/** RatingGrade is one rating grade. */
export type RatingGrade = (typeof RATING_GRADES)[number];

/** RATING_AGENCIES are the agency groups of the ratingAgency filter and of a rating. */
export const RATING_AGENCIES = ['CRISIL', 'ICRA', 'INDIA_RATINGS', 'CARE', 'OTHER'] as const;
/** RatingAgency is one agency group. */
export type RatingAgency = (typeof RATING_AGENCIES)[number];

/** ISSUER_TYPES are the values of the issuerType filter. */
export const ISSUER_TYPES = ['GOVERNMENT_PSU', 'NON_PSU', 'NOT_KNOWN'] as const;
/** IssuerType is one issuer type. */
export type IssuerType = (typeof ISSUER_TYPES)[number];

/** BACKINGS are the values of the security filter and of a bond's backing. */
export const BACKINGS = ['SECURED', 'UNSECURED', 'NOT_KNOWN'] as const;
/** Backing is one backing. */
export type Backing = (typeof BACKINGS)[number];

/** REPAYMENT_PRIORITIES are the values of the seniority filter and of a bond's repayment priority. */
export const REPAYMENT_PRIORITIES = ['SENIOR', 'SUBORDINATED', 'NOT_KNOWN'] as const;
/** RepaymentPriority is one repayment priority. */
export type RepaymentPriority = (typeof REPAYMENT_PRIORITIES)[number];

/** INTEREST_FREQUENCIES are the values of the interestFrequency filter. */
export const INTEREST_FREQUENCIES = [
  'MONTHLY',
  'QUARTERLY',
  'HALF_YEARLY',
  'YEARLY',
  'AT_MATURITY',
  'OTHER',
] as const;
/** InterestFrequency is one interest frequency. */
export type InterestFrequency = (typeof INTEREST_FREQUENCIES)[number];

/** STRUCTURES are the values of the structure filter. */
export const STRUCTURES = ['REGULAR', 'ZERO_COUPON', 'PART_REPAYMENT', 'NOT_KNOWN'] as const;
/** Structure is one bond structure. */
export type Structure = (typeof STRUCTURES)[number];

/** NOTCHES are the notched ratings, best first. */
export const NOTCHES = [
  'AAA',
  'AA+',
  'AA',
  'AA-',
  'A+',
  'A',
  'A-',
  'BBB+',
  'BBB',
  'BBB-',
  'BB+',
  'BB',
  'BB-',
  'B+',
  'B',
  'B-',
  'C',
  'D',
] as const;
/** Notch is one notched rating. */
export type Notch = (typeof NOTCHES)[number];

/** YIELD_REASONS are the reasons a yield figure has no value (ScreenerYieldReason, since 1.8.0). */
export const YIELD_REASONS = [
  'NO_PRICE',
  'MATURED',
  'NO_CASH_FLOWS',
  'MISSING_FUTURE_AMOUNTS',
  'INCONSISTENT_SCHEDULE',
  'IRREGULAR_SCHEDULE',
  'NOT_CONVERGED',
  'OUT_OF_RANGE',
  'TOO_CLOSE_TO_MATURITY',
  'SCHEDULE_DIFFERS_FROM_TERMS',
  'CALCULATION_ERROR',
  'NOT_YET_COMPUTED',
] as const;
/** YieldReason is one reason a yield figure has no value. */
export type YieldReason = (typeof YIELD_REASONS)[number];
/**
 * PENDING_YIELD_REASONS are reasons the site words before the read OpenAPI copy lists them, so it can
 * ship before the service (decision 0042). A resync that adds one moves it to YIELD_REASONS.
 */
export const PENDING_YIELD_REASONS = ['PRICE_BASIS_UNKNOWN'] as const;
/** WordedYieldReason is a reason the site has its own words for. */
export type WordedYieldReason = YieldReason | (typeof PENDING_YIELD_REASONS)[number];

/** YIELD_COMPOUNDINGS are the street yield's compounding frequencies (ScreenerYieldCompounding). */
export const YIELD_COMPOUNDINGS = ['MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'YEARLY'] as const;
/** YieldCompounding is one street yield compounding frequency; not the payout frequency. */
export type YieldCompounding = (typeof YIELD_COMPOUNDINGS)[number];

/** PRICE_BASES are how BSE quotes a bond's close price (ScreenerPriceBasis, decision 0019). */
export const PRICE_BASES = ['CLEAN', 'DIRTY', 'ACCRETED'] as const;
/** PriceBasis is one price basis of a yield record. */
export type PriceBasis = (typeof PRICE_BASES)[number];
/** PRICE_BASIS_SOURCES are how a price basis was decided (ScreenerPriceBasisSource). */
export const PRICE_BASIS_SOURCES = ['SOURCE', 'INFERRED', 'DEFAULT'] as const;
/** PriceBasisSource is one way a price basis was decided. */
export type PriceBasisSource = (typeof PRICE_BASIS_SOURCES)[number];

/** TAX_TREATMENTS is a bond's tax treatment (ScreenerTaxTreatment, decision 0018). */
export const TAX_TREATMENTS = ['TAX_FREE', 'TAXABLE', 'NOT_KNOWN'] as const;
export type TaxTreatment = (typeof TAX_TREATMENTS)[number];

/** SHARES_LISTED is whether the issuer's shares are listed (ScreenerSharesListed). */
export const SHARES_LISTED = ['LISTED', 'NOT_LISTED', 'NOT_KNOWN'] as const;
export type SharesListed = (typeof SHARES_LISTED)[number];
