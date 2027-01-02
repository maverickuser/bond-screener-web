// U-WEB-70: the trading chart's panes (decision 0045) draw the API's percentages as sent, break the
// line at gaps, draw a lone day as a dot, highlight the days above the cap, label the three largest
// on their own lines, mark the typical day and place the date labels the API chose.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ChartDayView, ChartPaneView, TradingChartView } from '../domain/viewTypes';
import everyDay from '../../tests/e2e/fixtures/volumes-every-day.json';
import highPrice from '../../tests/e2e/fixtures/volumes-6m-high-price.json';
import issuer from '../../tests/e2e/fixtures/volumes-issuer-3m.json';
import noClose from '../../tests/e2e/fixtures/volumes-no-close.json';
import withGaps from '../../tests/e2e/fixtures/volumes.json';
import { gapPaths, segmentPath } from '../domain/tradingChart';
import { LinePane } from './LinePane';
import { VolumePane, type VolumePaneProps } from './VolumePane';

afterEach(() => {
  cleanup();
});

/** CHARTS are the charts of the API's sample answers (make check-contracts checks their shape). */
const CHARTS = {
  everyDay: everyDay.chart as TradingChartView,
  highPrice: highPrice.chart as TradingChartView,
  issuer: issuer.chart as TradingChartView,
  noClose: noClose.chart as TradingChartView,
  withGaps: withGaps.chart as TradingChartView,
};

/** paneOf returns a chart's line, which the sample must have. */
function paneOf(pane: ChartPaneView | null): ChartPaneView {
  if (pane === null) {
    throw new Error('the sample has no such line');
  }
  return pane;
}

/** day builds a traded market day without labels. */
function day(date: string, over: Partial<ChartDayView> = {}): ChartDayView {
  return {
    date,
    xPercent: 12.5,
    tooltipAlign: 'MIDDLE',
    labelRow: null,
    phoneLabel: false,
    monthLabel: null,
    phoneMonthLabel: null,
    traded: true,
    units: 400,
    barHeightPercent: 40,
    aboveCap: false,
    topRank: null,
    outsideRange: null,
    closePrice: 998,
    ytm: { percent: 11.4, reason: null },
    numberOfTrades: 2,
    turnover: 399200,
    ...over,
  };
}

/** NO_SELECTION is a pane's selection before the reader chooses a day. */
const NO_SELECTION = { slotPercent: 25, days: [], selected: null, onSelect: () => {} };

/** renderVolume renders the volume pane and returns its container. */
function renderVolume(
  days: readonly ChartDayView[],
  volume: VolumePaneProps['volume'] = { cap: 14000, typical: { units: 1250, heightPercent: 8.5 } },
): HTMLElement {
  return render(<VolumePane {...NO_SELECTION} days={days} volume={volume} />).container;
}

/** all returns the elements a selector matches, in order. */
function all(container: HTMLElement, selector: string): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(selector)];
}

/** texts returns the text of the elements a selector matches. */
function texts(container: HTMLElement, selector: string): (string | null)[] {
  return all(container, selector).map((element) => element.textContent);
}

describe('LinePane', () => {
  it('draws one path per segment, a dashed one across each gap, and a lone day as a dot', () => {
    const pane = paneOf(CHARTS.withGaps.price);
    const { container } = render(<LinePane line="price" pane={pane} {...NO_SELECTION} />);
    const svgs = [...container.querySelectorAll('svg')];
    expect(svgs.map((svg) => svg.getAttribute('class'))).toEqual([
      'chart-line',
      'chart-line chart-dots',
    ]);
    for (const svg of svgs) {
      expect(svg.getAttribute('viewBox')).toBe('0 0 100 100');
      expect(svg.getAttribute('preserveAspectRatio')).toBe('none');
    }
    const [lines, dots] = svgs.map((svg) =>
      [...svg.querySelectorAll('path')].map((path) => [
        path.getAttribute('class'),
        path.getAttribute('d'),
      ]),
    );
    const end = `M ${pane.end.xPercent} ${pane.end.yPercent} h0`;
    const [loneDays, runs] = [true, false].map((dot) =>
      pane.segments.filter((segment) => segment.dot === dot).map((segment) => segmentPath(segment)),
    );
    const gaps = gapPaths(pane.segments);
    expect(gaps).toHaveLength(pane.segments.length - 1);
    expect(lines).toEqual([
      ...gaps.map((d) => ['chart-gap', d]),
      ...(runs ?? []).map((d) => [null, d]),
    ]);
    expect(dots).toEqual([
      ...(loneDays ?? []).map((d) => ['chart-dot', d]),
      ['chart-end-halo', end],
      ['chart-end', end],
    ]);
    expect(new Set(pane.segments.map((segment) => segment.dot))).toEqual(new Set([true, false]));
  });

  it('hides the drawing, which the table and day names word, but not the title', () => {
    const pane = paneOf(CHARTS.withGaps.price);
    const { container } = render(<LinePane line="price" pane={pane} {...NO_SELECTION} />);
    expect(container.querySelector('.chart-plot')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('Close price').closest('[aria-hidden]')).toBeNull();
  });

  it('labels each tick at its yPercent, a price of lakhs in whole rupees', () => {
    const pane = paneOf(CHARTS.highPrice.price);
    const { container } = render(<LinePane line="price" pane={pane} {...NO_SELECTION} />);
    expect(screen.getByText('Close price').tagName).toBe('FIGCAPTION');
    expect(texts(container, '.chart-tick')).toEqual(['₹10,08,595', '₹10,10,336', '₹10,12,078']);
    expect(all(container, '.chart-tick').map((tick) => tick.style.top)).toEqual(
      pane.ticks.map((tick) => `${tick.yPercent}%`),
    );
  });

  it('labels a yield with two fraction digits', () => {
    const pane = paneOf(CHARTS.withGaps.yield);
    const { container } = render(<LinePane line="yield" pane={pane} {...NO_SELECTION} />);
    expect(screen.getByText('Yield to maturity')).toBeDefined();
    expect(texts(container, '.chart-tick-label')).toEqual(['7.70%', '7.73%', '7.76%']);
    expect(container.querySelector('.chart-plot-yield')).not.toBeNull();
  });

  it.each([
    ['price', 'No price to show'],
    ['yield', 'No yield to show'],
  ] as const)('says so when the %s pane is null, and draws nothing', (line, text) => {
    const pane = CHARTS.noClose[line];
    const { container } = render(<LinePane line={line} pane={pane} {...NO_SELECTION} />);
    expect(screen.getByText(text)).toBeDefined();
    expect(container.querySelector('svg, .chart-tick')).toBeNull();
  });
});

describe('VolumePane', () => {
  it.each(['withGaps', 'everyDay', 'highPrice', 'issuer'] as const)(
    'places every column, bar and date of the %s sample as sent',
    (name) => {
      const { days, slotPercent, volume } = CHARTS[name];
      const { container } = render(
        <VolumePane {...NO_SELECTION} slotPercent={slotPercent} days={days} volume={volume} />,
      );
      expect(
        all(container, '.chart-day').map(({ style, children }) => [
          style.left,
          style.width,
          children.length,
        ]),
      ).toEqual(days.map((d) => [`${d.xPercent}%`, `${slotPercent}%`, d.traded ? 1 : 0]));
      expect(all(container, '.chart-bar').map((bar) => bar.style.height)).toEqual(
        days.filter((d) => d.traded).map((d) => `${d.barHeightPercent}%`),
      );
      for (const row of ['TOP', 'BOTTOM'] as const) {
        const dates = all(container, `.chart-dates-wide .chart-date-${row.toLowerCase()}`);
        expect(dates.map((date) => date.style.left)).toEqual(
          days.filter((d) => d.labelRow === row).map((d) => `${d.xPercent}%`),
        );
      }
      expect(all(container, '.chart-dates-phone .chart-date')).toHaveLength(
        days.filter((d) => d.phoneLabel).length,
      );
    },
  );

  it('highlights bars above the cap and outlines those outside the range, each on its own', () => {
    const container = renderVolume([
      day('2026-12-21', { outsideRange: false }),
      day('2026-12-22', { aboveCap: true }),
      day('2026-12-23', { outsideRange: true }),
      day('2026-12-24', { aboveCap: true, outsideRange: true }),
    ]);
    expect(all(container, '.chart-bar').map((bar) => bar.className)).toEqual([
      'chart-bar',
      'chart-bar chart-bar-above',
      'chart-bar chart-bar-outside',
      'chart-bar chart-bar-above chart-bar-outside',
    ]);
  });

  it('labels three adjacent top days on three lines, in compact form', () => {
    const { days, volume } = CHARTS.everyDay;
    const labels = all(renderVolume(days, volume), '.chart-top');
    expect(labels.map((label) => [label.textContent, label.className, label.style.left])).toEqual([
      ['▲1.5K', 'chart-top chart-top-3 chart-align-middle', '61.36%'],
      ['▲12.3 lakh', 'chart-top chart-top-1 chart-align-middle', '62.88%'],
      ['▲22.3K', 'chart-top chart-top-2 chart-align-middle', '64.39%'],
    ]);
  });

  it('hides the top labels and both sets of dates from assistive technology, but not the title', () => {
    const { days, volume } = CHARTS.everyDay;
    const container = renderVolume(days, volume);
    const hidden = (selector: string) =>
      all(container, selector).map((element) => element.getAttribute('aria-hidden'));
    expect(hidden('.chart-top')).toEqual(['true', 'true', 'true']);
    expect(hidden('.chart-dates')).toEqual(['true', 'true']);
    expect(container.querySelector('figcaption')?.closest('[aria-hidden]')).toBeNull();
  });

  it('aligns a top label at either edge inwards, as the API says', () => {
    const container = renderVolume([
      day('2026-12-21', { topRank: 1, xPercent: 2, tooltipAlign: 'START' }),
      day('2026-12-24', { topRank: 2, xPercent: 98, tooltipAlign: 'END' }),
    ]);
    expect(all(container, '.chart-top').map((label) => label.className)).toEqual([
      'chart-top chart-top-1 chart-align-start',
      'chart-top chart-top-2 chart-align-end',
    ]);
  });

  it('marks the typical day, and writes it in the title in full', () => {
    const container = renderVolume([day('2026-12-21')], {
      cap: 114000,
      typical: { units: 1250, heightPercent: 8.5 },
    });
    expect(all(container, '.chart-typical').map((line) => line.style.bottom)).toEqual(['8.5%']);
    expect(texts(container, 'figcaption')).toEqual(['Bonds traded · typical day 1,250']);
  });

  it('says what the mark over a bar means only when a bar has one', () => {
    const typical = { units: 1250, heightPercent: 8.5 };
    const top = { ...day('2026-12-21'), aboveCap: true, topRank: 1 as const };
    expect(texts(renderVolume([top], { cap: 14000, typical }), 'figcaption')).toEqual([
      'Bonds traded · typical day 1,250 · blue bars cut short',
    ]);
  });

  it('leaves a null typical day out', () => {
    const container = renderVolume([], { cap: null, typical: null });
    expect(texts(container, 'figcaption')).toEqual(['Bonds traded']);
    expect(container.querySelector('.chart-typical')).toBeNull();
  });

  it('writes dates on the row labelRow names and months at the day or the right edge', () => {
    const container = renderVolume([
      day('2026-11-30', { xPercent: 10, labelRow: 'TOP', monthLabel: 'START' }),
      day('2026-12-01', { xPercent: 30, labelRow: 'BOTTOM', phoneLabel: true }),
      day('2026-12-02', { xPercent: 50, phoneMonthLabel: 'START' }),
      day('2026-12-24', { xPercent: 90, monthLabel: 'END' }),
    ]);
    const dates = all(container, '.chart-dates-wide .chart-date');
    expect(dates.map((date) => [date.textContent, date.className, date.style.left])).toEqual([
      ['30', 'chart-date chart-date-top', '10%'],
      ['1', 'chart-date chart-date-bottom', '30%'],
    ]);
    const months = all(container, '.chart-dates-wide .chart-month');
    expect(months.map(({ textContent, style }) => [textContent, style.left, style.right])).toEqual([
      ['Nov 2026', '10%', ''],
      ['Dec 2026', '', '0px'],
    ]);
  });

  it('writes only phoneLabel days, on one row, and phoneMonthLabel months for a phone', () => {
    const container = renderVolume([
      day('2026-11-30', { xPercent: 10, labelRow: 'TOP', monthLabel: 'START' }),
      day('2026-12-01', { xPercent: 30, labelRow: 'BOTTOM', phoneLabel: true }),
      day('2026-12-02', { xPercent: 50, phoneLabel: true, phoneMonthLabel: 'START' }),
      day('2026-12-24', { xPercent: 90, monthLabel: 'END', phoneMonthLabel: 'END' }),
    ]);
    const dates = all(container, '.chart-dates-phone .chart-date');
    expect(dates.map((date) => [date.textContent, date.className])).toEqual([
      ['1', 'chart-date chart-date-top'],
      ['2', 'chart-date chart-date-top'],
    ]);
    const months = all(container, '.chart-dates-phone .chart-month');
    expect(months.map(({ textContent, style }) => [textContent, style.left, style.right])).toEqual([
      ['Dec 2026', '50%', ''],
      ['Dec 2026', '', '0px'],
    ]);
  });
});
