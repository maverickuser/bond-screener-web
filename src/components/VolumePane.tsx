// The volume pane of the trading chart (decision 0045): one column per BSE market day at the API's
// position, width and height as sent, with the largest days labelled, the typical day's line and the
// date labels the API placed. The typical day and what a blue bar means are written in the title, not in the plot.
import { Fragment, type KeyboardEvent } from 'react';
import { formatCompact, formatDayOfMonth, formatMonth, formatNumber } from '../domain/format';
import { dayName, dayTooltip } from '../domain/tradingChart';
import type { ChartDayView, TradingChartView } from '../domain/viewTypes';
import { dayColumn, DayCursor, type DaySelectionProps } from './DayStrips';

/** VolumePaneProps are the parts of the API's chart that the pane draws, and the chosen day. */
export type VolumePaneProps = Pick<TradingChartView, 'volume'> & DaySelectionProps;

/**
 * moveFocus moves the focus, which selects, to the day before or after, or the first or last one.
 * With Alt, Ctrl or Cmd the keys stay the browser's (Alt and Left is Back).
 */
function moveFocus(event: KeyboardEvent<HTMLButtonElement>): void {
  const { currentTarget: column, key } = event;
  const target = new Map([
    ['ArrowLeft', column.previousElementSibling],
    ['ArrowRight', column.nextElementSibling],
    ['Home', column.parentElement?.firstElementChild],
    ['End', column.parentElement?.lastElementChild],
  ]);
  if (!target.has(key) || event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }
  event.preventDefault();
  (target.get(key) as HTMLElement | null)?.focus();
}

/** Tooltip shows the chosen day above its bar; the readout says the same to assistive technology. */
function Tooltip({ day }: { day: ChartDayView }) {
  const { date, main, details } = dayTooltip(day);
  return (
    <div
      className={`chart-tooltip chart-align-${day.tooltipAlign.toLowerCase()}`}
      style={{ left: `${day.xPercent}%`, bottom: `${day.barHeightPercent}%` }}
      aria-hidden="true"
    >
      {date}
      <strong>{main}</strong>
      {details}
    </div>
  );
}

/** barClass marks a bar above the cap, and one outside the reader's size range. */
function barClass(day: ChartDayView): string {
  const above = day.aboveCap ? ' chart-bar-above' : '';
  return `chart-bar${above}${day.outsideRange === true ? ' chart-bar-outside' : ''}`;
}

/** scaleText words the typical day in full and, when a day is above the cap, what its blue bar means. */
function scaleText({ typical }: TradingChartView['volume'], days: readonly ChartDayView[]): string {
  const line = typical === null ? '' : ` · typical day ${formatNumber(typical.units)}`;
  return days.some((day) => day.aboveCap) ? `${line} · blue bars cut short` : line;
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

/** VolumePane draws the days' buttons with their bars, one a tab stop, then the line and labels over them, then the dates of both widths. */
export function VolumePane({ volume, ...selection }: VolumePaneProps) {
  const { days, selected, onSelect } = selection;
  const tabStop = selected ?? days.at(-1);
  return (
    <figure className="chart-pane">
      <figcaption className="chart-title">
        Bonds traded<span className="chart-scale">{scaleText(volume, days)}</span>
      </figcaption>
      <div className="chart-plot chart-plot-volume">
        <div className="chart-days" role="group" aria-label="Days">
          {days.map((day) => (
            <button
              key={day.date}
              type="button"
              className="chart-day"
              aria-label={dayName(day)}
              tabIndex={day === tabStop ? 0 : -1}
              {...dayColumn(day, selection)}
              onFocus={() => {
                onSelect(day.date);
              }}
              onKeyDown={moveFocus}
            >
              {day.traded && (
                <span className={barClass(day)} style={{ height: `${day.barHeightPercent}%` }} />
              )}
            </button>
          ))}
        </div>
        <DayCursor selected={selected} />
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
        {selected !== null && <Tooltip day={selected} />}
      </div>
      <DateLabels days={days} phone={false} />
      <DateLabels days={days} phone />
    </figure>
  );
}
