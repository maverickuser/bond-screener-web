// The yield text (LLD 3.1 and 4.2 "Yield: wording", decision 0017). Every figure, date and price is
// the API's, shown as sent: the percent the API already rounded to two decimals, never worked out
// from `value`. Which text shows is chosen by `status`, a figure's `reason` or a `null`; nothing here
// computes, rounds or compares a yield (the module rules of U-WEB-16 ban arithmetic in this file).
import { issuerLabel } from './issuerNames';
import { formatDate, formatRupees, NOT_ON_RECORD } from './format';
import { daysAgoText } from './priceAge';
import type {
  PriceBasis,
  PriceBasisSource,
  YieldCompounding,
  YieldReason,
} from './enums';
import type { BondDetailView, BondView, YieldFigureView } from './viewTypes';

/** TWO_DECIMALS shows a percent with exactly two fraction digits, which the API already rounded to. */
const TWO_DECIMALS = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** MINUS_SIGN is the typographic minus shown before a negative percent. */
const MINUS_SIGN = '\u2212';

/** NOT_APPLICABLE is the headline of a bond without a yield, whatever the reason (decision 0039). */
export const NOT_APPLICABLE = 'Not applicable';

/** ReasonMark is what the headline's info mark shows: its title and text. */
export interface ReasonMark {
  readonly title: string;
  readonly text: string;
}

/**
 * YIELD_REASON_TEXT holds the fixed text of a figure with each reason (LLD 4.2), shown in the detail
 * rows; the headline's text is the API's `noYieldReason`. It is a Record over every YieldReason, so
 * a reason added to the API fails compilation here until it has one.
 */
export const YIELD_REASON_TEXT: Readonly<Record<YieldReason, string>> = {
  NO_PRICE: 'No trade price on record for this day, so no yield.',
  MATURED: 'The bond has matured, so it has no yield.',
  NO_CASH_FLOWS:
    "NSDL lists no upcoming payment schedule for this bond, so a yield can't be worked out.",
  MISSING_FUTURE_AMOUNTS:
    'Not yet published by NSDL: some future payment amounts are missing, and no yield is estimated without them.',
  INCONSISTENT_SCHEDULE:
    "NSDL's payment schedule for this bond is inconsistent (for example a payment listed twice, or no final repayment), so no yield is shown.",
  IRREGULAR_SCHEDULE: 'The payments are not at a regular interval, so there is no street yield.',
  NOT_CONVERGED: 'No yield could be worked out from this price.',
  OUT_OF_RANGE:
    'This price gives a yield outside the range shown, which usually means an unusual trade, so it is not shown.',
  TOO_CLOSE_TO_MATURITY:
    'This bond matures within about 3 months of this price, so even a tiny price difference swings the yearly yield widely; no yield is shown.',
  SCHEDULE_DIFFERS_FROM_TERMS:
    "NSDL's payment schedule does not match this bond's terms, so no yield is shown.",
  CALCULATION_ERROR: 'This yield could not be worked out.',
  NOT_YET_COMPUTED: 'This yield has not been worked out yet.',
  PRICE_BASIS_UNKNOWN:
    'We cannot tell whether this price includes the interest built up since the last payment, so no yield is shown.',
};

/**
 * YIELD_SHORT_REASONS are the few words under "Not applicable" (decision 0041). The API words one
 * code from several causes (its `noYieldReason`, a perpetual bond among them), so each label must be
 * true for every one of them; the full sentence stays in the mark's popover.
 */
export const YIELD_SHORT_REASONS: Readonly<Record<YieldReason, string>> = {
  NO_PRICE: 'No usable trade price',
  MATURED: 'No payments left for a buyer',
  NO_CASH_FLOWS: 'No payment schedule to use',
  MISSING_FUTURE_AMOUNTS: 'Payment details incomplete',
  INCONSISTENT_SCHEDULE: 'Payment schedule can\u2019t be used',
  IRREGULAR_SCHEDULE: 'Irregular payment dates',
  NOT_CONVERGED: 'No yield from this price',
  OUT_OF_RANGE: 'Outside the range we show',
  TOO_CLOSE_TO_MATURITY: 'Too close to maturity',
  SCHEDULE_DIFFERS_FROM_TERMS: 'Schedule differs from terms',
  CALCULATION_ERROR: 'Error on our side',
  NOT_YET_COMPUTED: 'Not worked out yet',
  PRICE_BASIS_UNKNOWN: 'Price may include interest',
};

/** yieldShortReason returns the reason's few words, or null for no reason or an unknown one. */
export function yieldShortReason(reason: YieldReason | null): string | null {
  return reason !== null && Object.hasOwn(YIELD_SHORT_REASONS, reason)
    ? YIELD_SHORT_REASONS[reason]
    : null;
}

/**
 * YIELD_COMPOUNDING_LABELS name the street yield's compounding frequency. They are this module's
 * own words, never the payout-frequency labels: a yield compounds yearly even when it pays at maturity.
 */
export const YIELD_COMPOUNDING_LABELS: Readonly<Record<YieldCompounding, string>> = {
  MONTHLY: 'monthly',
  QUARTERLY: 'quarterly',
  HALF_YEARLY: 'half-yearly',
  YEARLY: 'yearly',
};

/** yieldReasonText returns the reason's text, or null for a value the API should not send. */
export function yieldReasonText(reason: string): string | null {
  return Object.hasOwn(YIELD_REASON_TEXT, reason) ? YIELD_REASON_TEXT[reason as YieldReason] : null;
}

/** headlineMark returns the mark holding the API's sentence, or null when it sent none. */
function headlineMark(noYieldReason: string | null): ReasonMark | null {
  return noYieldReason === null ? null : { title: NOT_APPLICABLE, text: noYieldReason };
}

/** ytmMark returns the row's YTM mark: null with a percent or without a headline reason. */
export function ytmMark(bond: Pick<BondView, 'ytm' | 'noYieldReason'>): ReasonMark | null {
  return bond.ytm.percent === null && bond.ytm.reason !== null
    ? headlineMark(bond.noYieldReason)
    : null;
}

/** reasonMarkName names a mark's button after its bond, so the marks in a list are told apart. */
export function reasonMarkName(title: string, bond: Pick<BondView, 'isin' | 'issuerName'>): string {
  const name =
    bond.issuerName === null ? bond.isin : `${issuerLabel(bond.issuerName)}, ${bond.isin}`;
  return `${title}: ${name}`;
}

/** compoundingLabel returns the compounding's own label, or null when the API sent none. */
export function compoundingLabel(compounding: YieldCompounding | null): string | null {
  return compounding === null ? null : YIELD_COMPOUNDING_LABELS[compounding];
}

/**
 * yieldPercentText returns the figure's `percent` with exactly two fraction digits and "%" ("7.69%",
 * "−0.50%"), or null when the API sent null. The percent is the API's display value: it is not
 * rounded here and `value` is never read.
 */
export function yieldPercentText(figure: Pick<YieldFigureView, 'percent'>): string | null {
  if (figure.percent === null) {
    return null;
  }
  return `${TWO_DECIMALS.format(`${figure.percent}`).replace('-', MINUS_SIGN)}%`;
}

/**
 * figureText returns the figure's percent text; without a percent, "Not applicable" when its reason
 * is the headline's and its own reason's text otherwise; and without either, "Not on record".
 */
export function figureText(
  figure: Pick<YieldFigureView, 'percent' | 'reason'>,
  headline: YieldReason | null = null,
): string {
  const percent = yieldPercentText(figure);
  if (percent !== null) {
    return percent;
  }
  if (figure.reason === null) {
    return NOT_ON_RECORD;
  }
  return figure.reason === headline
    ? NOT_APPLICABLE
    : (yieldReasonText(figure.reason) ?? NOT_ON_RECORD);
}

/**
 * ytmCellText returns the row's YTM as the percent with "%", "Not applicable" for a reason, or "Not
 * on record"; never "0.00%" for a reason.
 */
export function ytmCellText(bond: Pick<BondView, 'ytm'>): string {
  return yieldPercentText(bond.ytm) ?? (bond.ytm.reason === null ? NOT_ON_RECORD : NOT_APPLICABLE);
}

/**
 * headlineReason returns why the bond page has no yield: the record's `reason` (else the XIRR's) when
 * `status` is `UNAVAILABLE`, the XIRR's when an available record sent no percent, and null otherwise.
 */
export function headlineReason(record: BondDetailView['yieldToMaturity']): YieldReason | null {
  if (record.status === 'UNAVAILABLE') {
    return record.reason ?? record.xirr.reason;
  }
  return record.xirr.percent === null ? record.xirr.reason : null;
}

/** DIRTY_PRICE_TEXT is the basis line of a price with accrued interest, before how it was decided. */
const DIRTY_PRICE_TEXT = 'BSE price includes interest earned since the last payment';

/**
 * priceBasisText returns the line saying what BSE's price includes (LLD 4.2 "Price basis", decision
 * 0019), chosen by the two enums alone, or null for a `CLEAN` or missing basis. The API never sends
 * `DIRTY` with `DEFAULT`; it would get the text without how it was decided.
 */
export function priceBasisText(
  basis: PriceBasis | null,
  source: PriceBasisSource | null,
): string | null {
  if (basis === 'ACCRETED') {
    return 'BSE price includes interest built up since issue (cumulative bond)';
  }
  if (basis !== 'DIRTY') {
    return null;
  }
  switch (source) {
    case 'SOURCE':
      return `${DIRTY_PRICE_TEXT} (checked against BSE's reported trades)`;
    case 'INFERRED':
      return `${DIRTY_PRICE_TEXT} (worked out from its price history)`;
    default:
      return DIRTY_PRICE_TEXT;
  }
}

/** YtmKeyFigure is the bond page's first key figure. */
export interface YtmKeyFigure {
  readonly main: string;
  /** sub is the line under the figure ("Price of 27 Nov 2026"), or null when there is none. */
  readonly sub: string | null;
  /** emphasised is the API's `priceStale`: the line then names the price's age in the warning style. */
  readonly emphasised: boolean;
  /** shortReason is the few words under "Not applicable", or null with a figure. */
  readonly shortReason: string | null;
  /** mark is the info mark beside "Not applicable", holding the API's `noYieldReason`. */
  readonly mark: ReasonMark | null;
}

/**
 * ytmKeyFigure returns the YTM key figure. `AVAILABLE` shows `xirr.percent` with "Price of {priceDate}",
 * adding the yield's own `priceAgeDays` ("Price of {priceDate}, 3 days ago") when the details' `priceStale`
 * is true, or "(old)" when the API sent no `priceAgeDays`. With a headline reason it shows "Not
 * applicable" with the mark of the bond's `noYieldReason`, and no number.
 */
export function ytmKeyFigure(
  detail: Pick<BondDetailView, 'yieldToMaturity' | 'priceStale'> & {
    readonly bond: Pick<BondView, 'noYieldReason'>;
  },
): YtmKeyFigure {
  const yieldRecord = detail.yieldToMaturity;
  const reason = headlineReason(yieldRecord);
  const unavailable = yieldRecord.status === 'UNAVAILABLE';
  const mark = reason === null ? null : headlineMark(detail.bond.noYieldReason);
  if (unavailable) {
    const main = reason === null ? NOT_ON_RECORD : NOT_APPLICABLE;
    return { main, sub: null, emphasised: false, shortReason: yieldShortReason(reason), mark };
  }
  const main = figureText(yieldRecord.xirr, reason);
  const stale = detail.priceStale === true;
  let sub: string | null = null;
  if (yieldRecord.priceDate !== null) {
    sub = `Price of ${formatDate(yieldRecord.priceDate)}`;
    if (stale) {
      // The API's own age when it sent one; otherwise "(old)", with no number worked out here
      sub =
        yieldRecord.priceAgeDays === null
          ? `${sub} (old)`
          : `${sub}, ${daysAgoText(yieldRecord.priceAgeDays)}`;
    }
  }
  const shortReason = yieldShortReason(reason);
  return { main, sub, emphasised: stale && sub !== null, shortReason, mark };
}

/** YieldRow is one Bond details row: its label and value. */
export interface YieldRow {
  readonly label: string;
  readonly value: string;
}

/**
 * ownlessRow returns a row that has no reason of its own: its value as sent, or, for a null, "Not
 * applicable" when `status` is `UNAVAILABLE`, and "Not on record" otherwise.
 */
function ownlessRow(
  label: string,
  value: string | null,
  record: Pick<BondDetailView['yieldToMaturity'], 'status'>,
): YieldRow {
  const missing = record.status === 'UNAVAILABLE' ? NOT_APPLICABLE : NOT_ON_RECORD;
  return { label, value: value ?? missing };
}

/**
 * yieldDetailRows returns the Bond details rows of decision 0017, in order: street yield (with its
 * compounding named when the API sent one), yield on the day's average price, settlement date,
 * accrued interest, and price with accrued interest. Amounts are formatted as sent, a negative
 * accrued interest with its minus sign.
 */
export function yieldDetailRows(detail: Pick<BondDetailView, 'yieldToMaturity'>): YieldRow[] {
  const record = detail.yieldToMaturity;
  const compounding = compoundingLabel(record.streetYieldCompounding);
  const headline = headlineReason(record);
  // A figure's row: its percent, or what its own reason shows beside the headline's
  const figureRow = (label: string, figure: YieldFigureView): YieldRow => ({
    label,
    value: figureText(figure, headline),
  });
  return [
    figureRow(
      compounding === null ? 'Street yield' : `Street yield (${compounding} compounding)`,
      record.streetYield,
    ),
    figureRow("Yield on the day's average price", record.vwapYield),
    ownlessRow(
      'Settlement date',
      record.settlementDate === null ? null : formatDate(record.settlementDate),
      record,
    ),
    ownlessRow(
      'Accrued interest',
      record.accruedInterest === null ? null : formatRupees(record.accruedInterest),
      record,
    ),
    ownlessRow(
      'Price with accrued interest',
      record.dirtyPrice === null ? null : formatRupees(record.dirtyPrice),
      record,
    ),
  ];
}
