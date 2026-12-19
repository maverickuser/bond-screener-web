// U-WEB-09: the results header shows the match count, "% rated A or better" from the facets totals
// (none when nothing matches) and the issuer count; presets, removable tags and Clear all (LLD 4.2,
// AC-6, AC-9).
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyFilters, type ScreenerFilters } from '../domain/filters';
import { presetFilters } from '../domain/presets';
import type { FacetsView } from '../domain/viewTypes';
import { ResultsHeader } from './ResultsHeader';

afterEach(cleanup);

/** facetsWith returns a facets response with the given totals and nothing else. */
function facetsWith(totals: FacetsView['totals']): FacetsView {
  return {
    latestTradeDate: '2026-11-27',
    asOfDate: '2026-11-28',
    latestTradeAgeDays: 1,
    stale: false,
    totals,
    groups: {
      ratingGrade: [],
      ratingAgency: [],
      issuerType: [],
      security: [],
      seniority: [],
      interestFrequency: [],
      structure: [],
    },
    issuers: [{ name: 'HDFC Bank Limited', count: 3 }],
    couponHistogram: { bins: [], unknownCount: 0 },
    priceHistogram: { bins: [], unknownCount: 0 },
    creditEnhancedCount: 0,
    maturityHistogram: { bins: [], unknownCount: 0, maturedCount: 0 },
  };
}

/** renderHeader renders the header and returns the change spy. */
function renderHeader(filters: ScreenerFilters, facets: FacetsView | null) {
  const onChange = vi.fn<(next: ScreenerFilters) => void>();
  render(<ResultsHeader filters={filters} facets={facets} onChange={onChange} />);
  return onChange;
}

/** summary returns the match summary's text. */
function summary(): string {
  return document.querySelector('.match-summary')?.textContent ?? '';
}

describe('U-WEB-09 ResultsHeader', () => {
  it('shows the match count, the rounded share rated A or better and the issuer count', () => {
    renderHeader(
      emptyFilters(),
      facetsWith({ matching: 12345, ratedAOrBetter: 8642, issuers: 412 }),
    );

    expect(document.querySelector('.match-count')?.textContent).toBe('12,345 bonds match');
    expect(document.querySelector('.match-rated')?.textContent).toBe('70% rated A or better');
    expect(document.querySelector('.match-issuers')?.textContent).toBe('412 issuers');
    expect(summary()).toBe('12,345 bonds match · 70% rated A or better · 412 issuers');
    const dots = [...document.querySelectorAll('.match-separator')];
    expect(dots.map((dot) => [dot.textContent, dot.getAttribute('aria-hidden')])).toEqual([
      ['·', 'true'],
      ['·', 'true'],
    ]);
  });

  it('leaves the percentage out when nothing matches', () => {
    renderHeader(emptyFilters(), facetsWith({ matching: 0, ratedAOrBetter: 0, issuers: 0 }));

    expect(document.querySelector('.match-rated')).toBeNull();
    expect(summary()).toBe('0 bonds match · 0 issuers');
  });

  it('uses the singular for one bond and one issuer', () => {
    renderHeader(emptyFilters(), facetsWith({ matching: 1, ratedAOrBetter: 1, issuers: 1 }));

    expect(summary()).toBe('1 bond match · 100% rated A or better · 1 issuer');
  });

  it('shows no summary before the first facets response, but keeps the live region', () => {
    const { rerender } = render(
      <ResultsHeader filters={emptyFilters()} facets={null} onChange={vi.fn()} />,
    );
    const live = document.querySelector('.match-summary');

    expect(live?.getAttribute('aria-live')).toBe('polite');
    expect(live?.textContent).toBe('');
    rerender(
      <ResultsHeader
        filters={emptyFilters()}
        facets={facetsWith({ matching: 2, ratedAOrBetter: 1, issuers: 1 })}
        onChange={vi.fn()}
      />,
    );
    expect(document.querySelector('.match-summary')).toBe(live);
    expect(summary()).toBe('2 bonds match · 50% rated A or better · 1 issuer');
  });

  it('presses the active preset and applies or clears a preset on click (AC-6)', () => {
    const onChange = renderHeader(presetFilters('paysMonthly'), null);
    const presets = within(screen.getByRole('group', { name: 'Presets' }));
    const monthly = presets.getByRole('button', { name: 'Pays monthly' });
    const withinYear = presets.getByRole('button', { name: 'Matures within 1 year' });

    expect(monthly.getAttribute('aria-pressed')).toBe('true');
    expect(withinYear.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(monthly);
    fireEvent.click(withinYear);

    expect(onChange.mock.calls).toEqual([
      [emptyFilters()],
      [presetFilters('maturesWithinOneYear')],
    ]);
  });

  it('removes one tag at a time and clears every filter with Clear all (AC-9)', () => {
    const filters: ScreenerFilters = {
      ...emptyFilters(),
      ratingGrades: ['AA'],
      coupon: ['9', '16'],
      q: 'hdfc',
    };
    const onChange = renderHeader(filters, null);
    const tags = within(screen.getByRole('list', { name: 'Active filters' }));

    expect(tags.getAllByRole('listitem').map((item) => item.firstChild?.textContent)).toEqual([
      'Rating AA',
      'Coupon ≥ 9%',
      'Search: hdfc',
    ]);
    fireEvent.click(tags.getByRole('button', { name: 'Remove Coupon ≥ 9%' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));

    expect(onChange.mock.calls).toEqual([
      [{ ...filters, coupon: emptyFilters().coupon }],
      [emptyFilters()],
    ]);
  });

  it('shows neither tags nor Clear all while no filter is set', () => {
    renderHeader(emptyFilters(), null);

    expect(screen.queryByRole('list', { name: 'Active filters' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Clear all' })).toBeNull();
  });

  it('places the search box, which suggests the facets issuers', () => {
    const onChange = renderHeader(
      { ...emptyFilters(), q: 'hdfc' },
      facetsWith({ matching: 3, ratedAOrBetter: 3, issuers: 1 }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'HDFC Bank Limited 3 bonds' }));

    expect(onChange.mock.calls).toEqual([[{ ...emptyFilters(), issuers: ['HDFC Bank Limited'] }]]);
  });
});
