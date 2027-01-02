// U-WEB-26: the liquidity chart (decision 0007) sets each bar's height and the band's two lines
// from the API's percentages, names every bar with its days and units, sends each choice, and shows
// the loading, empty and error states. U-WEB-31 (decision 0012): the statistics paragraph follows
// the figure with the API's statistics, and is left out without bars.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CHART } from '../domain/chartQuery';
import type { VolumesView } from '../domain/viewTypes';
import { LiquidityChart, type LiquidityChartProps } from './LiquidityChart';

afterEach(() => {
  cleanup();
});

const VOLUMES: VolumesView = {
  latestTradeDate: '2026-11-27',
  asOfDate: '2026-11-28',
  scope: 'ISSUER',
  period: '1M',
  bucket: 'WEEK',
  firstDay: '2026-10-28',
  lastDay: '2026-11-27',
  bondCount: 3,
  totalUnits: 1250,
  bars: [
    {
      firstDay: '2026-11-02',
      lastDay: '2026-11-06',
      units: 1000,
      heightPercent: 100,
      inRange: null,
    },
    { firstDay: '2026-11-27', lastDay: '2026-11-27', units: 250, heightPercent: 25, inRange: null },
  ],
  band: { low: 250, high: 1000, lowPercent: 25, highPercent: 100 },
  range: null,
  statistics: {
    firstTradedDay: '2026-11-02',
    marketDays: 20,
    daysTraded: 2,
    longestNoTradeDays: 18,
    lastTradedDay: '2026-11-27',
  },
  chart: null,
};

/** required returns a value the test expects to exist, and fails the test when it does not. */
function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error('expected a value');
  }
  return value;
}

/** renderChart renders a loaded chart, then `props` over it, and returns the handlers. */
function renderChart(props: Partial<LiquidityChartProps> = {}) {
  const handlers = { onChange: vi.fn(), onRetry: vi.fn() };
  const { container } = render(
    <LiquidityChart
      query={DEFAULT_CHART}
      status="loaded"
      volumes={VOLUMES}
      issuerBondCount={3}
      {...handlers}
      {...props}
    />,
  );
  return { ...handlers, container };
}

describe('U-WEB-31: the liquidity statistics under the chart (decision 0012)', () => {
  it('follows the figure with the statistics as sent', () => {
    const { container } = renderChart();
    const statistics = required(container.querySelector('.liquidity-statistics'));
    expect(statistics.previousElementSibling?.tagName).toBe('FIGURE');
    expect(statistics.textContent).toBe(
      "Since the first trade of any of the issuer's bonds in this window on 2 Nov 2026, one or more of them traded on 2 of 20 BSE market days. Longest stretch without a trade: 18 market days. Last trade: 27 Nov 2026.",
    );
  });

  it('says the bond did not trade when the API sent no first traded day', () => {
    const statistics = {
      firstTradedDay: null,
      marketDays: 20,
      daysTraded: 0,
      longestNoTradeDays: 20,
      lastTradedDay: null,
    };
    const { container } = renderChart({ volumes: { ...VOLUMES, scope: 'BOND', statistics } });
    expect(container.querySelector('.liquidity-statistics')?.textContent).toBe(
      'Not traded on any of the 20 BSE market days in this window.',
    );
  });

  it('has no statistics paragraph without bars or before the first answer', () => {
    const { container } = renderChart({ volumes: { ...VOLUMES, bars: [] } });
    expect(container.querySelector('.liquidity-statistics')).toBeNull();
    cleanup();
    const loading = renderChart({ volumes: null, status: 'loading' });
    expect(loading.container.querySelector('.liquidity-statistics')).toBeNull();
  });
});

describe('U-WEB-26: the liquidity chart (decision 0007)', () => {
  it('draws each bar at the API’s height and names its days and units', () => {
    renderChart();
    const bars = screen.getAllByRole('listitem');
    expect(bars.map((bar) => bar.style.getPropertyValue('--bar-height'))).toEqual(['100%', '25%']);
    expect(bars.map((bar) => bar.getAttribute('aria-label'))).toEqual([
      '2 Nov 2026 to 6 Nov 2026: 1,000 traded',
      '27 Nov 2026: 250 traded',
    ]);
    expect(screen.getByRole('figure').querySelector('figcaption')?.textContent).toBe(
      'All 3 of the issuer’s bonds: 1,250 traded on BSE from 28 Oct 2026 to 27 Nov 2026, in weekly bars.',
    );
  });

  it('draws the band’s two lines at the API’s percentages and states its range', () => {
    const { container } = renderChart();
    const lines = [...container.querySelectorAll<HTMLElement>('.liquidity-band')];
    expect(lines.map((line) => line.style.getPropertyValue('--band-at'))).toEqual(['25%', '100%']);
    expect(screen.getByText(/usual range/).textContent).toBe(
      'Dashed lines: the usual range, 250 to 1,000 per bar (the middle half of the bars).',
    );
  });

  it('shows no band without one, and says when the window has no market day', () => {
    const { container } = renderChart({ volumes: { ...VOLUMES, scope: 'BOND', band: null } });
    expect(container.querySelector('.liquidity-band')).toBeNull();
    expect(screen.queryByText(/usual range/)).toBeNull();
    expect(screen.getByRole('figure').querySelector('figcaption')?.textContent).toContain(
      'This bond: 1,250 traded',
    );
    cleanup();
    renderChart({ volumes: { ...VOLUMES, bars: [], band: null } });
    expect(screen.getByText('No BSE market day in this window')).toBeTruthy();
  });

  it('sends each choice with the others kept', () => {
    const { onChange } = renderChart();
    fireEvent.click(screen.getByLabelText('All 3 of the issuer’s bonds'));
    fireEvent.change(screen.getByLabelText('Over'), { target: { value: '12M' } });
    fireEvent.change(screen.getByLabelText('Bars'), { target: { value: 'MONTH' } });
    expect(onChange.mock.calls.map(([query]) => query)).toEqual([
      { scope: 'ISSUER', period: '3M', bucket: 'DAY' },
      { scope: 'BOND', period: '12M', bucket: 'DAY', from: '', to: '' },
      { scope: 'BOND', period: '3M', bucket: 'MONTH' },
    ]);
    cleanup();
    const again = renderChart({ query: { ...DEFAULT_CHART, scope: 'ISSUER' } });
    fireEvent.click(screen.getByLabelText('This bond'));
    expect(again.onChange).toHaveBeenCalledWith(DEFAULT_CHART);
  });

  it('ignores a value no option offers', () => {
    const { onChange } = renderChart();
    const over = screen.getByLabelText('Over');
    const bars = screen.getByLabelText('Bars');
    over.appendChild(new Option('x', '7M'));
    bars.appendChild(new Option('x', 'YEAR'));
    fireEvent.change(over, { target: { value: '7M' } });
    fireEvent.change(bars, { target: { value: 'YEAR' } });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('offers the issuer’s bonds only with an issuer name', () => {
    renderChart({ issuerBondCount: null });
    const issuer = screen.getByLabelText('All the issuer’s bonds (no issuer name on record)');
    expect((issuer as HTMLInputElement).disabled).toBe(true);
  });

  it('shows loading before the first answer and a failure with Try again', () => {
    const { container } = renderChart({ status: 'loading', volumes: null });
    expect(screen.getByRole('status').textContent).toBe('Loading the chart…');
    expect(container.querySelector('.liquidity')?.getAttribute('aria-busy')).toBe('true');
    cleanup();
    const { onRetry } = renderChart({ status: 'error', volumes: null });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('The chart could not be loaded.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe('U-WEB-35: the reader’s volume range on the chart (decision 0016)', () => {
  const marked = (min: number | null, max: number | null): VolumesView => ({
    ...VOLUMES,
    period: null,
    bars: VOLUMES.bars.map((bar, index) => ({ ...bar, inRange: index === 0 })),
    range: { min, max, barsInRange: 1, barCount: 2 },
  });

  it.each<[number | null, number | null, string]>([
    [100, 2000, '100 to 2,000'],
    [100, null, 'at least 100'],
    [null, 2000, 'at most 2,000'],
  ])('fades the bars the API marks outside %s to %s', (min, max, words) => {
    const { container } = renderChart({ volumes: marked(min, max) });
    expect(container.querySelector('.liquidity-range-note')?.textContent).toBe(
      `Bars with trades, ${words}: 1 of 2. Other bars, those without a trade included, are outlined.`,
    );
    const bars = container.querySelectorAll('.liquidity-bar');
    expect(bars[0]?.getAttribute('aria-label')).toContain(', in your range');
    expect(bars[1]?.getAttribute('aria-label')).toContain(', outside your range');
    expect(bars[1]?.classList.contains('liquidity-bar-out')).toBe(true);
    expect(screen.getByRole('table', { hidden: true }).textContent).toContain('In your range');
  });
});

describe('U-WEB-35: a period replaces the reader’s own dates', () => {
  it('shows the dates as their own choice and clears them when a period is picked', () => {
    const query = { ...DEFAULT_CHART, from: '2026-10-01', to: '' };
    const { onChange } = renderChart({ query });
    const over = screen.getByLabelText<HTMLSelectElement>('Over');
    expect(over.value).toBe('');

    fireEvent.change(over, { target: { value: '1M' } });

    expect(onChange).toHaveBeenCalledWith({ ...query, period: '1M', from: '', to: '' });
  });
});
