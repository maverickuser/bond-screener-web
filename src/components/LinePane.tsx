// A line pane of the trading chart (decision 0045): the close price or the yield to maturity, drawn
// at the API's percentages as sent. The chart's table and day names carry its figures, so the
// drawing itself is hidden from assistive technology.
import { formatPriceTicks } from '../domain/format';
import { segmentPath } from '../domain/tradingChart';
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

/** LinePane draws the ticks, one path per segment (so a gap stays a gap) and the end marker. */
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
          <svg className="chart-line" viewBox="0 0 100 100" preserveAspectRatio="none">
            {pane.segments.map((segment, index) => (
              <path
                key={index}
                className={segment.dot ? 'chart-dot' : undefined}
                d={segmentPath(segment)}
              />
            ))}
            <path className="chart-end-halo" d={end} />
            <path className="chart-end" d={end} />
          </svg>
        </div>
      )}
    </figure>
  );
}
