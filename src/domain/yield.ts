// The yield text (LLD 3.1 and 4.2 "Yield: wording", decision 0017). Every figure, date and price is
// the API's, shown as sent: the percent the API already rounded to two decimals, never worked out
// from `value`. Which text shows is chosen by `status`, a figure's `reason` or a `null`; nothing here
// computes, rounds or compares a yield (the module rules of U-WEB-16 ban arithmetic in this file).
import { formatDate, formatRupees, NOT_ON_RECORD } from './format';
import { daysAgoText } from './priceAge';
import type { YieldCompounding, YieldReason } from './enums';
import type { BondDetailView, BondView, YieldFigureView } from './viewTypes';

/** TWO_DECIMALS shows a percent with exactly two fraction digits, which the API already rounded to. */
const TWO_DECIMALS = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** MINUS_SIGN is the typographic minus shown before a negative percent. */
const MINUS_SIGN = '\u2212';

/** YieldText is a reason's short text (cell, key figure) and long text (popover, details). */
interface YieldText {
  readonly short: string;
  readonly long: string;
  /**
   * marked adds an info mark beside the short text, holding the long text (decision 0022). Set it on
   * a reason's entry to give that reason one.
   */
  readonly marked?: true;
}

/** ReasonMark is what a marked reason's info mark shows: its title and text. */
export interface ReasonMark {
  readonly title: string;
  readonly text: string;
}

/**
 * YIELD_REASON_TEXT holds the fixed short and long text of every reason (LLD 4.2). It is a Record
 * over every YieldReason, so a reason added to the API fails compilation here until it has both.
 */
export const YIELD_REASON_TEXT: Readonly<Record<YieldReason, YieldText>> = {
  NO_PRICE: {
    short: 'No price',
    long: 'No trade price on record for this day, so no yield.',
  },
  MATURED: {
    short: 'Matured',
    long: 'The bond has matured, so it has no yield.',
  },
  NO_CASH_FLOWS: {
    short: 'Not applicable',
    long: "NSDL lists no upcoming payment schedule for this bond, so a yield can't be worked out.",
    marked: true,
  },
  MISSING_FUTURE_AMOUNTS: {
    short: 'Not yet published',
    long: 'Not yet published by NSDL: some future payment amounts are missing, and no yield is estimated without them.',
  },
  INCONSISTENT_SCHEDULE: {
    short: 'Schedule unclear',
    long: "NSDL's payment schedule for this bond is inconsistent (for example a payment listed twice, or no final repayment), so no yield is shown.",
  },
  IRREGULAR_SCHEDULE: {
    short: 'Irregular payments',
    long: 'The payments are not at a regular interval, so there is no street yield.',
  },
  NOT_CONVERGED: {
    short: 'Not available',
    long: 'No yield could be worked out from this price.',
  },
  OUT_OF_RANGE: {
    short: 'Unusual price',
    long: 'This price gives a yield outside the range shown, which usually means an unusual trade, so it is not shown.',
  },
  TOO_CLOSE_TO_MATURITY: {
    short: 'Too close to maturity',
    long: 'This bond matures within about 3 months of this price, so even a tiny price difference swings the yearly yield widely; no yield is shown.',
  },
  SCHEDULE_DIFFERS_FROM_TERMS: {
    short: 'Schedule differs',
    long: "NSDL's payment schedule does not match this bond's terms, so no yield is shown.",
  },
  CALCULATION_ERROR: {
    short: 'Not available',
    long: 'This yield could not be worked out.',
  },
  NOT_YET_COMPUTED: {
    short: 'Not yet worked out',
    long: 'This yield has not been worked out yet.',
  },
};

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

/** textOf returns a reason's text, or null for a value the API should not send. */
function textOf(reason: string): YieldText | null {
  return Object.hasOwn(YIELD_REASON_TEXT, reason) ? YIELD_REASON_TEXT[reason as YieldReason] : null;
}

/** yieldReasonShort returns the reason's short text, or null for an unknown reason. */
export function yieldReasonShort(reason: string): string | null {
  return textOf(reason)?.short ?? null;
}

/** yieldReasonLong returns the reason's long text, or null for an unknown reason. */
export function yieldReasonLong(reason: string): string | null {
  return textOf(reason)?.long ?? null;
}

/** yieldReasonMark returns the info mark of a marked reason, or null for any other value. */
export function yieldReasonMark(reason: string | null): ReasonMark | null {
  const text = reason === null ? null : textOf(reason);
  return text?.marked === true ? { title: text.short, text: text.long } : null;
}

/** ytmMark returns the row's YTM mark: null with a percent, or for an unmarked reason. */
export function ytmMark(bond: Pick<BondView, 'ytm'>): ReasonMark | null {
  return bond.ytm.percent === null ? yieldReasonMark(bond.ytm.reason) : null;
}

/** reasonMarkName names a mark's button after its bond, so the marks in a list are told apart. */
export function reasonMarkName(title: string, bond: Pick<BondView, 'isin' | 'issuerName'>): string {
  const name = bond.issuerName === null ? bond.isin : `${bond.issuerName}, ${bond.isin}`;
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

/** FigureText is what a yield shows: its main text and, for a reason, the long text. */
export interface FigureText {
  readonly main: string;
  /** long is the long text of the reason behind a missing figure, or null when there is a figure. */
  readonly long: string | null;
}

/**
 * figureText returns the figure's percent text; without a percent, its own reason's short text with
 * the long one; and without either, "Not on record".
 */
export function figureText(figure: Pick<YieldFigureView, 'percent' | 'reason'>): FigureText {
  const percent = yieldPercentText(figure);
  if (percent !== null) {
    return { main: percent, long: null };
  }
  const short = figure.reason === null ? null : yieldReasonShort(figure.reason);
  if (short === null || figure.reason === null) {
    return { main: NOT_ON_RECORD, long: null };
  }
  return { main: short, long: yieldReasonLong(figure.reason) };
}

/**
 * ytmCellText returns the row's YTM as the percent with "%", or the reason's short text, or "Not on
 * record"; never "0.00%" for a reason.
 */
export function ytmCellText(bond: Pick<BondView, 'ytm'>): string {
  return figureText(bond.ytm).main;
}

/** YtmKeyFigure is the bond page's first key figure. */
export interface YtmKeyFigure {
  readonly main: string;
  /** sub is the line under the figure ("Price of 27 Nov 2026"), or null when there is none. */
  readonly sub: string | null;
  /** emphasised is the API's `priceStale`: the line then names the price's age in the warning style. */
  readonly emphasised: boolean;
  /** explanation is the long reason text for the popover when the yield is unavailable, else null. */
  readonly explanation: string | null;
  /** mark is a marked reason's info mark beside the figure; the popover then stays the topic's. */
  readonly mark: ReasonMark | null;
}

/**
 * ytmKeyFigure returns the YTM key figure. `AVAILABLE` shows `xirr.percent` with "Price of {priceDate}",
 * adding the yield's own `priceAgeDays` ("Price of {priceDate}, 3 days ago") when the details' `priceStale`
 * is true, or "(old)" when the API sent no `priceAgeDays`. `UNAVAILABLE` shows the short text of `reason` and puts its long text in the popover, with no
 * number.
 */
export function ytmKeyFigure(
  detail: Pick<BondDetailView, 'yieldToMaturity' | 'priceStale'>,
): YtmKeyFigure {
  const yieldRecord = detail.yieldToMaturity;
  if (yieldRecord.status === 'UNAVAILABLE') {
    const reason = yieldRecord.reason ?? yieldRecord.xirr.reason;
    const { main, long } = figureText({ percent: null, reason });
    const mark = yieldReasonMark(reason);
    return { main, sub: null, emphasised: false, explanation: mark === null ? long : null, mark };
  }
  const { main, long } = figureText(yieldRecord.xirr);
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
  const mark = long === null ? null : yieldReasonMark(yieldRecord.xirr.reason);
  return {
    main,
    sub,
    emphasised: stale && sub !== null,
    explanation: mark === null ? long : null,
    mark,
  };
}

/** YieldRow is one Bond details row: its label, value and, for a missing figure, the long reason. */
export interface YieldRow {
  readonly label: string;
  readonly value: string;
  readonly sub: string | null;
}

/**
 * ownlessRow returns a row that has no reason of its own: its value as sent, or, for a null, the
 * short text of the record's `reason` when `status` is `UNAVAILABLE`, and "Not on record" otherwise.
 */
function ownlessRow(
  label: string,
  value: string | null,
  record: Pick<BondDetailView['yieldToMaturity'], 'status' | 'reason'>,
): YieldRow {
  if (value !== null) {
    return { label, value, sub: null };
  }
  const reason = record.status === 'UNAVAILABLE' ? record.reason : null;
  const short = reason === null ? null : yieldReasonShort(reason);
  if (reason === null || short === null) {
    return { label, value: NOT_ON_RECORD, sub: null };
  }
  return { label, value: short, sub: yieldReasonLong(reason) };
}

/** figureRow returns a yield figure's row: its percent, or its own reason's short and long text. */
function figureRow(label: string, figure: YieldFigureView): YieldRow {
  const { main, long } = figureText(figure);
  return { label, value: main, sub: long };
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
