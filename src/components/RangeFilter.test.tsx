// U-WEB-18 (ranges): paired range and number inputs on the 0.25 grid, the top value as no upper
// bound, the histogram bins and the unknown-count hint (LLD 4.2, AC-4).
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyFilters, type BoundRange, type RangeKind } from '../domain/filters';
import { histogramBars, type Histograms } from '../domain/histogram';
import { RangeFilter } from './RangeFilter';

afterEach(cleanup);

/** HISTOGRAMS hold 32 coupon bins of 0.5 % and 20 maturity bins of 6 months, the open bin last. */
const HISTOGRAMS: Histograms = {
  couponHistogram: {
    bins: Array.from({ length: 32 }, (_, i) => ({
      from: i / 2,
      to: i === 31 ? null : (i + 1) / 2,
      count: i,
    })),
    unknownCount: 1234,
  },
  maturityHistogram: {
    bins: Array.from({ length: 20 }, (_, i) => ({
      fromMonths: i * 6,
      toMonths: i === 19 ? null : (i + 1) * 6,
      count: i,
    })),
    unknownCount: 1,
    maturedCount: 0,
  },
};

/** LEGENDS name each kind's range as the rail does. */
const LEGENDS: Readonly<Record<RangeKind, string>> = {
  coupon: 'Coupon rate',
  maturityYears: 'Years to maturity',
};

/** renderRange renders one range with its histogram and returns the change spy. */
function renderRange(
  kind: RangeKind,
  value: BoundRange = emptyFilters()[kind],
  unknownCount: number | null = kind === 'coupon' ? 1234 : 1,
) {
  const onChange = vi.fn<(next: BoundRange) => void>();
  render(
    <RangeFilter
      kind={kind}
      legend={LEGENDS[kind]}
      unit={kind === 'coupon' ? '%' : ' yrs'}
      topic={kind === 'coupon' ? 'coupon' : 'timeToMaturity'}
      value={value}
      bars={unknownCount === null ? null : histogramBars(HISTOGRAMS, kind, value)}
      unknownCount={unknownCount}
      unknownNoun={kind === 'coupon' ? 'coupon' : 'maturity date'}
      onChange={onChange}
    />,
  );
  return onChange;
}

/** input returns a range's slider or number input at one end. */
function input(role: 'slider' | 'spinbutton', name: string): HTMLInputElement {
  return screen.getByRole(role, { name }) as HTMLInputElement;
}

/**
 * StatefulCoupon renders the coupon range holding its own value, as the app will, and reports every
 * range it is given to onChange.
 */
function StatefulCoupon({
  initial,
  onChange,
}: {
  readonly initial: BoundRange;
  readonly onChange: (next: BoundRange) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <RangeFilter
      kind="coupon"
      legend="Coupon rate"
      unit="%"
      topic="coupon"
      value={value}
      bars={null}
      unknownCount={null}
      unknownNoun="coupon"
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

describe('U-WEB-18 RangeFilter', () => {
  it('pairs a range and a number input at each end, on the 0.25 grid from 0 to the top', () => {
    for (const [kind, top] of [
      ['coupon', '16'],
      ['maturityYears', '10'],
    ] as const) {
      renderRange(kind);
      for (const end of ['minimum', 'maximum']) {
        for (const role of ['slider', 'spinbutton'] as const) {
          const element = input(role, `${LEGENDS[kind]} ${end}`);
          expect([element.min, element.max, element.step]).toEqual(['0', top, '0.25']);
        }
      }
      expect(input('spinbutton', `${LEGENDS[kind]} maximum`).value).toBe(top);
      cleanup();
    }
  });

  it('reads the top value as no upper bound', () => {
    renderRange('coupon', ['9', '16']);
    expect(input('slider', 'Coupon rate maximum').getAttribute('aria-valuetext')).toBe(
      '16% or more, no upper bound',
    );
    expect(screen.getByRole('status').textContent).toBe('9% and above');
    expect(input('slider', 'Coupon rate minimum').getAttribute('aria-valuetext')).toBe('9%');
    cleanup();

    renderRange('maturityYears', ['0', '1']);
    expect(input('slider', 'Years to maturity maximum').getAttribute('aria-valuetext')).toBe(
      '1 yrs',
    );
    expect(screen.getByRole('status').textContent).toBe('0 yrs to 1 yrs');
  });

  it('moves one end in 0.25 steps, and both ends when one passes the other', () => {
    const onChange = renderRange('coupon', ['8', '10']);

    fireEvent.change(input('slider', 'Coupon rate minimum'), { target: { value: '8.25' } });
    fireEvent.change(input('slider', 'Coupon rate minimum'), { target: { value: '12' } });
    fireEvent.change(input('slider', 'Coupon rate maximum'), { target: { value: '7.5' } });
    fireEvent.change(input('spinbutton', 'Coupon rate maximum'), { target: { value: '9.50' } });

    expect(onChange.mock.calls.map(([next]) => next)).toEqual([
      ['8.25', '10'],
      ['12', '12'],
      ['7.5', '7.5'],
      ['8', '9.5'],
    ]);
  });

  it('applies a typed maximum without touching the minimum while it is typed (review R1)', () => {
    const onChange = vi.fn<(next: BoundRange) => void>();
    render(<StatefulCoupon initial={['9', '16']} onChange={onChange} />);
    const max = input('spinbutton', 'Coupon rate maximum');

    fireEvent.change(max, { target: { value: '1' } });
    expect(onChange).not.toHaveBeenCalled();
    expect(max.value).toBe('1');
    expect(input('spinbutton', 'Coupon rate minimum').value).toBe('9');
    fireEvent.change(max, { target: { value: '12' } });
    fireEvent.blur(max);

    expect(onChange.mock.calls).toEqual([[['9', '12']]]);
    expect(input('spinbutton', 'Coupon rate minimum').value).toBe('9');
    expect(max.value).toBe('12');
  });

  it('commits a typed value that crosses the other end on blur, moving both ends', () => {
    const onChange = vi.fn<(next: BoundRange) => void>();
    render(<StatefulCoupon initial={['9', '16']} onChange={onChange} />);
    const max = input('spinbutton', 'Coupon rate maximum');

    fireEvent.change(max, { target: { value: '5' } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(max);

    expect(onChange.mock.calls).toEqual([[['5', '5']]]);
    expect(input('spinbutton', 'Coupon rate minimum').value).toBe('5');
    expect(max.value).toBe('5');
  });

  it('commits a crossing value on Enter, before blur, and ignores other keys (review R7)', () => {
    const onChange = renderRange('coupon', ['8', '10']);
    const min = input('spinbutton', 'Coupon rate minimum');

    fireEvent.change(min, { target: { value: '12' } });
    fireEvent.keyDown(min, { key: 'Tab' });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(min, { key: 'Enter' });
    expect(onChange.mock.calls).toEqual([[['12', '12']]]);
    fireEvent.blur(min);

    expect(onChange.mock.calls).toEqual([[['12', '12']]]);
  });

  it('applies a typed value equal to the other end at once, without blur (review R8)', () => {
    const onChange = vi.fn<(next: BoundRange) => void>();
    render(<StatefulCoupon initial={['9', '16']} onChange={onChange} />);
    const max = input('spinbutton', 'Coupon rate maximum');

    fireEvent.change(max, { target: { value: '9' } });

    expect(onChange.mock.calls).toEqual([[['9', '9']]]);
    expect(input('spinbutton', 'Coupon rate minimum').value).toBe('9');
    expect(max.value).toBe('9');
  });

  it('holds number input that is off the grid or out of range without applying it', () => {
    const onChange = renderRange('maturityYears');
    const max = input('spinbutton', 'Years to maturity maximum');

    fireEvent.change(max, { target: { value: '3.3' } });
    expect(max.value).toBe('3.3');
    fireEvent.change(max, { target: { value: '11' } });
    expect(max.value).toBe('11');
    fireEvent.blur(max);

    expect(onChange).not.toHaveBeenCalled();
    expect(max.value).toBe('10');
  });

  it('draws the histogram bins, marking those in range', () => {
    renderRange('coupon', ['15', '16']);

    const bars = within(screen.getByRole('list', { name: 'Bonds by coupon rate' })).getAllByRole(
      'listitem',
    );
    expect(bars).toHaveLength(32);
    expect(bars[30]?.textContent).toBe('15% to 15.5%: 30');
    expect(bars[31]?.textContent).toBe('15.5% and above: 31');
    expect(bars[31]?.style.getPropertyValue('--bar-height')).toBe('100%');
    expect(bars.filter((bar) => bar.className.includes('histogram-bar-in'))).toHaveLength(2);
    cleanup();

    renderRange('maturityYears');
    const maturity = within(
      screen.getByRole('list', { name: 'Bonds by years to maturity' }),
    ).getAllByRole('listitem');
    expect(maturity).toHaveLength(20);
    expect(maturity[19]?.textContent).toBe('9.5 yrs and above: 19');
  });

  it('shows only the unknown count while the range is the whole range', () => {
    renderRange('coupon');
    expect(screen.getByText('1,234 bonds have no coupon on record.')).toBeTruthy();
    cleanup();

    renderRange('maturityYears');
    expect(screen.getByText('1 bond has no maturity date on record.')).toBeTruthy();
  });

  it('says the unknown bonds are hidden while the range is active', () => {
    renderRange('coupon', ['8', '16']);
    expect(
      screen.getByText('1,234 bonds have no coupon on record and are hidden while this is set.'),
    ).toBeTruthy();
    cleanup();

    renderRange('maturityYears', ['0', '1']);
    expect(
      screen.getByText('1 bond has no maturity date on record and is hidden while this is set.'),
    ).toBeTruthy();
  });

  it('shows no hint at zero and no histogram or hint before facets', () => {
    renderRange('coupon', ['8', '16'], 0);
    expect(screen.queryByText(/on record/)).toBeNull();
    cleanup();

    renderRange('coupon', ['8', '16'], null);
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.queryByText(/on record/)).toBeNull();
  });

  it('puts the info button beside the legend', () => {
    renderRange('coupon');

    const fieldset = screen.getByRole('group', { name: 'Coupon rate' });
    expect(within(fieldset).getByRole('button', { name: 'About Coupon' })).toBeTruthy();
  });
});
