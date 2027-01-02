// A line pane of the trading chart (decision 0045): the close price or the yield to maturity, drawn
// at the API's percentages as sent. The chart's table and day names carry its figures, so the
// drawing itself is hidden from assistive technology.
import type { ReactNode } from 'react';
import { formatPriceTicks } from '../domain/format';
import { gapPaths, segmentPath } from '../domain/tradingChart';
import type { ChartPaneView } from '../domain/viewTypes';
import { yieldPercentText } from '../domain/yield';
import { DayStrips, type DaySelectionProps } from './DayStrips';

/** LINES are the two lines' fixed texts and how each words its ticks' values. */
const LINES = {
  price: { title: 'Close price', none: 'No price to show', tickTexts: formatPriceTicks },
  yield: {
    title: 'Yield to maturity',
    none: 'No yield to show',
    tickTexts: (percents: readonly number[]) =>
      percents.map((percent) => yieldPercentText({ percent })),
  },
} as const;

/** LinePaneProps hold one line as sent, null when no day has a value, and the days to choose from. */
export interface LinePaneProps extends DaySelectionProps {
  readonly line: keyof typeof LINES;
  readonly pane: ChartPaneView | null;
}

/** Drawing holds paths in the API's percentages, stretched over the plot. */
function Drawing({ className, children }: { className: string; children: ReactNode }) {
  return (
    <svg className={className} viewBox="0 0 100 100" preserveAspectRatio="none">
      {children}
    </svg>
  );
}

/**
 * LinePane draws the ticks, one path per segment, a dashed one across each gap, and the end marker. The dots
 * have their own drawing over the tick labels: a label would hide a lone day completely.
 */
export function LinePane({ line, pane, ...selection }: LinePaneProps) {
  const { title, none, tickTexts } = LINES[line];
  const labels = pane === null ? [] : tickTexts(pane.ticks.map((tick) => tick.value));
  // The marker is a dot at the last point, drawn twice: a halo, then the line's colour
  const end = pane === null ? '' : segmentPath({ dot: true, points: [pane.end] });
  return (
    <figure className="chart-pane">
      <figcaption className="chart-title">{title}</figcaption>
      {pane === null ? (
        <p className="chart-scale">{none}</p>
      ) : (
        <div className={`chart-plot chart-plot-${line}`} aria-hidden="true">
          <DayStrips {...selection} />
          {pane.ticks.map((tick, index) => (
            <div key={tick.value} className="chart-tick" style={{ top: `${tick.yPercent}%` }}>
              <span className="chart-tick-label">{labels[index]}</span>
            </div>
          ))}
          <Drawing className="chart-line">
            {gapPaths(pane.segments).map((d) => (
              <path key={d} className="chart-gap" d={d} />
            ))}
            {pane.segments.map(
              (segment, index) => !segment.dot && <path key={index} d={segmentPath(segment)} />,
            )}
          </Drawing>
          <Drawing className="chart-line chart-dots">
            {pane.segments.map(
              (segment, index) =>
                segment.dot && <path key={index} className="chart-dot" d={segmentPath(segment)} />,
            )}
            <path className="chart-end-halo" d={end} />
            <path className="chart-end" d={end} />
          </Drawing>
        </div>
      )}
    </figure>
  );
}
