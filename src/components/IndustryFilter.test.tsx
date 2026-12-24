// U-WEB-40: the industry filter's rows, counts, "Not known", unlisted selections and 20-value cap.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IndustryFilter, type IndustryFilterProps } from './IndustryFilter';

afterEach(cleanup);

/** INDUSTRIES are two facet rows, in the API's order. */
const INDUSTRIES = [
  { name: 'Power Generation', count: 32 },
  { name: 'Housing Finance Company', count: 0 },
];

/** renderFilter renders the filter and returns its two spies. */
function renderFilter(props: Partial<IndustryFilterProps> = {}) {
  const onToggle = vi.fn<(name: string) => void>();
  const onNotKnownChange = vi.fn<(notKnown: boolean) => void>();
  render(
    <IndustryFilter
      industries={INDUSTRIES}
      notKnownCount={12}
      selected={[]}
      notKnown={false}
      onToggle={onToggle}
      onNotKnownChange={onNotKnownChange}
      {...props}
    />,
  );
  return { onToggle, onNotKnownChange };
}

/** texts returns every chip's text, in order. */
function texts(): (string | null)[] {
  return screen.getAllByRole('button').map((chip) => chip.textContent);
}

describe('U-WEB-40 IndustryFilter', () => {
  it('lists the industries, "Not known", then selections the facets lack', () => {
    renderFilter({ selected: ['Cement'] });

    expect(texts()).toEqual([
      'Power Generation 32',
      'Housing Finance Company 0',
      'Not known 12',
      'Cement',
    ]);
    expect(screen.getByRole('button', { name: 'Cement' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('toggles an industry and "Not known"', () => {
    const spies = renderFilter({ notKnown: true });

    fireEvent.click(screen.getByRole('button', { name: 'Power Generation 32' }));
    fireEvent.click(screen.getByRole('button', { name: 'Not known 12' }));

    expect(spies.onToggle.mock.calls).toEqual([['Power Generation']]);
    expect(spies.onNotKnownChange.mock.calls).toEqual([[false]]);
  });

  it('disables the other industries at 20, but not "Not known"', () => {
    renderFilter({ selected: Array.from({ length: 20 }, (_, i) => `I${i}`) });

    expect(screen.getByText('At most 20 industries can be selected.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Power Generation 32' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.getByRole('button', { name: 'I0' })).toHaveProperty('disabled', false);
    expect(screen.getByRole('button', { name: 'Not known 12' })).toHaveProperty('disabled', false);
  });

  it('shows "Not known" without a count before the facets load', () => {
    renderFilter({ industries: null, notKnownCount: undefined });

    expect(texts()).toEqual(['Not known']);
  });
});
