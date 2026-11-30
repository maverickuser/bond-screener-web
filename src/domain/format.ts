// Display formatting (LLD 3.1, AC-8, AC-13). Values are shown with every fraction digit they carry and
// are never used in arithmetic: the client computes no price, income or percentage of money.
import type { IsoDate, Percent } from './viewTypes';

/** NOT_ON_RECORD is shown for a value the API sends as null. */
export const NOT_ON_RECORD = 'Not on record';

/** MATURED is shown in place of the time left for a matured bond. */
export const MATURED = 'Matured';

/** MONTH_NAMES are fixed English month abbreviations, so no locale data can turn "Sep" into "Sept". */
const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** ISO_DATE matches YYYY-MM-DD. */
const ISO_DATE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;

/**
 * EXACT_NUMBER groups digits the en-IN way (1,14,200.5). It formats the number's shortest decimal
 * text (String(value)) as an exact decimal, up to the 100 fraction digits Intl allows, so nothing is
 * rounded, padded or converted through binary arithmetic.
 */
const EXACT_NUMBER = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 100 });

/** formatNumber returns a number with en-IN grouping and its own fraction digits, or "Not on record". */
export function formatNumber(value: number | null): string {
  return value === null ? NOT_ON_RECORD : EXACT_NUMBER.format(`${value}`);
}

/** formatRupees returns an amount in rupees as "₹1,14,200.5", or "Not on record". */
export function formatRupees(value: number | null): string {
  return value === null ? NOT_ON_RECORD : `₹${formatNumber(value)}`;
}

/** formatPercent returns a rate as "8.94%", or "Not on record". */
export function formatPercent(rate: Percent | null): string {
  return rate === null ? NOT_ON_RECORD : `${formatNumber(rate.value)}%`;
}

/** daysInMonth returns the days of a month 1-12, counting 29 for February in a Gregorian leap year. */
function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** parseIsoDate returns [year, month 1-12, day] of a YYYY-MM-DD text, or null when it is not a real date. */
export function parseIsoDate(date: IsoDate): readonly [number, number, number] | null {
  const match = ISO_DATE.exec(date);
  if (!match) {
    return null;
  }
  const parts = [Number(match[1]), Number(match[2]), Number(match[3])] as const;
  const [year, month, day] = parts;
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month) ? parts : null;
}

/** formatDate returns a date as "8 Jun 2029", or "Not on record" for null or a malformed date. */
export function formatDate(date: IsoDate | null): string {
  const parts = date === null ? null : parseIsoDate(date);
  if (parts === null) {
    return NOT_ON_RECORD;
  }
  const [year, month, day] = parts;
  return `${day} ${MONTH_NAMES[month - 1] ?? ''} ${year}`;
}

/** wholeMonths returns the whole calendar months from `from` to `to` (negative when `to` is earlier). */
function wholeMonths(
  from: readonly [number, number, number],
  to: readonly [number, number, number],
): number {
  const months = (to[0] - from[0]) * 12 + (to[1] - from[1]);
  return to[2] < from[2] ? months - 1 : months;
}

/**
 * formatTimeLeft returns the time from the response's as-of date to redemption: "N months left"
 * under a year, otherwise "Y.Y yrs left" from whole calendar months; "Matured" when the bond has
 * matured or redeems before the as-of date; "Not on record" without a valid redemption date.
 */
export function formatTimeLeft(
  redemptionDate: IsoDate | null,
  matured: boolean,
  asOfDate: IsoDate,
): string {
  if (matured) {
    return MATURED;
  }
  const redemption = redemptionDate === null ? null : parseIsoDate(redemptionDate);
  const asOf = parseIsoDate(asOfDate);
  if (redemption === null || asOf === null) {
    return NOT_ON_RECORD;
  }
  const months = wholeMonths(asOf, redemption);
  if (months < 0) {
    return MATURED;
  }
  if (months < 12) {
    return months === 1 ? '1 month left' : `${months} months left`;
  }
  const tenths = Math.round((months * 10) / 12);
  return `${Math.floor(tenths / 10)}.${tenths % 10} yrs left`;
}

/**
 * formatRatedAOrBetter returns "% rated A or better" from the facets totals, rounded to a whole
 * percent, or null when nothing matches, so the header leaves the percentage out (U-WEB-09). It is
 * a ratio of two counts, not a money value.
 */
export function formatRatedAOrBetter(totals: {
  readonly matching: number;
  readonly ratedAOrBetter: number;
}): string | null {
  if (totals.matching === 0) {
    return null;
  }
  return `${Math.round((totals.ratedAOrBetter * 100) / totals.matching)}%`;
}
