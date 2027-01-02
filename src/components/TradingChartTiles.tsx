// The figures above the trading chart (LLD 4.2 "Tiles", decision 0045): last price, yield to
// maturity, bonds traded and days traded, each the API's `chart.tiles` worded by domain/tradingChart.
import { chartTiles } from '../domain/tradingChart';
import type { TradingChartView, VolumeScope } from '../domain/viewTypes';

/** TradingChartTilesProps are the chart as sent and whose trading it shows. */
export interface TradingChartTilesProps {
  readonly chart: Pick<TradingChartView, 'hasTrade' | 'tiles'>;
  readonly scope: VolumeScope;
}

/** TradingChartTiles renders each tile as a term with its value and the lines under it. */
export function TradingChartTiles({ chart, scope }: TradingChartTilesProps) {
  return (
    <dl className="chart-tiles">
      {chartTiles(chart, scope).map((tile) => (
        <div key={tile.label} className="chart-tile">
          <dt>{tile.label}</dt>
          <dd>
            {tile.value}
            {tile.lines.map((line) => (
              <small key={line}>{line}</small>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}
