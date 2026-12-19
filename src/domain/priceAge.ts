// The price-age text (LLD 3.1, 4.2; decision 0012): sentences filled with the ages and flags the API
// sends. The API counts the days and decides what is stale; nothing here reads the clock, compares
// a date or does arithmetic on an API value.
import { formatDate, formatNumber } from './format';
import type { DataAgeView, IsoDate } from './viewTypes';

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
