// The volume pane of the trading chart (decision 0045): one column per BSE market day at the API's
// position, width and height as sent, with the largest days labelled, the typical day's line and the
// date labels the API placed. The cap and the typical day are written in the title, not in the plot.
import { Fragment } from 'react';
import { formatCompact, formatDayOfMonth, formatMonth, formatNumber } from '../domain/format';
import type { ChartDayView, TradingChartView } from '../domain/viewTypes';

/** VolumePaneProps are the parts of the API's chart that the pane draws. */
export type VolumePaneProps = Pick<TradingChartView, 'slotPercent' | 'days' | 'volume'>;

/** barClass marks a bar above the cap, and one outside the reader's size range. */
function barClass(day: ChartDayView): string {
  const above = day.aboveCap ? ' chart-bar-above' : '';
  return `chart-bar${above}${day.outsideRange === true ? ' chart-bar-outside' : ''}`;
}

/** scaleText words the cap and the typical day, in full; a part the API sent as null is left out. */
function scaleText({ cap, typical }: TradingChartView['volume']): string {
  const scale = cap === null ? '' : ` · scale to ${formatNumber(cap)}`;
  return typical === null ? scale : `${scale} · typical ${formatNumber(typical.units)}`;
}

/**
 * DateLabels writes the days of the month centred on their columns and the months below them: the
 * API's two rows on a wider screen, or its phone labels on one row. CSS shows the one that fits.
 */
function DateLabels({ days, phone }: { days: readonly ChartDayView[]; phone: boolean }) {
  return (
    <div className={`chart-dates chart-dates-${phone ? 'phone' : 'wide'}`} aria-hidden="true">
      {days.map((day) => {
        const row = phone ? (day.phoneLabel ? 'TOP' : null) : day.labelRow;
        const month = phone ? day.phoneMonthLabel : day.monthLabel;
        const left = `${day.xPercent}%`;
        return (
          <Fragment key={day.date}>
            {row !== null && (
              <span className={`chart-date chart-date-${row.toLowerCase()}`} style={{ left }}>
                {formatDayOfMonth(day.date)}
              </span>
            )}
            {month !== null && (
              <span className="chart-month" style={month === 'START' ? { left } : { right: 0 }}>
                {formatMonth(day.date)}
              </span>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

/** VolumePane draws the bars, then the line and labels over them, then the dates of both widths. */
export function VolumePane({ slotPercent, days, volume }: VolumePaneProps) {
  return (
    <figure className="chart-pane">
      <figcaption className="chart-title">
        Bonds traded<span className="chart-scale">{scaleText(volume)}</span>
      </figcaption>
      <div className="chart-plot chart-plot-volume">
        {days.map((day) => (
          <div
            key={day.date}
            className="chart-day"
            style={{ left: `${day.xPercent}%`, width: `${slotPercent}%` }}
          >
            {day.traded && (
              <div className={barClass(day)} style={{ height: `${day.barHeightPercent}%` }} />
            )}
          </div>
        ))}
        {volume.typical !== null && (
          <div className="chart-typical" style={{ bottom: `${volume.typical.heightPercent}%` }} />
        )}
        {days.map(
          (day) =>
            day.topRank !== null && (
              <span
                key={day.date}
                className={`chart-top chart-top-${day.topRank} chart-align-${day.tooltipAlign.toLowerCase()}`}
                style={{ left: `${day.xPercent}%` }}
                aria-hidden="true"
              >
                ▲{formatCompact(day.units)}
              </span>
            ),
        )}
      </div>
      <DateLabels days={days} phone={false} />
      <DateLabels days={days} phone />
    </figure>
  );
}
