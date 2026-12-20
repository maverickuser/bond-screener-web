// The liquidity chart (decision 0007, DPS decision 0015): a bond's or its issuer's traded units in
// day, week or month bars over a window, with the usual range as two dashed lines. Every bar's height, the
// total, the band and the statistics come from the API; the chart sets each height as sent and
// formats the rest, with the statistics paragraph after the figure (decision 0012).
import { useId, type CSSProperties } from 'react';
import { BUCKET_LABELS, CHART_PERIODS } from '../domain/bondPage';
import { formatDate, formatNumber } from '../domain/format';
import { liquidityText } from '../domain/liquidity';
import { ChartFilters } from './ChartFilters';
import type { SeriesPeriod, VolumeBucket, VolumeScope, VolumesView } from '../domain/viewTypes';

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

/** LiquidityChartProps hold the series as sent, its call's state and the handlers. */
export interface LiquidityChartProps {
  readonly query: ChartQuery;
  readonly status: 'loading' | 'loaded' | 'error';
  /** volumes is the last answer, kept while another query loads. */
  readonly volumes: VolumesView | null;
  /** issuerBondCount is the bonds of the bond's issuer, or null without an issuer name. */
  readonly issuerBondCount: number | 'all' | null;
  readonly onChange: (query: ChartQuery) => void;
  readonly onRetry: () => void;
}

/** daysText names one bar's days: a single date, or its first and last. */
function daysText(firstDay: string, lastDay: string): string {
  return firstDay === lastDay
    ? formatDate(firstDay)
    : `${formatDate(firstDay)} to ${formatDate(lastDay)}`;
}

/** barText names one bar for assistive technology: its days and the units traded. */
function barText(firstDay: string, lastDay: string, units: number): string {
  return `${daysText(firstDay, lastDay)}: ${formatNumber(units)} traded`;
}

/** rangeText words the reader's range: "100 to 500", "at least 100" or "at most 500". */
function rangeText({ min, max }: NonNullable<VolumesView['range']>): string {
  if (min === null) {
    return `at most ${formatNumber(max)}`;
  }
  return max === null
    ? `at least ${formatNumber(min)}`
    : `${formatNumber(min)} to ${formatNumber(max)}`;
}

/** rangeWords says in words whether a bar is in the reader's range; nothing without a range. */
function rangeWords(inRange: boolean | null): string {
  if (inRange === null) {
    return '';
  }
  return inRange ? ', in your range' : ', outside your range';
}

/** summaryText describes the series in one sentence, as the API sent it. */
function summaryText(volumes: VolumesView): string {
  const whose =
    volumes.scope === 'BOND'
      ? 'This bond'
      : `All ${formatNumber(volumes.bondCount)} of the issuer’s bonds`;
  return `${whose}: ${formatNumber(volumes.totalUnits)} traded on BSE from ${formatDate(volumes.firstDay)} to ${formatDate(volumes.lastDay)}, in ${BUCKET_LABELS[volumes.bucket].toLowerCase()} bars.`;
}

/** LiquidityChart renders the three choices, then the bars with the band, or the call's state. */
export function LiquidityChart(props: LiquidityChartProps) {
  const { query, status, volumes, issuerBondCount, onChange, onRetry } = props;
  const periodId = useId();
  const bucketId = useId();
  const band = volumes?.band ?? null;
  const ownDates = (query.from ?? '') !== '' || (query.to ?? '') !== '';
  return (
    <div className="liquidity" aria-busy={status === 'loading'}>
      <h3>Liquidity</h3>
      <div className="liquidity-controls">
        <fieldset>
          <legend>Whose trading</legend>
          <label>
            <input
              type="radio"
              name="liquidity-scope"
              checked={query.scope === 'BOND'}
              onChange={() => {
                onChange({ ...query, scope: 'BOND' });
              }}
            />{' '}
            This bond
          </label>{' '}
          <label>
            <input
              type="radio"
              name="liquidity-scope"
              checked={query.scope === 'ISSUER'}
              disabled={issuerBondCount === null}
              onChange={() => {
                onChange({ ...query, scope: 'ISSUER' });
              }}
            />{' '}
            {issuerBondCount === null
              ? 'All the issuer’s bonds (no issuer name on record)'
              : issuerBondCount === 'all'
                ? 'All the issuer’s bonds'
                : `All ${formatNumber(issuerBondCount)} of the issuer’s bonds`}
          </label>
        </fieldset>
        <label htmlFor={periodId}>Over</label>{' '}
        <select
          id={periodId}
          value={ownDates ? '' : query.period}
          onChange={(event) => {
            const chosen = CHART_PERIODS.find((entry) => entry.value === event.target.value);
            if (chosen !== undefined) {
              // A period replaces the reader's own dates
              onChange({ ...query, period: chosen.value, from: '', to: '' });
            }
          }}
        >
          {ownDates && <option value="">Your own dates</option>}
          {CHART_PERIODS.map((entry) => (
            <option key={entry.value} value={entry.value}>
              {entry.label}
            </option>
          ))}
        </select>{' '}
        <label htmlFor={bucketId}>Bars</label>{' '}
        <select
          id={bucketId}
          value={query.bucket}
          onChange={(event) => {
            const chosen = (Object.keys(BUCKET_LABELS) as VolumeBucket[]).find(
              (bucket) => bucket === event.target.value,
            );
            if (chosen !== undefined) {
              onChange({ ...query, bucket: chosen });
            }
          }}
        >
          {(Object.keys(BUCKET_LABELS) as VolumeBucket[]).map((bucket) => (
            <option key={bucket} value={bucket}>
              {BUCKET_LABELS[bucket]}
            </option>
          ))}
        </select>
      </div>
      <ChartFilters query={query} onChange={onChange} />
      {status === 'error' && (
        <p role="alert">
          The chart could not be loaded.{' '}
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        </p>
      )}
      {volumes === null ? (
        status === 'loading' && <p role="status">Loading the chart…</p>
      ) : volumes.bars.length === 0 ? (
        <p>No BSE market day in this window</p>
      ) : (
        <>
          <figure className="liquidity-figure">
            <figcaption>{summaryText(volumes)}</figcaption>
            <div className="liquidity-plot">
              {band !== null &&
                [band.lowPercent, band.highPercent].map((at, index) => (
                  <div
                    key={index}
                    className="liquidity-band"
                    style={{ '--band-at': `${at}%` } as CSSProperties}
                    aria-hidden="true"
                  />
                ))}
              <ol className="liquidity-bars">
                {volumes.bars.map((bar) => (
                  <li
                    key={bar.firstDay}
                    className={
                      bar.inRange === false ? 'liquidity-bar liquidity-bar-out' : 'liquidity-bar'
                    }
                    style={{ '--bar-height': `${bar.heightPercent}%` } as CSSProperties}
                    aria-label={`${barText(bar.firstDay, bar.lastDay, bar.units)}${rangeWords(bar.inRange)}`}
                    title={`${barText(bar.firstDay, bar.lastDay, bar.units)}${rangeWords(bar.inRange)}`}
                  />
                ))}
              </ol>
            </div>
            {band !== null && (
              <p className="liquidity-band-note">
                Dashed lines: the usual range, {formatNumber(band.low)} to {formatNumber(band.high)}{' '}
                per bar (the middle half of the bars).
              </p>
            )}
          </figure>
          {volumes.range !== null && (
            <p className="liquidity-range-note">
              Bars with trades, {rangeText(volumes.range)}:{' '}
              {formatNumber(volumes.range.barsInRange)} of {formatNumber(volumes.range.barCount)}.
              Other bars, those without a trade included, are outlined.
            </p>
          )}
          <p className="liquidity-statistics">{liquidityText(volumes)}</p>
          <details className="liquidity-table">
            <summary>Show as a table</summary>
            <table className="bond-table">
              <caption>{summaryText(volumes)}</caption>
              <thead>
                <tr>
                  <th scope="col">Days</th>
                  <th scope="col">Bonds traded</th>
                  {volumes.range !== null && <th scope="col">In your range</th>}
                </tr>
              </thead>
              <tbody>
                {volumes.bars.map((bar) => (
                  <tr key={bar.firstDay}>
                    <th scope="row">{daysText(bar.firstDay, bar.lastDay)}</th>
                    <td>{formatNumber(bar.units)}</td>
                    {volumes.range !== null && <td>{bar.inRange === true ? 'Yes' : 'No'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </div>
  );
}
