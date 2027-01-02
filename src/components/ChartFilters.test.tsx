// U-WEB-35: the chart's own dates and volume range (decision 0016) are sent as typed on Apply.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChartQuery } from '../domain/chartQuery';
import { ChartFilters, ORDER_HINT, UNREADABLE_HINT } from './ChartFilters';

afterEach(cleanup);

const QUERY: ChartQuery = { scope: 'BOND', period: '3M', bucket: 'DAY' };

/** typed fills the four boxes and presses Apply. */
function typed(from: string, to: string, min: string, max: string) {
  for (const [label, value] of [
    ['From', from],
    ['To', to],
    ['At least', min],
    ['At most', max],
  ] as const) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
}

describe('ChartFilters', () => {
  it('names the two pairs without the old chart’s "Over" and bars', () => {
    render(<ChartFilters query={QUERY} onChange={vi.fn()} />);
    expect(screen.getAllByRole('group').map((group) => group.firstChild?.textContent)).toEqual([
      'Your own dates (instead of a period)',
      'Bonds traded in a day',
    ]);
  });

  it('sends the entries as typed, and Clear goes back to the period', () => {
    const onChange = vi.fn<(query: ChartQuery) => void>();
    render(<ChartFilters query={QUERY} onChange={onChange} />);

    typed('2026-10-01', '2026-10-31', '5', '500');
    expect(onChange).toHaveBeenLastCalledWith({
      ...QUERY,
      from: '2026-10-01',
      to: '2026-10-31',
      minUnits: '5',
      maxUnits: '500',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenLastCalledWith(QUERY);
    expect(screen.getByLabelText<HTMLInputElement>('From').value).toBe('');
  });

  it('follows the dates that were sent', () => {
    const { rerender } = render(
      <ChartFilters query={{ ...QUERY, from: '2026-10-01' }} onChange={vi.fn()} />,
    );
    rerender(<ChartFilters query={QUERY} onChange={vi.fn()} />);
    expect(screen.getByLabelText<HTMLInputElement>('From').value).toBe('');
  });

  it('refuses a half-typed entry without a call', () => {
    const onChange = vi.fn();
    render(<ChartFilters query={QUERY} onChange={onChange} />);
    Object.defineProperty(screen.getByLabelText('From'), 'validity', {
      value: { badInput: true, rangeOverflow: false },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    expect(screen.getByRole('alert').textContent).toBe(UNREADABLE_HINT);
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([
    ['2026-10-31', '2026-10-01', '', '', ORDER_HINT],
    ['', '', '50', '5', ORDER_HINT],
    ['', '', '1.5', '', 'Enter whole numbers of bonds.'],
  ])('refuses %s %s %s %s without a call', (from, to, min, max, hint) => {
    const onChange = vi.fn();
    render(<ChartFilters query={QUERY} onChange={onChange} />);

    typed(from, to, min, max);

    expect(screen.getByRole('alert').textContent).toBe(hint);
    expect(onChange).not.toHaveBeenCalled();
  });
});
