// What follows the trading chart's panes (LLD 4.2 "Layout" and "Table", decision 0045): the
// price-basis line, and "Show as a table" with the API's days as sent, worded by domain/tradingChart.
import { formatDate } from '../domain/format';
import { chartPriceBasisText, chartTableHeads, chartTableRow } from '../domain/tradingChart';
import type { TradingChartView, VolumeScope } from '../domain/viewTypes';

/** PriceBasisLineProps are the chart's basis as sent and whose trading it shows. */
export interface PriceBasisLineProps {
  readonly chart: Pick<TradingChartView, 'priceBasis' | 'priceBasisSource'>;
  readonly scope: VolumeScope;
}

/** PriceBasisLine renders what BSE's price includes, or nothing when there is nothing to say. */
export function PriceBasisLine({ chart, scope }: PriceBasisLineProps) {
  const text = chartPriceBasisText(chart, scope);
  return text === null ? null : <p className="chart-basis">{text}</p>;
}

/** TradingChartTableProps are the chart's days as sent and whose trading they show. */
export interface TradingChartTableProps {
  readonly chart: Pick<TradingChartView, 'days'>;
  readonly scope: VolumeScope;
}

/** TradingChartTable renders "Show as a table": one row per market day, in the API's order. */
export function TradingChartTable({ chart, scope }: TradingChartTableProps) {
  const heads = chartTableHeads(scope);
  return (
    <details className="chart-table">
      <summary>Show as a table</summary>
      <table className="bond-table">
        <thead>
          <tr>
            {heads.map((head) => (
              <th key={head} scope="col">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {chart.days.map((day) => {
            const { date, cells } = chartTableRow(day, scope);
            return (
              <tr key={day.date}>
                <th scope="row">
                  {/* The date never breaks; a note after it wraps under it */}
                  <span className="chart-table-date">{formatDate(day.date)}</span>
                  {date.slice(formatDate(day.date).length)}
                </th>
                {cells.map((cell, index) => (
                  // The cells' order is fixed, so the index names the column
                  <td key={index}>{cell}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </details>
  );
}
