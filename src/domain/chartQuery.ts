// What a trading chart shows (decisions 0007, 0016 and 0045): the query both charts and their filters
// share, its default, and the periods the price, yield and trading chart offers.
import type { SeriesPeriod, VolumeBucket, VolumeScope } from './viewTypes';

/** ChartQuery is what the chart shows: whose trading, over which window, in which bars. */
export interface ChartQuery {
  readonly scope: VolumeScope;
  readonly period: SeriesPeriod;
  readonly bucket: VolumeBucket;
  readonly from?: string;
  readonly to?: string;
  readonly minUnits?: string;
  readonly maxUnits?: string;
}

/** DEFAULT_CHART is the chart's first query: the bond alone, 3 months, daily bars. */
export const DEFAULT_CHART: ChartQuery = { scope: 'BOND', period: '3M', bucket: 'DAY' };

/** TRADING_CHART_PERIODS are the windows of the price, yield and trading chart, shortest first. */
export const TRADING_CHART_PERIODS: readonly SeriesPeriod[] = ['1W', '1M', '3M', '6M'];
