// The liquidity statistics text (LLD 3.1, 4.2; decision 0012): the sentence under the liquidity
// chart, filled with the series' `statistics` as the API counted them from the window's first traded
// day. The template is chosen by the scope, a null first traded day or an empty list of bars.
import { formatDate, formatNumber } from './format';
import type { VolumesView } from './viewTypes';

/** marketDaysText gives a count of market days as "1 market day" or "N market days". */
function marketDaysText(days: number, prefix: string): string {
  return `${formatNumber(days)} ${prefix}${days === 1 ? 'market day' : 'market days'}`;
}

/**
 * liquidityText returns the statistics sentences for a `BOND` or `ISSUER` series, the "not traded"
 * sentence when its `firstTradedDay` is null, or null when the series has no bar.
 */
export function liquidityText(
  volumes: Pick<VolumesView, 'scope' | 'bars' | 'statistics'>,
): string | null {
  if (volumes.bars.length === 0) {
    return null;
  }
  const stats = volumes.statistics;
  const window = marketDaysText(stats.marketDays, 'BSE ');
  const bond = volumes.scope === 'BOND';
  if (stats.firstTradedDay === null) {
    return bond
      ? `Not traded on any of the ${window} in this window.`
      : `None of the issuer's bonds traded on any of the ${window} in this window.`;
  }
  const since = bond
    ? `Since its first trade in this window on ${formatDate(stats.firstTradedDay)}, traded`
    : `Since the first trade of any of the issuer's bonds in this window on ${formatDate(stats.firstTradedDay)}, one or more of them traded`;
  return `${since} on ${formatNumber(stats.daysTraded)} of ${window}. Longest stretch without a trade: ${marketDaysText(stats.longestNoTradeDays, '')}. Last trade: ${formatDate(stats.lastTradedDay)}.`;
}
