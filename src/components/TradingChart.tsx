// The price, yield and trading chart (LLD 4.2 "Trading", decision 0045): whose trading, the tiles,
// the periods, "More filters", the chosen day's readout, the panes on shared market days and the
// table. Every value and position is the API's `chart`; app makes the calls.
import { useId, useRef, useState } from 'react';
import { TRADING_CHART_PERIODS, type ChartQuery } from '../domain/chartQuery';
import { formatNumber } from '../domain/format';
import { dayReadout, gapNote, sizeFilterText } from '../domain/tradingChart';
import type { IsoDate, TradingChartView, VolumesView } from '../domain/viewTypes';
import { ChartFilters } from './ChartFilters';
import { LinePane } from './LinePane';
import { PriceBasisLine, TradingChartTable } from './TradingChartTable';
import { TradingChartTiles } from './TradingChartTiles';
import { VolumePane } from './VolumePane';

/** TradingChartProps hold the series as sent, its call's state and the handlers. */
export interface TradingChartProps {
  readonly query: ChartQuery;
  readonly status: 'loading' | 'loaded' | 'error';
  /** volumes is the last answer, kept while another query loads. */
  readonly volumes: VolumesView | null;
  /** issuerBondCount is the issuer's bonds, 'all' when not known, or null without an issuer name. */
  readonly issuerBondCount: number | 'all' | null;
  readonly onChange: (query: ChartQuery) => void;
  readonly onRetry: () => void;
}

/** issuerLabel names the issuer choice, with its number of bonds when the page knows it. */
function issuerLabel(count: TradingChartProps['issuerBondCount']): string {
  if (count === null) {
    return 'All the issuer’s bonds (no issuer name on record)';
  }
  return count === 'all'
    ? 'All the issuer’s bonds'
    : `All ${formatNumber(count)} of the issuer’s bonds`;
}

/** ScopeChoice asks whose trading the chart shows. */
function ScopeChoice({ query, issuerBondCount, onChange }: TradingChartProps) {
  const name = useId();
  return (
    <fieldset className="chart-choice">
      <legend>Whose trading</legend>
      {(['BOND', 'ISSUER'] as const).map((scope) => (
        <label key={scope}>
          <input
            type="radio"
            name={name}
            checked={query.scope === scope}
            disabled={scope === 'ISSUER' && issuerBondCount === null}
            onChange={() => {
              onChange({ ...query, scope });
            }}
          />{' '}
          {scope === 'BOND' ? 'This bond' : issuerLabel(issuerBondCount)}
        </label>
      ))}
    </fieldset>
  );
}

/** PeriodChoice offers the periods; none is pressed while the reader's own dates apply. */
function PeriodChoice({ query, onChange }: TradingChartProps) {
  const ownDates = (query.from ?? '') !== '' || (query.to ?? '') !== '';
  return (
    <div className="chart-choice" role="group" aria-label="Period">
      {TRADING_CHART_PERIODS.map((period) => {
        const pressed = !ownDates && query.period === period;
        return (
          <button
            key={period}
            type="button"
            aria-pressed={pressed}
            onClick={() => {
              if (!pressed) {
                // A period replaces the reader's own dates
                onChange({ ...query, period, from: '', to: '' });
              }
            }}
          >
            {period}
          </button>
        );
      })}
    </div>
  );
}

/**
 * ChartPanes renders the readout, the panes and what follows them for a window with a trade. The
 * chosen day is kept by its date, so it stays chosen in the next answer that has it.
 */
function ChartPanes({ chart, volumes }: { chart: TradingChartView; volumes: VolumesView }) {
  const [selectedDate, setSelectedDate] = useState<IsoDate | null>(null);
  const { days, slotPercent } = chart;
  const selected = days.find((day) => day.date === selectedDate) ?? null;
  const shown = selected ?? days.at(-1);
  const selection = { days, slotPercent, selected, onSelect: setSelectedDate };
  const note = gapNote(chart, volumes.scope);
  const sizeFilter = sizeFilterText(chart.sizeFilter, volumes.range);
  return (
    <>
      <p className="chart-readout" aria-live="polite">
        {shown !== undefined && dayReadout(shown)}
      </p>
      <div className="chart-panes">
        {volumes.scope === 'BOND' && (
          <>
            <LinePane line="price" pane={chart.price} {...selection} />
            <LinePane line="yield" pane={chart.yield} {...selection} />
          </>
        )}
        <VolumePane volume={chart.volume} {...selection} />
      </div>
      {note !== null && <p className="chart-gap-note">{note}</p>}
      <PriceBasisLine chart={chart} scope={volumes.scope} />
      {sizeFilter !== null && <p className="chart-size-filter">{sizeFilter}</p>}
      <TradingChartTable chart={chart} scope={volumes.scope} />
    </>
  );
}

/** TradingChart renders the choices with the chart as sent, or the state of its call or window. */
export function TradingChart(props: TradingChartProps) {
  const { query, status, volumes, onChange, onRetry } = props;
  const chart = volumes?.chart ?? null;
  // An answer without days comes before one without a trade: it has no tiles either
  const noDays = chart?.days.length === 0;
  // Try again removes itself, so focus moves to the chart and stays inside a dialog (Esc closes it)
  const chartRef = useRef<HTMLDivElement>(null);
  const retry = () => {
    chartRef.current?.focus({ preventScroll: true });
    onRetry();
  };
  return (
    <div className="trading-chart" aria-busy={status === 'loading'} ref={chartRef} tabIndex={-1}>
      <ScopeChoice {...props} />
      {volumes !== null && chart !== null && !noDays && (
        <TradingChartTiles chart={chart} scope={volumes.scope} />
      )}
      <PeriodChoice {...props} />
      <details className="chart-more">
        <summary>More filters</summary>
        <ChartFilters query={query} onChange={onChange} />
      </details>
      {(status === 'error' || (status === 'loaded' && chart === null)) && (
        <p role="alert">
          The chart could not be loaded.{' '}
          <button type="button" onClick={retry}>
            Try again
          </button>
        </p>
      )}
      {volumes === null || chart === null ? (
        status === 'loading' && <p role="status">Loading the chart…</p>
      ) : noDays ? (
        <p>No BSE market day in this window</p>
      ) : chart.hasTrade ? (
        <ChartPanes chart={chart} volumes={volumes} />
      ) : (
        <p>No trade in this window</p>
      )}
    </div>
  );
}
