// U-WEB-71 to U-WEB-73 (decision 0045): the trading chart's container. A day is chosen by pointer,
// press, focus and keyboard; the issuer scope, empty windows and failed calls have their own states;
// the periods, own dates and size range are sent with the other choices kept. The sentences are the
// domain's, compared by calling it (src/domain/tradingChart.test.ts checks their words).
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import everyDay from '../../tests/e2e/fixtures/volumes-every-day.json';
import highPrice from '../../tests/e2e/fixtures/volumes-6m-high-price.json';
import hiddenYield from '../../tests/e2e/fixtures/volumes-hidden-yield.json';
import issuer from '../../tests/e2e/fixtures/volumes-issuer-3m.json';
import noClose from '../../tests/e2e/fixtures/volumes-no-close.json';
import notTraded from '../../tests/e2e/fixtures/volumes-not-traded.json';
import sizeFilter from '../../tests/e2e/fixtures/volumes-size-filter.json';
import { DEFAULT_CHART } from '../domain/chartQuery';
import { dayName, dayReadout, dayTooltip, sizeFilterText } from '../domain/tradingChart';
import type { ChartDayView, TradingChartView, VolumesView } from '../domain/viewTypes';
import { TradingChart, type TradingChartProps } from './TradingChart';

/** captured are the pointer ids the browser has captured; jsdom has no pointer capture. */
const captured = new Set<number>();

beforeEach(() => {
  captured.clear();
  Object.assign(Element.prototype, {
    hasPointerCapture: (id: number) => captured.has(id),
    releasePointerCapture: (id: number) => captured.delete(id),
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Element.prototype, 'hasPointerCapture');
  Reflect.deleteProperty(Element.prototype, 'releasePointerCapture');
});

/** answerOf returns a fixture as the answer it is (make check-contracts checks its shape). */
function answerOf(fixture: unknown): VolumesView {
  return fixture as VolumesView;
}

/** chartOf returns an answer's chart, which the fixture must have. */
function chartOf(answer: VolumesView): TradingChartView {
  return required(answer.chart);
}

/** withDays returns an answer whose chart has `days` instead of its own. */
function withDays(answer: VolumesView, days: readonly ChartDayView[]): VolumesView {
  return { ...answer, chart: { ...chartOf(answer), days } };
}

/** required returns a value the test expects to exist, and fails the test when it does not. */
function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error('expected a value');
  }
  return value;
}

/** renderChart renders a loaded chart, then `props` over it, and returns the handlers. */
function renderChart(volumes: VolumesView | null, props: Partial<TradingChartProps> = {}) {
  const handlers = { onChange: vi.fn(), onRetry: vi.fn() };
  const all = {
    query: DEFAULT_CHART,
    status: 'loaded',
    volumes,
    issuerBondCount: 4,
    ...handlers,
    ...props,
  } as const;
  const { container, rerender } = render(<TradingChart {...all} />);
  return {
    ...handlers,
    container,
    /** update renders again with other props. */
    update: (next: Partial<TradingChartProps>) => {
      rerender(<TradingChart {...all} {...next} />);
    },
  };
}

/** columns returns the day buttons, in order. */
function columns(): HTMLElement[] {
  return within(screen.getByRole('group', { name: 'Days' })).getAllByRole('button');
}

/** column returns the day button at `index`, from the end when negative. */
function column(index: number): HTMLElement {
  return required(columns().at(index));
}

/** readout returns the readout line's text. */
function readout(container: HTMLElement): string | null {
  return required(container.querySelector('[aria-live="polite"]')).textContent;
}

describe('U-WEB-71: selecting a day', () => {
  const answer = answerOf(everyDay);
  const { days } = chartOf(answer);
  const dayAt = (index: number) => required(days.at(index));

  /** expectChosen checks every part that follows the chosen day. */
  function expectChosen(container: HTMLElement, day: ChartDayView): void {
    expect(readout(container)).toBe(dayReadout(day));
    const cursors = [...container.querySelectorAll<HTMLElement>('.chart-cursor')];
    expect(cursors.map((cursor) => cursor.style.left)).toEqual(
      Array.from({ length: 3 }, () => `${day.xPercent}%`),
    );
    expect(cursors.every((cursor) => cursor.getAttribute('aria-hidden') === 'true')).toBe(true);
    const tooltip = required(container.querySelector<HTMLElement>('.chart-tooltip'));
    const { date, main, details } = dayTooltip(day);
    expect(tooltip.textContent).toBe(`${date}${main}${details}`);
    expect(tooltip.getAttribute('aria-hidden')).toBe('true');
    expect(tooltip.style.left).toBe(`${day.xPercent}%`);
    expect(tooltip.style.bottom).toBe(`${day.barHeightPercent}%`);
    expect(tooltip.className).toContain(`chart-align-${day.tooltipAlign.toLowerCase()}`);
    expect(columns().filter((button) => button.tabIndex === 0)).toEqual([
      column(days.indexOf(day)),
    ]);
  }

  it('shows the latest day, with no cursor or tooltip, until a day is chosen', () => {
    const { container } = renderChart(answer);
    expect(readout(container)).toBe(dayReadout(dayAt(-1)));
    expect(container.querySelector('.chart-cursor, .chart-tooltip')).toBeNull();
    expect(columns().filter((button) => button.tabIndex === 0)).toEqual([column(-1)]);
  });

  it('names each column with its day’s readout', () => {
    renderChart(answer);
    expect(columns().map((button) => button.getAttribute('aria-label'))).toEqual(days.map(dayName));
  });

  it('chooses the day the pointer enters, and keeps it when the pointer leaves', () => {
    const { container } = renderChart(answer);
    fireEvent.pointerEnter(column(10));
    expectChosen(container, dayAt(10));
    fireEvent.pointerLeave(column(10));
    expectChosen(container, dayAt(10));
  });

  it('chooses the same day over the price and yield lines', () => {
    const { container } = renderChart(answer);
    for (const [pane, index] of [
      ['price', 5],
      ['yield', 40],
    ] as const) {
      const strips = container.querySelectorAll<HTMLElement>(`.chart-plot-${pane} .chart-strip`);
      expect([...strips].map(({ style }) => [style.left, style.width])).toEqual(
        columns().map(({ style }) => [style.left, style.width]),
      );
      fireEvent.pointerEnter(required(strips[index]));
      expectChosen(container, dayAt(index));
    }
  });

  it('chooses the pressed day and releases its capture, so a drag enters the next column', () => {
    const { container } = renderChart(answer);
    // The browser captures the pressed element, here the bar inside the column
    const bar = required(column(20).querySelector('.chart-bar'));
    captured.add(7);
    fireEvent(bar, pointerDown(7));
    expect(captured.size).toBe(0);
    expectChosen(container, dayAt(20));
    fireEvent.pointerEnter(column(21));
    expectChosen(container, dayAt(21));
  });

  it('releases nothing for a press the browser did not capture', () => {
    const { container } = renderChart(answer);
    captured.add(7);
    fireEvent(column(20), pointerDown(8));
    expect(captured).toEqual(new Set([7]));
    expectChosen(container, dayAt(20));
  });

  it('chooses the focused day, and moves with Left, Right, Home and End', () => {
    const { container } = renderChart(answer);
    column(-1).focus();
    for (const [key, index] of [
      ['ArrowLeft', -2],
      ['ArrowLeft', -3],
      ['ArrowRight', -2],
      ['Home', 0],
      ['ArrowLeft', 0],
      ['ArrowRight', 1],
      ['End', -1],
      ['ArrowRight', -1],
    ] as const) {
      // fireEvent returns false for a key the chart handled
      expect(fireEvent.keyDown(required(document.activeElement), { key }), key).toBe(false);
      expect(document.activeElement).toBe(column(index));
      expectChosen(container, dayAt(index));
    }
  });

  it('reaches every day of the longest window with the arrow keys', () => {
    // The volume pane alone, whose columns hold the focus, keeps 132 renders quick
    const long: VolumesView = { ...answerOf(highPrice), scope: 'ISSUER' };
    const { container } = renderChart(long);
    act(() => {
      column(0).focus();
    });
    const read = chartOf(long).days.map(() => {
      const text = readout(container);
      fireEvent.keyDown(required(document.activeElement), { key: 'ArrowRight' });
      return text;
    });
    expect(read).toEqual(chartOf(long).days.map(dayReadout));
  });

  it('leaves other keys, and the browser’s own shortcuts, alone', () => {
    renderChart(answer);
    column(5).focus();
    for (const init of [
      { key: 'ArrowDown' },
      { key: 'ArrowLeft', altKey: true },
      { key: 'ArrowLeft', metaKey: true },
      { key: 'Home', ctrlKey: true },
    ]) {
      expect(fireEvent.keyDown(column(5), init)).toBe(true);
      expect(document.activeElement).toBe(column(5));
    }
  });

  it('keeps the chosen day in the next answer that has it, else shows the latest', () => {
    const { container, update } = renderChart(answer);
    fireEvent.pointerEnter(column(-3));
    update({ volumes: withDays(answer, days.slice(-5)) });
    expect(readout(container)).toBe(dayReadout(dayAt(-3)));
    update({ volumes: withDays(answer, days.slice(-2)) });
    expect(readout(container)).toBe(dayReadout(dayAt(-1)));
    expect(container.querySelector('.chart-cursor, .chart-tooltip')).toBeNull();
  });

  it('adds the turnover to the readout only', () => {
    const { container } = renderChart(answer);
    fireEvent.pointerEnter(column(3));
    expect(readout(container)).toContain('turnover ₹');
    expect(container.querySelector('.chart-tooltip')?.textContent).not.toContain('turnover');
  });

  it('never shows a hidden yield as a number', () => {
    const hidden = answerOf(hiddenYield);
    const index = chartOf(hidden).days.findIndex((day) => day.ytm?.percent === null);
    const { container } = renderChart(hidden);
    fireEvent.pointerEnter(column(index));
    const texts = [
      readout(container),
      column(index).getAttribute('aria-label'),
      container.querySelector('.chart-tooltip')?.textContent,
    ];
    for (const text of texts) {
      expect(text).toContain('YTM not applicable');
      expect(text).not.toContain('%');
    }
  });

  it('leaves out a price, trades and turnover the API sent as null, never 0', () => {
    const day = { ...dayAt(0), units: 5, closePrice: null, numberOfTrades: null, turnover: null };
    const { container } = renderChart(withDays(answer, [{ ...day, ytm: null }]));
    fireEvent.pointerEnter(column(0));
    const tooltip = required(container.querySelector('.chart-tooltip')).textContent;
    for (const text of [readout(container), column(0).getAttribute('aria-label'), tooltip]) {
      expect(text).toContain('5 bonds traded');
      expect(text).not.toMatch(/₹|YTM|turnover|\b0\b|null|trades?$/);
    }
  });

  it('says "No trade" on a market day without one, and shows no bar', () => {
    const quiet = answerOf(hiddenYield);
    const index = chartOf(quiet).days.findIndex((day) => !day.traded);
    const { container } = renderChart(quiet);
    fireEvent.pointerEnter(column(index));
    expect(readout(container)).toMatch(/: No trade$/);
    expect(container.querySelector('.chart-tooltip strong')?.textContent).toBe('No trade');
    expect(column(index).childElementCount).toBe(0);
  });
});

/** pointerDown returns a press by pointer `pointerId`, which jsdom's event does not carry. */
function pointerDown(pointerId: number): Event {
  return Object.assign(new Event('pointerdown', { bubbles: true }), { pointerId });
}

describe('U-WEB-72: the issuer scope and the states', () => {
  it('has two tiles and the volume pane only for the issuer, as the answer says', () => {
    // The issuer's answer is still shown while the bond's loads
    const { container } = renderChart(answerOf(issuer), { status: 'loading' });
    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual([
      'Bonds traded',
      'Days traded',
    ]);
    expect(container.querySelectorAll('.chart-panes figure')).toHaveLength(1);
    expect(container.querySelector('.chart-plot-volume')).not.toBeNull();
    expect(container.querySelector('.chart-basis')).toBeNull();
    fireEvent.pointerEnter(column(1));
    expect(readout(container)).toBe(dayReadout(required(chartOf(answerOf(issuer)).days[1])));
  });

  it('has four tiles and three panes for a bond, in order, then its price basis and table', () => {
    const { container } = renderChart(answerOf(highPrice));
    expect(screen.getAllByRole('term')).toHaveLength(4);
    const titles = [...container.querySelectorAll('.chart-panes .chart-title')];
    expect(titles.map((title) => title.firstChild?.textContent)).toEqual([
      'Close price',
      'Yield to maturity',
      'Bonds traded',
    ]);
    const after = required(container.querySelector('.chart-panes')).nextElementSibling;
    expect(after?.className).toBe('chart-basis');
    expect(after?.nextElementSibling?.className).toBe('chart-table');
  });

  it('says so in the panes of a bond without a price, and still chooses its days', () => {
    const { container } = renderChart(answerOf(noClose));
    expect(screen.getByText('No price to show')).toBeTruthy();
    expect(screen.getByText('No yield to show')).toBeTruthy();
    fireEvent.pointerEnter(column(0));
    expect(container.querySelectorAll('.chart-cursor')).toHaveLength(1);
  });

  it('shows two tiles and no pane for a window without a trade', () => {
    const { container } = renderChart(answerOf(notTraded));
    expect(screen.getByText('No trade in this window')).toBeTruthy();
    expect(screen.getAllByRole('term')).toHaveLength(2);
    expect(container.querySelector('.chart-panes, .chart-readout')).toBeNull();
  });

  it('shows neither tiles nor panes without a market day, before saying there was no trade', () => {
    const { container } = renderChart(withDays(answerOf(notTraded), []));
    expect(screen.getByText('No BSE market day in this window')).toBeTruthy();
    expect(screen.queryByText('No trade in this window')).toBeNull();
    expect(container.querySelector('.chart-tiles, .chart-panes, .chart-readout')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows loading before the first answer, and keeps the last answer while another loads', () => {
    const { container, update } = renderChart(null, { status: 'loading' });
    expect(screen.getByRole('status').textContent).toBe('Loading the chart…');
    expect(container.firstElementChild?.getAttribute('aria-busy')).toBe('true');
    update({ status: 'loaded', volumes: answerOf(everyDay) });
    expect(screen.queryByRole('status')).toBeNull();
    expect(container.firstElementChild?.getAttribute('aria-busy')).toBe('false');
    update({ status: 'loading', volumes: answerOf(everyDay) });
    expect(columns()).toHaveLength(66);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    ['a failed call', 'error', null],
    ['an answer without a chart', 'loaded', { ...answerOf(everyDay), chart: null }],
  ] as const)('offers Try again after %s', (_name, status, volumes) => {
    const { container, onRetry, update } = renderChart(volumes, { status });
    expect(screen.getByRole('alert').textContent).toContain('The chart could not be loaded.');
    expect(container.querySelector('.chart-tiles, .chart-panes')).toBeNull();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    // The page stays where it is when the chart takes the focus
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    focus.mockRestore();
    expect(onRetry).toHaveBeenCalledOnce();
    // The button goes while the call runs, so focus is left on the chart, not on the page
    expect(document.activeElement).toBe(container.firstElementChild);
    update({ status: 'loading' });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Loading the chart…');
  });
});

describe('U-WEB-72: a failed call after an answer', () => {
  it('says so and offers Try again above the chart it keeps', () => {
    const { container, onRetry } = renderChart(answerOf(everyDay), { status: 'error' });
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('The chart could not be loaded.');
    expect(columns()).toHaveLength(66);
    const panes = required(container.querySelector('.chart-panes'));
    expect(alert.compareDocumentPosition(panes)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe('U-WEB-73: periods, whose trading and More filters', () => {
  /** periods returns the period buttons. */
  function periods(): HTMLElement[] {
    return within(screen.getByRole('group', { name: 'Period' })).getAllByRole('button');
  }

  it('offers 1W, 1M, 3M and 6M with 3M pressed, and no other window or bar length', () => {
    renderChart(answerOf(everyDay));
    expect(periods().map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([
      ['1W', 'false'],
      ['1M', 'false'],
      ['3M', 'true'],
      ['6M', 'false'],
    ]);
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByText(/12 months|weekly|monthly/i)).toBeNull();
  });

  it('sends a period with the other choices kept and the own dates cleared', () => {
    const query = { ...DEFAULT_CHART, scope: 'ISSUER', from: '2026-10-01', minUnits: '5' } as const;
    const { onChange } = renderChart(answerOf(everyDay), { query });
    // The reader's own dates replace the period, so none is pressed and 3M can be chosen again
    expect(periods().filter((b) => b.getAttribute('aria-pressed') === 'true')).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: '3M' }));
    expect(onChange.mock.calls).toEqual([[{ ...query, period: '3M', from: '', to: '' }]]);
  });

  it('presses no period with only an own end date', () => {
    renderChart(answerOf(everyDay), { query: { ...DEFAULT_CHART, to: '2026-10-01' } });
    expect(periods().filter((b) => b.getAttribute('aria-pressed') === 'true')).toEqual([]);
  });

  it('asks for nothing when the period shown is pressed again', () => {
    const { onChange } = renderChart(answerOf(everyDay));
    fireEvent.click(screen.getByRole('button', { name: '3M' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('sends whose trading, and names the issuer’s bonds as far as the page knows them', () => {
    const { onChange, update } = renderChart(answerOf(everyDay));
    const choice = screen.getByRole('group', { name: 'Whose trading' });
    fireEvent.click(within(choice).getByLabelText('All 4 of the issuer’s bonds'));
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_CHART, scope: 'ISSUER' });
    update({ issuerBondCount: 'all', query: { ...DEFAULT_CHART, scope: 'ISSUER' } });
    expect(screen.getByLabelText<HTMLInputElement>('All the issuer’s bonds').checked).toBe(true);
    fireEvent.click(screen.getByLabelText('This bond'));
    expect(onChange).toHaveBeenLastCalledWith(DEFAULT_CHART);
    update({ issuerBondCount: null });
    const none = screen.getByLabelText<HTMLInputElement>(/no issuer name on record/);
    expect(none.disabled).toBe(true);
  });

  it('holds the own dates and size range under More filters, closed at first', () => {
    const { onChange } = renderChart(answerOf(everyDay));
    const more = required(screen.getByText('More filters').closest('details'));
    expect(more.open).toBe(false);
    fireEvent.change(within(more).getByLabelText('From'), { target: { value: '2026-10-01' } });
    fireEvent.change(within(more).getByLabelText('At least'), { target: { value: '5' } });
    fireEvent.click(within(more).getByText('Apply'));
    expect(onChange).toHaveBeenCalledWith({
      ...DEFAULT_CHART,
      from: '2026-10-01',
      to: '',
      minUnits: '5',
      maxUnits: '',
    });
  });

  it('outlines the days outside the range, names them so and counts the others', () => {
    const answer = answerOf(sizeFilter);
    const { days, sizeFilter: counts } = chartOf(answer);
    const { container } = renderChart(answer);
    const outside = days.map((day) => day.outsideRange === true);
    expect(outside).toContain(true);
    expect(columns().map((c) => c.querySelector('.chart-bar-outside') !== null)).toEqual(outside);
    expect(
      columns().map((c) => c.getAttribute('aria-label')?.endsWith(', outside your range')),
    ).toEqual(outside);
    const line = container.querySelector('.chart-size-filter')?.textContent;
    expect(line).toBe(sizeFilterText(counts, answer.range));
    expect(line).toContain(`of ${required(counts).tradedDays} traded days`);
    cleanup();
    expect(
      renderChart(answerOf(everyDay)).container.querySelector('.chart-size-filter'),
    ).toBeNull();
  });
});
