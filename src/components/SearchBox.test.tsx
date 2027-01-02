// U-WEB-18 (search box): free text of at most 64 characters, up to six issuer suggestions that
// contain the text, and picking one adds it to the issuer filter and clears the text (LLD 4.2).
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  emptyFilters,
  MAX_ISSUERS,
  MAX_SEARCH_LENGTH,
  type ScreenerFilters,
} from '../domain/filters';
import type { FacetsView } from '../domain/viewTypes';
import { MAX_SUGGESTIONS, SearchBox } from './SearchBox';

afterEach(cleanup);

/** ISSUERS are eight finance issuers and one bank, in the facets' order. */
const ISSUERS: FacetsView['issuers'] = [
  ...Array.from({ length: 8 }, (_, i) => ({ name: `Finance Co ${i}`, count: i + 1 })),
  { name: 'HDFC Bank Limited', count: 1 },
];

/** renderBox renders the search box and returns the change spy. */
function renderBox(filters: ScreenerFilters, issuers: FacetsView['issuers'] | null = ISSUERS) {
  const onChange = vi.fn<(next: ScreenerFilters) => void>();
  render(<SearchBox filters={filters} issuers={issuers} onChange={onChange} />);
  return onChange;
}

/** input returns the search input. */
function input(): HTMLInputElement {
  return screen.getByRole('searchbox', {
    name: 'Search bond name, issuer, ISIN or BSE code',
  }) as HTMLInputElement;
}

describe('U-WEB-18 SearchBox', () => {
  it(`passes text up to ${MAX_SEARCH_LENGTH} characters and refuses more`, () => {
    const onChange = renderBox(emptyFilters());

    expect(input().maxLength).toBe(64);
    expect(input().placeholder).toBe('Search bond name, issuer, ISIN or BSE code');
    fireEvent.change(input(), { target: { value: 'b'.repeat(MAX_SEARCH_LENGTH) } });
    fireEvent.change(input(), { target: { value: 'b'.repeat(MAX_SEARCH_LENGTH + 1) } });

    expect(onChange.mock.calls.map(([next]) => next.q)).toEqual(['b'.repeat(MAX_SEARCH_LENGTH)]);
  });

  it(`suggests at most ${MAX_SUGGESTIONS} unselected issuers that contain the text, ignoring case`, () => {
    renderBox({ ...emptyFilters(), q: '  FINANCE ', issuers: ['Finance Co 0'] });

    const names = within(screen.getByRole('list', { name: 'Issuer suggestions' }))
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(MAX_SUGGESTIONS).toBe(6);
    expect(names).toEqual([
      'Finance Co 1 2 bonds',
      'Finance Co 2 3 bonds',
      'Finance Co 3 4 bonds',
      'Finance Co 4 5 bonds',
      'Finance Co 5 6 bonds',
      'Finance Co 6 7 bonds',
    ]);
  });

  it('adds a picked issuer and clears the text', () => {
    const onChange = renderBox({ ...emptyFilters(), q: 'hdfc', issuers: ['Finance Co 0'] });

    fireEvent.click(screen.getByRole('button', { name: 'HDFC Bank Limited 1 bond' }));

    expect(onChange.mock.calls[0]?.[0]).toEqual({
      ...emptyFilters(),
      q: '',
      issuers: ['Finance Co 0', 'HDFC Bank Limited'],
    });
  });

  it('lists no suggestions for empty text, no match or no facets', () => {
    renderBox({ ...emptyFilters(), q: '   ' });
    expect(screen.queryByRole('list')).toBeNull();
    cleanup();
    renderBox({ ...emptyFilters(), q: 'zzz' });
    expect(screen.queryByRole('list')).toBeNull();
    cleanup();
    renderBox({ ...emptyFilters(), q: 'bank' }, null);
    expect(screen.queryByRole('list')).toBeNull();
  });

  it(`disables suggestions, and says why, once ${MAX_ISSUERS} issuers are selected`, () => {
    const names = Array.from({ length: MAX_ISSUERS }, (_, i) => `Other ${i}`);
    const onChange = renderBox({ ...emptyFilters(), q: 'bank', issuers: names });

    const suggestion = screen.getByRole('button', { name: 'HDFC Bank Limited 1 bond' });
    expect(suggestion.hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('At most 20 issuers can be selected.')).toBeDefined();
    fireEvent.click(suggestion);
    expect(onChange).not.toHaveBeenCalled();
  });
});
