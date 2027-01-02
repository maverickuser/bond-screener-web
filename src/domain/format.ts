// Display formatting (LLD 3.1, AC-8, AC-13). Values are never used in arithmetic: the client computes
// no price, income or percentage of money. Money shows two decimals (decision 0041); every other
// number shows the fraction digits it carries.
import type { TimeToMaturityView, IsoDate, Percent } from './viewTypes';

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

/** MONEY groups the en-IN way with exactly two fraction digits (decision 0041). */
const MONEY = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** WHOLE_OR_MONEY is MONEY, except that a whole amount shows no decimals. */
const WHOLE_OR_MONEY = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  trailingZeroDisplay: 'stripIfInteger',
});

/** SIGNED is EXACT_NUMBER with a sign on every value but 0. */
const SIGNED = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 100,
  signDisplay: 'exceptZero',
});

/** formatChange returns a change as sent with its sign: "+1.25", "−0.5" with the typographic minus, or "0". */
export function formatChange(change: number): string {
  return SIGNED.format(`${change}`).replace('-', '\u2212');
}

/** POINTS shows percentage points with a sign on every value but 0 and two fraction digits. */
const POINTS = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});

/**
 * formatBpsAsPoints returns a whole number of basis points as percentage points: 2 is "+0.02" and
 * -17 "−0.17". The exponent in the text moves the decimal point, so nothing is computed or rounded.
 */
export function formatBpsAsPoints(bps: number): string {
  return POINTS.format(`${bps}e-2` as `${number}`).replace('-', '\u2212');
}

/** COMPACT shortens a count in Indian units for a label with no room for it in full (decision 0045). */
const COMPACT = new Intl.NumberFormat('en-IN', {
  notation: 'compact',
  compactDisplay: 'long',
  maximumSignificantDigits: 3,
});

/** formatCompact returns a count as "950", "22.3K", "12.6 lakh" or "1.23 crore"; its full value is shown elsewhere. */
export function formatCompact(value: number): string {
  // Intl writes a plain space before "thousand" and a narrow one before "lakh" and "crore"
  return COMPACT.format(value)
    .replace(/\sthousand$/, 'K')
    .replace(/\s/, ' ');
}

/** WHOLE_RUPEES groups the en-IN way without fraction digits. */
const WHOLE_RUPEES = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** LAKH is the price from which an axis label leaves out the paise. */
const LAKH = 100_000;

/**
 * formatPriceTicks returns the labels of a price scale: in whole rupees when every price is ₹1 lakh or
 * more and the labels still differ, otherwise with paise.
 */
export function formatPriceTicks(prices: readonly number[]): string[] {
  const whole = prices.map((price) => `₹${WHOLE_RUPEES.format(price)}`);
  return prices.every((price) => price >= LAKH) && new Set(whole).size === whole.length
    ? whole
    : prices.map(formatRupees);
}

/** formatRupees returns an amount in rupees as "₹1,14,200.50", or "Not on record". */
export function formatRupees(value: number | null): string {
  return value === null ? NOT_ON_RECORD : `₹${MONEY.format(`${value}`)}`;
}

/**
 * formatFaceValue returns a face value, or a price bound the reader chose, as "₹1,00,000" when
 * whole and with two decimals otherwise; "Not on record" for null.
 */
export function formatFaceValue(value: number | null): string {
  return value === null ? NOT_ON_RECORD : `₹${WHOLE_OR_MONEY.format(`${value}`)}`;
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

/** formatDayOfMonth returns a date's day of the month, "8", or "Not on record" as formatDate does. */
export function formatDayOfMonth(date: IsoDate): string {
  const parts = parseIsoDate(date);
  return parts === null ? NOT_ON_RECORD : `${parts[2]}`;
}

/** formatMonth returns a date's month and year, "May 2029", or "Not on record" as formatDate does. */
export function formatMonth(date: IsoDate): string {
  const parts = parseIsoDate(date);
  return parts === null ? NOT_ON_RECORD : `${MONTH_NAMES[parts[1] - 1] ?? ''} ${parts[0]}`;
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

/**
 * formatTimeLeft words the time to redemption the API sent: "Matures today", "N days left", "N
 * months left" or "Y.Y yrs left"; "Matured" when the bond has matured; "Not on record" without it.
 */
export function formatTimeLeft(timeLeft: TimeToMaturityView | null, matured: boolean): string {
  if (matured) {
    return MATURED;
  }
  if (timeLeft === null) {
    return NOT_ON_RECORD;
  }
  const { value, unit } = timeLeft;
  switch (unit) {
    case 'DAYS':
      if (value === 0) {
        return 'Matures today';
      }
      return value === 1 ? '1 day left' : `${value} days left`;
    case 'MONTHS':
      return value === 1 ? '1 month left' : `${value} months left`;
    case 'YEARS':
      return `${value.toFixed(1)} yrs left`;
  }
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
