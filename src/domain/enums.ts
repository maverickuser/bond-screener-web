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
