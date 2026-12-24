// Display labels of the API's enum values (LLD 3.1, 4.2), shared by tags, chips and row detail.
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

/** RATING_GRADE_LABELS name each rating grade as shown after "Rating". */
export const RATING_GRADE_LABELS: Readonly<Record<RatingGrade, string>> = {
  AAA: 'AAA',
  AA: 'AA',
  A: 'A',
  BBB: 'BBB',
  BELOW_BBB: 'below BBB',
  DEFAULT: 'D',
  UNRATED: 'not rated',
};

/** RATING_AGENCY_LABELS name each agency group as shown after "Rated by". */
export const RATING_AGENCY_LABELS: Readonly<Record<RatingAgency, string>> = {
  CRISIL: 'CRISIL',
  ICRA: 'ICRA',
  INDIA_RATINGS: 'India Ratings',
  CARE: 'CARE',
  OTHER: 'other agencies',
};

/**
 * RATING_GRADE_CHIP_LABELS name each rating grade on its own, as the filter rail's chips show it
 * (the reference design's wording); RATING_GRADE_LABELS are fragments read after "Rating".
 */
export const RATING_GRADE_CHIP_LABELS: Readonly<Record<RatingGrade, string>> = {
  ...RATING_GRADE_LABELS,
  BELOW_BBB: 'Below BBB',
  DEFAULT: 'Default (D)',
  UNRATED: 'Unrated',
};

/** RATING_AGENCY_CHIP_LABELS name each agency group on its own chip; "Rated by" fragments differ. */
export const RATING_AGENCY_CHIP_LABELS: Readonly<Record<RatingAgency, string>> = {
  ...RATING_AGENCY_LABELS,
  OTHER: 'Others',
};

/** ISSUER_TYPE_LABELS name each issuer type. */
export const ISSUER_TYPE_LABELS: Readonly<Record<IssuerType, string>> = {
  GOVERNMENT_PSU: 'Government/PSU',
  NON_PSU: 'Non-PSU',
  NOT_KNOWN: 'Issuer type not known',
};

/** BACKING_LABELS name each backing (the security filter). */
export const BACKING_LABELS: Readonly<Record<Backing, string>> = {
  SECURED: 'Secured',
  UNSECURED: 'Unsecured',
  NOT_KNOWN: 'Security not known',
};

/** REPAYMENT_PRIORITY_LABELS name each repayment priority (the seniority filter). */
export const REPAYMENT_PRIORITY_LABELS: Readonly<Record<RepaymentPriority, string>> = {
  SENIOR: 'Senior',
  SUBORDINATED: 'Subordinated',
  NOT_KNOWN: 'Seniority not known',
};

/** INTEREST_FREQUENCY_LABELS name each interest frequency. */
export const INTEREST_FREQUENCY_LABELS: Readonly<Record<InterestFrequency, string>> = {
  MONTHLY: 'Pays monthly',
  QUARTERLY: 'Pays quarterly',
  HALF_YEARLY: 'Pays half-yearly',
  YEARLY: 'Pays yearly',
  AT_MATURITY: 'Pays at maturity',
  OTHER: 'Other payout',
};

/** STRUCTURE_LABELS name each bond structure. */
export const STRUCTURE_LABELS: Readonly<Record<Structure, string>> = {
  REGULAR: 'Regular',
  ZERO_COUPON: 'Zero coupon',
  PART_REPAYMENT: 'Part repayment',
  NOT_KNOWN: 'Structure not known',
};

/** TAX_TREATMENT_LABELS name each tax treatment on its own active tag (decision 0018). */
export const TAX_TREATMENT_LABELS: Readonly<Record<TaxTreatment, string>> = {
  TAX_FREE: 'Tax-free',
  TAXABLE: 'Taxable',
  NOT_KNOWN: 'Tax treatment not known',
};

/** TAX_TREATMENT_CHIP_LABELS name each tax treatment under a "Tax treatment" heading or label. */
export const TAX_TREATMENT_CHIP_LABELS: Readonly<Record<TaxTreatment, string>> = {
  ...TAX_TREATMENT_LABELS,
  NOT_KNOWN: 'Not known',
};

/** SHARES_LISTED_LABELS name whether the issuer's shares are listed, on an active tag. */
export const SHARES_LISTED_LABELS: Readonly<Record<SharesListed, string>> = {
  LISTED: "Issuer's shares listed",
  NOT_LISTED: "Issuer's shares not listed",
  NOT_KNOWN: "Issuer's shares not known",
};

/** SHARES_LISTED_CHIP_LABELS name the same under an "Issuer's shares" heading or label. */
export const SHARES_LISTED_CHIP_LABELS: Readonly<Record<SharesListed, string>> = {
  LISTED: 'Shares listed',
  NOT_LISTED: 'Shares not listed',
  NOT_KNOWN: 'Not known',
};
