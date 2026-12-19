// The price-age text (LLD 3.1, 4.2; decision 0012): the stale banner and the How to buy card's
// price-age, matured and thin-trading lines, filled with the ages, dates and flags the API sends. The API counts the days and decides what is stale; nothing here reads the clock, compares
// a date or does arithmetic on an API value.
import { formatDate, formatNumber } from './format';
import type { BondDetailView, BondView, DataAgeView, IsoDate } from './viewTypes';

/** DataAgeSource is the data age of one bonds or facets response: its latest trade date and age. */
export interface DataAgeSource extends DataAgeView {
  readonly latestTradeDate: IsoDate | null;
}

/**
 * staleBannerText returns decision 0010's stale banner sentence with the API's date and age when the
 * API's `stale` is true, otherwise null: also when it sent a null date or age.
 */
export function staleBannerText({
  latestTradeDate,
  latestTradeAgeDays,
  stale,
}: DataAgeSource): string | null {
  if (stale !== true || latestTradeDate === null || latestTradeAgeDays === null) {
    return null;
  }
  return `Prices as of ${formatDate(latestTradeDate)}, the latest trade on record (${formatNumber(latestTradeAgeDays)} days ago).`;
}

/**
 * daysAgoText gives the API's age in days as words: "today" for 0, "1 day ago", or "N days ago".
 * Choosing the word form for one number the API sent is formatting (LLD 1).
 */
export function daysAgoText(days: number): string {
  if (days === 0) {
    return 'today';
  }
  return days === 1 ? '1 day ago' : `${formatNumber(days)} days ago`;
}

/** PriceAgeLine is the How to buy card's price-age sentence and whether it is emphasised. */
export interface PriceAgeLine {
  readonly text: string;
  /** emphasised is the API's `priceStale`: the line then adds its warning. */
  readonly emphasised: boolean;
}

/** PRICE_STALE_WARNING is added to the price-age line when the API marks the price stale. */
export const PRICE_STALE_WARNING =
  'The price may have changed since, so check the current price with your broker before you order.';

/**
 * priceAgeLine returns "Its last trade was on {date} ({age})." from the API's last trade date and
 * `lastTradeAgeDays`, emphasised with PRICE_STALE_WARNING exactly when `priceStale` is true, or null
 * when the API sent no age.
 */
export function priceAgeLine(
  detail: Pick<BondDetailView, 'bond' | 'lastTradeAgeDays' | 'priceStale'>,
): PriceAgeLine | null {
  if (detail.lastTradeAgeDays === null) {
    return null;
  }
  const text = `Its last trade was on ${formatDate(detail.bond.lastTrade.tradeDate)} (${daysAgoText(detail.lastTradeAgeDays)}).`;
  const emphasised = detail.priceStale === true;
  return { text: emphasised ? `${text} ${PRICE_STALE_WARNING}` : text, emphasised };
}

/**
 * maturedLine returns "This bond matured on {redemptionDate}; it may no longer trade." when the
 * API's `matured` is true, otherwise null; nothing else chooses it (owner answers G2-Q1, G2-R2).
 */
export function maturedLine(bond: Pick<BondView, 'matured' | 'redemptionDate'>): string | null {
  return bond.matured
    ? `This bond matured on ${formatDate(bond.redemptionDate)}; it may no longer trade.`
    : null;
}

/**
 * thinTradingLine returns the thin-trading warning naming BSE and the response's `latestTradeDate`
 * when the API's `thinlyTraded` is true, otherwise null.
 */
export function thinTradingLine(
  detail: Pick<BondDetailView, 'latestTradeDate' | 'thinlyTraded'>,
): string | null {
  return detail.thinlyTraded
    ? `No units traded on BSE in the 3 months up to ${formatDate(detail.latestTradeDate)}. You may find few sellers when you buy, and few buyers when you sell.`
    : null;
}
