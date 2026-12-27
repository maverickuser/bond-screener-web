// U-WEB-09 (toolbar): the sort select with seven options, the group, compact and hide filters toggles,
// and the columns menu with the three sets and per-column checkboxes, trapping focus while open
// (LLD 4.2, AC-10, AC-11, AC-12).
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COLUMN_SET_COLUMNS, type ColumnId } from '../domain/columns';
import type { ScreenerSort } from '../domain/sort';
import { ColumnsMenu } from './ColumnsMenu';
import { Toolbar, type ToolbarProps } from './Toolbar';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** renderToolbar renders the toolbar with spies for every callback and returns the spies. */
function renderToolbar(state: Partial<ToolbarProps> = {}) {
  const spies = {
    onSortChange: vi.fn<(sort: ScreenerSort) => void>(),
    onGroupedChange: vi.fn<(grouped: boolean) => void>(),
    onCompactChange: vi.fn<(compact: boolean) => void>(),
    onFiltersHiddenChange: vi.fn<(hidden: boolean) => void>(),
    onColumnsChange: vi.fn<(columns: readonly ColumnId[]) => void>(),
  };
  render(
    <Toolbar
      sort={{ key: 'rating' }}
      grouped={false}
      compact
      filtersHidden={false}
      columns={COLUMN_SET_COLUMNS.essentials}
      {...spies}
      {...state}
    />,
  );
  return spies;
}

/**
 * StatefulMenu renders the columns menu holding its own selection, as the app will, after a button
 * that stands for the rest of the page.
 */
function StatefulMenu({ initial }: { readonly initial: readonly ColumnId[] }) {
  const [columns, setColumns] = useState(initial);
  return (
    <>
      <button type="button">Elsewhere</button>
      <ColumnsMenu columns={columns} onChange={setColumns} />
    </>
  );
}

/** openMenu clicks the Columns button and returns the open popup. */
function openMenu(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
  return screen.getByRole('dialog', { name: 'Columns' });
}

/** checked returns the names of the checked column checkboxes. */
function checked(menu: HTMLElement): string[] {
  return within(menu)
    .getAllByRole('checkbox')
    .filter((box) => (box as HTMLInputElement).checked)
    .map((box) => box.parentElement?.textContent ?? '');
}

describe('U-WEB-09 Toolbar', () => {
  it('offers seven sort options and sends the chosen key with its default order (AC-10)', () => {
    const props = renderToolbar({ sort: { key: 'coupon', order: 'desc' } });
    const select = screen.getByRole('combobox', { name: 'Sort by' }) as HTMLSelectElement;

    expect(Array.from(select.options).map((option) => option.text)).toEqual([
      'Rating best first',
      'Coupon high to low',
      'Maturity soonest',
      'Price in ₹ low to high',
      'Issuer A to Z',
      'Traded volume high to low',
      'YTM high to low',
    ]);
    expect(select.value).toBe('coupon');
    fireEvent.change(select, { target: { value: 'volume' } });
    fireEvent.change(select, { target: { value: 'unknown' } });

    expect(props.onSortChange.mock.calls).toEqual([[{ key: 'volume' }]]);
  });

  it('shows a reversed order as an extra selected option, so re-choosing the default sends it', () => {
    const props = renderToolbar({ sort: { key: 'coupon', order: 'asc' } });
    const select = screen.getByRole('combobox', { name: 'Sort by' }) as HTMLSelectElement;

    expect(Array.from(select.options).map((option) => option.text)).toEqual([
      'Rating best first',
      'Coupon high to low',
      'Coupon low to high',
      'Maturity soonest',
      'Price in ₹ low to high',
      'Issuer A to Z',
      'Traded volume high to low',
      'YTM high to low',
    ]);
    expect(select.selectedOptions[0]?.text).toBe('Coupon low to high');
    fireEvent.change(select, { target: { value: 'coupon' } });
    fireEvent.change(select, { target: { value: 'coupon-reversed' } });

    expect(props.onSortChange.mock.calls).toEqual([[{ key: 'coupon' }]]);
  });

  it('sends another key with its default order while a header has reversed the sort (review R2)', () => {
    const props = renderToolbar({ sort: { key: 'coupon', order: 'asc' } });

    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
      target: { value: 'rating' },
    });

    expect(props.onSortChange.mock.calls).toEqual([[{ key: 'rating' }]]);
  });

  it('shows the reversed default sort, and no extra option for an explicit default order', () => {
    renderToolbar({ sort: { key: 'rating', order: 'desc' } });
    const select = screen.getByRole('combobox', { name: 'Sort by' }) as HTMLSelectElement;

    expect(select.selectedOptions[0]?.text).toBe('Rating worst first');
    cleanup();
    renderToolbar({ sort: { key: 'rating', order: 'asc' } });
    const again = screen.getByRole('combobox', { name: 'Sort by' }) as HTMLSelectElement;
    expect(again.options).toHaveLength(7);
    expect(again.selectedOptions[0]?.text).toBe('Rating best first');
  });

  it('reports the opposite state of each toggle (AC-11, AC-12)', () => {
    const props = renderToolbar();
    const group = screen.getByRole('button', { name: 'Group by issuer' });
    const compact = screen.getByRole('button', { name: 'Compact rows' });
    const hide = screen.getByRole('button', { name: 'Hide filters' });

    expect([group, compact, hide].map((b) => b.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    fireEvent.click(group);
    fireEvent.click(compact);
    fireEvent.click(hide);

    expect(props.onGroupedChange.mock.calls).toEqual([[true]]);
    expect(props.onCompactChange.mock.calls).toEqual([[false]]);
    expect(props.onFiltersHiddenChange.mock.calls).toEqual([[true]]);
  });

  it('passes column changes from its columns menu', () => {
    const props = renderToolbar();

    fireEvent.click(within(openMenu()).getByRole('button', { name: 'Income' }));

    expect(props.onColumnsChange.mock.calls).toEqual([[COLUMN_SET_COLUMNS.income]]);
  });
});

describe('U-WEB-09 ColumnsMenu', () => {
  it('opens a modal popup and focuses its first control', () => {
    render(<StatefulMenu initial={COLUMN_SET_COLUMNS.essentials} />);
    const button = screen.getByRole('button', { name: 'Columns' });

    expect(button.getAttribute('aria-expanded')).toBe('false');
    const menu = openMenu();

    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.getAttribute('aria-controls')).toBe(menu.id);
    expect(menu.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(within(menu).getByRole('button', { name: 'Essentials' }));
  });

  it('applies a column set and presses the set the shown columns match (AC-12)', () => {
    render(<StatefulMenu initial={COLUMN_SET_COLUMNS.essentials} />);
    const menu = openMenu();
    const sets = within(within(menu).getByRole('group', { name: 'Column sets' }));

    /** pressed returns the names of the pressed sets. */
    const pressed = () =>
      sets
        .getAllByRole('button')
        .filter((b) => b.getAttribute('aria-pressed') === 'true')
        .map((b) => b.textContent);
    expect(pressed()).toEqual(['Essentials']);
    fireEvent.click(sets.getByRole('button', { name: 'Risk' }));

    expect(pressed()).toEqual(['Risk']);
    expect(checked(menu)).toEqual([
      'Bond',
      'YTM',
      'Rating',
      'Coupon · pays',
      'Matures',
      'Price · face value',
      'Traded volume',
      'Security',
      'Rated on · outlook',
      'Issuer type',
    ]);
  });

  it('toggles one column per checkbox, keeps Bond, and presses no set for a custom choice', () => {
    render(<StatefulMenu initial={COLUMN_SET_COLUMNS.essentials} />);
    const menu = openMenu();
    const bond = within(menu).getByRole('checkbox', { name: 'Bond' }) as HTMLInputElement;

    expect(bond.checked).toBe(true);
    expect(bond.disabled).toBe(true);
    fireEvent.click(within(menu).getByRole('checkbox', { name: 'Rating' }));
    fireEvent.click(within(menu).getByRole('checkbox', { name: 'Issuer type' }));

    expect(checked(menu)).toEqual([
      'Bond',
      'YTM',
      'Coupon · pays',
      'Matures',
      'Price · face value',
      'Traded volume',
      'Issuer type',
    ]);
    expect(within(menu).queryAllByRole('button', { pressed: true })).toEqual([]);
  });

  it('wraps Tab and Shift+Tab inside the popup', () => {
    render(<StatefulMenu initial={COLUMN_SET_COLUMNS.essentials} />);
    const menu = openMenu();
    const first = within(menu).getByRole('button', { name: 'Essentials' });
    const done = within(menu).getByRole('button', { name: 'Done' });
    const rating = within(menu).getByRole('checkbox', { name: 'Rating' });

    done.focus();
    expect(fireEvent.keyDown(done, { key: 'Tab' })).toBe(false);
    expect(document.activeElement).toBe(first);
    expect(fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(document.activeElement).toBe(done);
    rating.focus();
    expect(fireEvent.keyDown(rating, { key: 'Tab' })).toBe(true);
    expect(fireEvent.keyDown(rating, { key: 'Tab', shiftKey: true })).toBe(true);
    expect(fireEvent.keyDown(rating, { key: 'a' })).toBe(true);
    expect(document.activeElement).toBe(rating);
  });

  it('closes on Esc and on Done, returning focus to the Columns button', () => {
    render(<StatefulMenu initial={COLUMN_SET_COLUMNS.essentials} />);
    const button = screen.getByRole('button', { name: 'Columns' });

    expect(
      fireEvent.keyDown(within(openMenu()).getByRole('checkbox', { name: 'Rating' }), {
        key: 'Escape',
      }),
    ).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
    fireEvent.click(within(openMenu()).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('stays open on an Esc a control inside already handled', () => {
    render(<StatefulMenu initial={COLUMN_SET_COLUMNS.essentials} />);
    const rating = within(openMenu()).getByRole('checkbox', { name: 'Rating' });
    rating.addEventListener('keydown', (event) => {
      event.preventDefault();
    });

    fireEvent.keyDown(rating, { key: 'Escape' });

    expect(screen.getByRole('dialog', { name: 'Columns' })).toBeTruthy();
  });

  it('closes on its button and on a click outside, but not on a click inside', () => {
    const added = vi.spyOn(document, 'addEventListener');
    const removed = vi.spyOn(document, 'removeEventListener');
    render(<StatefulMenu initial={COLUMN_SET_COLUMNS.essentials} />);
    const button = screen.getByRole('button', { name: 'Columns' });
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });

    openMenu();
    fireEvent.click(button);
    expect(screen.queryByRole('dialog')).toBeNull();
    const menu = openMenu();
    fireEvent.click(within(menu).getByRole('group', { name: 'Column sets' }));
    expect(screen.getByRole('dialog', { name: 'Columns' })).toBe(menu);
    elsewhere.focus();
    fireEvent.click(elsewhere);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(elsewhere);
    const listeners = added.mock.calls.filter(([type]) => type === 'click').map(([, fn]) => fn);
    expect(listeners).toHaveLength(2);
    for (const listener of listeners) {
      expect(removed).toHaveBeenCalledWith('click', listener);
    }
  });
});

describe('U-WEB-67 Toolbar View control on phones (decision 0043)', () => {
  it('folds the toggles, columns and extras behind "View", without "Hide filters"', () => {
    renderToolbar({ compactView: true, viewExtras: <span>Traded volume period</span> });
    const view = screen.getByRole('button', { name: 'View' });
    expect(view.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('button', { name: 'Group by issuer' })).toBeNull();

    fireEvent.click(view);
    expect(view.getAttribute('aria-expanded')).toBe('true');
    for (const name of ['Group by issuer', 'Compact rows', 'Columns']) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
    expect(screen.queryByRole('button', { name: 'Hide filters' })).toBeNull();
    expect(screen.getByText('Traded volume period')).toBeTruthy();

    fireEvent.keyDown(screen.getByRole('button', { name: 'Compact rows' }), { key: 'Enter' });
    expect(view.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Compact rows' }), { key: 'Escape' });
    expect(view.getAttribute('aria-expanded')).toBe('false');
    expect(view.ownerDocument.activeElement).toBe(view);
  });
});
