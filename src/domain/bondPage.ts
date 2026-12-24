// The bond page (decision 0006): its links, the labels of its tables and the check of the number of
// bonds. Every amount, sum and product on the page comes from the API (DPS decision 0014); nothing
// here adds, multiplies or compares money.
import { canonicalQuery } from './canonicalQuery';
import { emptyFilters, filterParams } from './filters';
import { formatNumber } from './format';
import type {
  BondPositionView,
  PaymentKind,
  SeriesPeriod,
  TradingPeriod,
  VolumeBucket,
} from './viewTypes';

/** BOND_PARAM is the query parameter that opens a bond's page: `/?bond=<ISIN>`. */
export const BOND_PARAM = 'bond';

/** ISIN_PATTERN is an ISIN as the API accepts it: 12 letters or digits. */
export const ISIN_PATTERN = /^[A-Za-z0-9]{12}$/;

/** MAX_QUANTITY is the most bonds the API works the cash-flow table out for. */
export const MAX_QUANTITY = 10_000;

/** QUANTITY_PATTERN is a whole number written without sign or leading zero, up to five digits. */
const QUANTITY_PATTERN = /^[1-9][0-9]{0,4}$/;

/** FROM_PARAM and FROM_LIST mark a bond page URL that carries the reader's list (decision 0018). */
export const FROM_PARAM = 'from';
export const FROM_LIST = 'list';

/**
 * bondHref returns the same-site link of a bond's page. With the list's canonical query (the URL
 * module's; never built here) the link also carries it, after `from=list`.
 */
export function bondHref(isin: string, listQuery?: string): string {
  const href = `/?${BOND_PARAM}=${encodeURIComponent(isin)}`;
  if (listQuery === undefined) {
    return href;
  }
  const marked = `${href}&${FROM_PARAM}=${FROM_LIST}`;
  return listQuery === '' ? marked : `${marked}&${listQuery}`;
}

/** listHref returns the screener link that opens the list with its query, or unfiltered. */
export function listHref(listQuery?: string): string {
  return listQuery === undefined || listQuery === '' ? '/' : `/?${listQuery}`;
}

/** positionText returns "3 of 779", or null for a bond outside the list. */
export function positionText(position: BondPositionView): string | null {
  return position.position === null
    ? null
    : `${formatNumber(position.position)} of ${formatNumber(position.total)}`;
}

/**
 * issuerHref returns the screener link listing every bond of an issuer, matured ones included, as
 * the bond page's issuer list does.
 */
export function issuerHref(issuerName: string): string {
  const filters = { ...emptyFilters(), issuers: [issuerName], includeMatured: true };
  const query = canonicalQuery(filterParams(filters));
  return `/?${query}`;
}

/**
 * parseQuantity returns the number of bonds a text names, 1 to MAX_QUANTITY, or null when the text
 * is not one: empty, signed, decimal, with a leading zero, or too large.
 */
export function parseQuantity(text: string): number | null {
  const trimmed = text.trim();
  if (!QUANTITY_PATTERN.test(trimmed)) {
    return null;
  }
  const quantity = Number(trimmed);
  return quantity <= MAX_QUANTITY ? quantity : null;
}

/** PAYMENT_KIND_LABELS name each kind of scheduled payment. */
export const PAYMENT_KIND_LABELS: Readonly<Record<PaymentKind, string>> = {
  INTEREST: 'Interest',
  PARTIAL_REDEMPTION: 'Part repayment',
  FULL_REDEMPTION: 'Final repayment',
  OTHER: 'Other payment',
};

/** TRADING_PERIOD_LABELS name each period of the trading table. */
export const TRADING_PERIOD_LABELS: Readonly<Record<TradingPeriod, string>> = {
  '1W': '1 week',
  '1M': '1 month',
  '3M': '3 months',
  '6M': '6 months',
};

/** CHART_PERIODS are the liquidity chart's windows (decision 0007), with their labels. */
export const CHART_PERIODS: readonly { readonly value: SeriesPeriod; readonly label: string }[] = [
  { value: '1M', label: '1 month' },
  { value: '3M', label: '3 months' },
  { value: '6M', label: '6 months' },
  { value: '12M', label: '12 months' },
];

/** BUCKET_LABELS name each bar length of the liquidity chart. */
export const BUCKET_LABELS: Readonly<Record<VolumeBucket, string>> = {
  DAY: 'Daily',
  WEEK: 'Weekly',
  MONTH: 'Monthly',
};
