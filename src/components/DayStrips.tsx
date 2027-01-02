// What the trading chart's panes share for choosing a day (LLD 4.2 "Selecting a day", decision
// 0045): a day's column as sent, its pointer handlers, and the cursor line on the chosen day.
import type { PointerEvent } from 'react';
import type { ChartDayView, IsoDate } from '../domain/viewTypes';

/** DaySelectionProps are the chart's days as sent, the chosen one and the handler that chooses. */
export interface DaySelectionProps {
  readonly slotPercent: number;
  readonly days: readonly ChartDayView[];
  /** selected is one of `days`, or null until the reader chooses one. */
  readonly selected: ChartDayView | null;
  readonly onSelect: (date: IsoDate) => void;
}

/** dayColumn returns the style and pointer handlers of a day's column: entering or pressing selects. */
export function dayColumn(day: ChartDayView, { slotPercent, onSelect }: DaySelectionProps) {
  return {
    style: { left: `${day.xPercent}%`, width: `${slotPercent}%` },
    onPointerEnter: () => {
      onSelect(day.date);
    },
    onPointerDown: ({ target, pointerId }: PointerEvent) => {
      // A touch is captured by what it pressed (the column or its bar), so a drag would never enter
      // the next column
      if (target instanceof Element && target.hasPointerCapture(pointerId)) {
        target.releasePointerCapture(pointerId);
      }
      onSelect(day.date);
    },
  };
}

/** DayCursor draws the vertical line on the chosen day. */
export function DayCursor({ selected }: Pick<DaySelectionProps, 'selected'>) {
  return (
    selected !== null && (
      <div className="chart-cursor" style={{ left: `${selected.xPercent}%` }} aria-hidden="true" />
    )
  );
}

/** DayStrips lets the pointer choose a day over a line pane; the keyboard uses the volume columns. */
export function DayStrips(props: DaySelectionProps) {
  return (
    <>
      {props.days.map((day) => (
        <div key={day.date} className="chart-strip" {...dayColumn(day, props)} />
      ))}
      <DayCursor selected={props.selected} />
    </>
  );
}
