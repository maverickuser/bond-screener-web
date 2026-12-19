// U-WEB-10 (banner), U-WEB-11 (empty state) and U-WEB-04 (list area states): the stale banner with
// date and age, the empty state's suggestions and Clear all filters, and the list area's
// "Busy, retrying" and error states with Retry, or Clear filters for a 400 (AC-14 to AC-16).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyFilters, type ScreenerFilters } from '../domain/filters';
import type { FacetsView } from '../domain/viewTypes';
import { EmptyState, ListStatus, StaleBanner, type ListStatusProps } from './ResultStates';

afterEach(cleanup);

/** FACETS has rating grades summing to 1,234 and a coupon histogram summing to 1. */
const FACETS: FacetsView = {
  latestTradeDate: '2026-11-27',
  asOfDate: '2026-11-30',
  latestTradeAgeDays: 3,
  stale: false,
  totals: { matching: 0, ratedAOrBetter: 0, issuers: 0 },
  groups: {
    ratingGrade: [
      { value: 'AAA', count: 1200 },
      { value: 'AA', count: 34 },
    ],
    ratingAgency: [],
    issuerType: [],
    security: [],
    seniority: [],
    interestFrequency: [],
    structure: [],
  },
  issuers: [],
  couponHistogram: { bins: [{ from: 9, to: null, count: 1 }], unknownCount: 0 },
  priceHistogram: { bins: [], unknownCount: 0 },
  creditEnhancedCount: 0,
  maturityHistogram: { bins: [], unknownCount: 0, maturedCount: 0 },
};

describe('U-WEB-10 StaleBanner (AC-14, decision 0010)', () => {
  /** renderBanner renders the banner for 23 Nov 2026 at a time, with a dismissal spy. */
  function renderBanner(now: string, dismissedFor: string | null = null) {
    const onDismiss = vi.fn<(date: string) => void>();
    const view = render(
      <StaleBanner
        latestTradeDate="2026-11-23"
        now={new Date(now)}
        dismissedFor={dismissedFor}
        onDismiss={onDismiss}
      />,
    );
    return { onDismiss, ...view };
  }

  it('shows the date and age on one line when the latest trade is 8 days old in Asia/Kolkata', () => {
    renderBanner('2026-11-30T18:30:00Z');

    const note = screen.getByRole('note', { name: 'Data age' });
    expect(note.textContent).toBe(
      'Prices as of 23 Nov 2026, the latest trade on record (8 days ago).',
    );
    expect(note.className).toBe('notice notice-warn');
  });

  it('passes its date to onDismiss when its close button is pressed', () => {
    const { onDismiss } = renderBanner('2026-11-30T18:30:00Z');

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss data age' }));

    expect(onDismiss).toHaveBeenCalledWith('2026-11-23');
  });

  it('shows nothing at 7 days, for a null date, or when this date was dismissed, but shows a newer date', () => {
    const { rerender } = renderBanner('2026-11-30T18:29:59Z');
    expect(screen.queryByRole('note')).toBeNull();

    const props = { now: new Date('2026-11-30T18:30:00Z'), onDismiss: vi.fn() };
    rerender(<StaleBanner latestTradeDate={null} dismissedFor={null} {...props} />);
    expect(screen.queryByRole('note')).toBeNull();
    rerender(<StaleBanner latestTradeDate="2026-11-23" dismissedFor="2026-11-23" {...props} />);
    expect(screen.queryByRole('note')).toBeNull();
    rerender(<StaleBanner latestTradeDate="2026-11-23" dismissedFor="2026-11-01" {...props} />);
    expect(screen.getByRole('note')).toBeTruthy();
  });
});

describe('U-WEB-11 EmptyState (AC-15)', () => {
  /** renderEmpty renders the empty state and returns the change spy. */
  function renderEmpty(filters: ScreenerFilters, facets: FacetsView | null) {
    const onChange = vi.fn<(next: ScreenerFilters) => void>();
    render(<EmptyState filters={filters} facets={facets} onChange={onChange} />);
    return onChange;
  }

  it('offers each suggestion as a button that removes its filter, highest first', () => {
    const filters: ScreenerFilters = {
      ...emptyFilters(),
      ratingGrades: ['AA'],
      coupon: ['9', '16'],
      q: 'bank',
    };
    const onChange = renderEmpty(filters, FACETS);

    expect(screen.getByRole('heading').textContent).toBe('No bonds match all of these');
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Remove ‘Rating AA’ → 1,234 bonds',
      'Remove ‘Coupon ≥ 9%’ → 1 bond',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove ‘Coupon ≥ 9%’ → 1 bond' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...filters, coupon: ['0', '16'] });
  });

  it('offers only Clear all filters when every suggestion is 0 (review R1)', () => {
    const zero: FacetsView = {
      ...FACETS,
      groups: { ...FACETS.groups, ratingGrade: [{ value: 'AA', count: 0 }] },
    };
    const onChange = renderEmpty({ ...emptyFilters(), ratingGrades: ['AA'] }, zero);

    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Clear all filters',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));
    expect(onChange).toHaveBeenLastCalledWith(emptyFilters());
  });

  it('offers Clear all filters, and no suggestions before facets load', () => {
    const onChange = renderEmpty({ ...emptyFilters(), ratingGrades: ['AA'] }, null);

    expect(screen.queryByRole('list')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));
    expect(onChange).toHaveBeenLastCalledWith(emptyFilters());
  });
});

describe('U-WEB-04 ListStatus (AC-16)', () => {
  /** renderStatus renders the list status and returns the two action spies. */
  function renderStatus(props: Pick<ListStatusProps, 'status' | 'retrying' | 'error'>) {
    const spies = { onRetry: vi.fn<() => void>(), onClearFilters: vi.fn<() => void>() };
    const view = render(<ListStatus {...props} {...spies} />);
    return { ...spies, container: view.container };
  }

  it('shows "Busy, retrying" while a busy call is retried, and nothing for a network retry', () => {
    renderStatus({ status: 'loading', retrying: 'busy', error: null });
    expect(screen.getByRole('status').textContent).toBe('Busy, retrying');
    cleanup();

    const network = renderStatus({ status: 'loading', retrying: 'network', error: null });
    expect(network.container.textContent).toBe('');
    cleanup();

    const loaded = renderStatus({ status: 'loaded', retrying: null, error: null });
    expect(loaded.container.textContent).toBe('');
  });

  it.each([
    { kind: 'server', status: 500 },
    { kind: 'client', status: 403 },
    { kind: 'throttled', status: 429 },
    { kind: 'timeout' },
    { kind: 'unexpected' },
  ])('shows the error with Retry after a $kind failure', (error) => {
    const spies = renderStatus({ status: 'error', retrying: null, error });

    expect(screen.getByRole('alert').textContent).toBe('Could not load the bonds.Retry');
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(spies.onRetry).toHaveBeenCalledTimes(1);
    expect(spies.onClearFilters).not.toHaveBeenCalled();
  });

  it('offers Clear filters instead of Retry for a 400', () => {
    const spies = renderStatus({
      status: 'error',
      retrying: null,
      error: { kind: 'client', status: 400 },
    });

    expect(screen.getByRole('alert').textContent).toBe(
      'The screener cannot apply this combination of filters.Clear filters',
    );
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(spies.onClearFilters).toHaveBeenCalledTimes(1);
    expect(spies.onRetry).not.toHaveBeenCalled();
  });
});
