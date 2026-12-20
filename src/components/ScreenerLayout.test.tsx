// U-WEB-20 (layout): the rail beside the results, or at 900 px or less behind a Filters button that
// opens a modal bottom drawer trapping focus and closing by Esc, its close button and "Show N bonds",
// and the footer's "Not investment advice." (LLD 4.2, AC-19, AC-20). The palettes, reduced motion
// and the fonts are checked in scripts/styles.test.mjs.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FilterDrawer, showLabel } from './FilterDrawer';
import { GLOSSARY_BUTTON_LABEL } from './Glossary';
import {
  CARDS_MEDIA_QUERY,
  DRAWER_MEDIA_QUERY,
  Footer,
  ScreenerLayout,
  StartNote,
  type ScreenerLayoutProps,
} from './ScreenerLayout';

afterEach(cleanup);

/** RAIL stands for the filter rail: a heading, a control and an info button that handles Esc. */
const RAIL = (
  <div>
    <h3>Coupon</h3>
    <input aria-label="Coupon rate minimum" type="number" />
    <button
      type="button"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
        }
      }}
    >
      About coupon
    </button>
  </div>
);

/** renderLayout renders the layout with stand-in parts and returns its rerender function. */
function renderLayout(props: Partial<ScreenerLayoutProps> = {}) {
  const all: ScreenerLayoutProps = {
    narrow: false,
    filtersHidden: false,
    matching: 12345,
    header: <p>Header</p>,
    toolbar: <p>Toolbar</p>,
    rail: RAIL,
    results: <p>Results</p>,
    ...props,
  };
  const { rerender } = render(<ScreenerLayout {...all} />);
  return (next: Partial<ScreenerLayoutProps>) => {
    rerender(<ScreenerLayout {...all} {...next} />);
  };
}

/** openDrawer clicks the Filters button and returns the open drawer. */
function openDrawer(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  return screen.getByRole('dialog', { name: 'Filters' });
}

describe('ScreenerLayout', () => {
  it('names the drawer breakpoint at 900 px and the card breakpoint at 700 px', () => {
    expect(DRAWER_MEDIA_QUERY).toBe('(max-width: 900px)');
    expect(CARDS_MEDIA_QUERY).toBe('(max-width: 700px)');
  });

  it('shows the rail beside the results when wide, with no Filters button', () => {
    renderLayout();
    const aside = screen.getByRole('complementary', { name: 'Filters' });
    expect(within(aside).getByRole('spinbutton', { name: 'Coupon rate minimum' })).toBeTruthy();
    expect(within(screen.getByRole('main')).getByText('Results')).toBeTruthy();
    expect(screen.getByRole('banner').textContent).toBe(
      'Bond ScreenerNew to bonds? Learn the terms',
    );
    expect(screen.getByRole('main').textContent).toBe('HeaderToolbarResults');
    expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
  });

  it('leaves the rail out while filters are hidden', () => {
    renderLayout({ filtersHidden: true });
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(screen.queryByRole('spinbutton')).toBeNull();
  });

  it('replaces the rail with a closed Filters button when narrow', () => {
    renderLayout({ narrow: true });
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    const button = screen.getByRole('button', { name: 'Filters' });
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('opens the rail in a modal drawer, makes the page inert and focuses the first control', () => {
    renderLayout({ narrow: true });
    const drawer = openDrawer();
    expect(drawer.getAttribute('aria-modal')).toBe('true');
    expect(within(drawer).getByRole('spinbutton', { name: 'Coupon rate minimum' })).toBeTruthy();
    expect(document.activeElement).toBe(
      within(drawer).getByRole('button', { name: 'Close filters' }),
    );
    const page = document.querySelector('.screener-page');
    expect(page?.hasAttribute('inert')).toBe(true);
    expect(page?.contains(drawer)).toBe(false);
    const button = screen.getByRole('button', { name: 'Filters', hidden: true });
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it.each([
    [
      'its close button',
      (drawer: HTMLElement) =>
        fireEvent.click(within(drawer).getByRole('button', { name: 'Close filters' })),
    ],
    [
      '"Show N bonds"',
      (drawer: HTMLElement) =>
        fireEvent.click(within(drawer).getByRole('button', { name: 'Show 12,345 bonds' })),
    ],
    [
      'Esc',
      (drawer: HTMLElement) =>
        fireEvent.keyDown(within(drawer).getByRole('spinbutton'), { key: 'Escape' }),
    ],
  ])('closes the drawer by %s and returns focus to the Filters button', (_name, close) => {
    renderLayout({ narrow: true });
    close(openDrawer());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelector('.screener-page')?.hasAttribute('inert')).toBe(false);
    const button = screen.getByRole('button', { name: 'Filters' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
  });

  it('closes the drawer when the page widens, and keeps it closed when it narrows again', () => {
    const rerender = renderLayout({ narrow: true });
    openDrawer();
    rerender({ narrow: false });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('complementary', { name: 'Filters' })).toBeTruthy();
    expect(document.querySelector('.screener-page')?.hasAttribute('inert')).toBe(false);
    rerender({ narrow: true });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('moves focus to the rail when the page widens while focus is in the drawer', () => {
    const rerender = renderLayout({ narrow: true });
    const drawer = openDrawer();
    within(drawer).getByRole('spinbutton').focus();
    rerender({ narrow: false });
    const aside = screen.getByRole('complementary', { name: 'Filters' });
    expect(aside.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(aside);
  });

  it('leaves focus outside the drawer where it is when the page widens', () => {
    const outside = document.createElement('button');
    document.body.append(outside);
    const rerender = renderLayout({ narrow: true });
    openDrawer();
    outside.focus();
    rerender({ narrow: false });
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it('moves no focus when the page widens with the drawer closed', () => {
    const rerender = renderLayout({ narrow: true });
    rerender({ narrow: false });
    expect(document.activeElement).toBe(document.body);
  });

  it('leaves focus alone when the page widens while filters are hidden', () => {
    const rerender = renderLayout({ narrow: true, filtersHidden: true });
    openDrawer();
    rerender({ narrow: false, filtersHidden: true });
    expect(document.activeElement).toBe(document.body);
  });

  it('moves no focus when it first renders narrow', () => {
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();
    renderLayout({ narrow: true });
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it('keeps focus on a drawer control when the match count changes', () => {
    const rerender = renderLayout({ narrow: true });
    const drawer = openDrawer();
    const coupon = within(drawer).getByRole('spinbutton');
    coupon.focus();
    rerender({ narrow: true, matching: 7 });
    expect(within(drawer).getByRole('button', { name: 'Show 7 bonds' })).toBeTruthy();
    expect(document.activeElement).toBe(coupon);
  });

  it('ends the page with the footer', () => {
    renderLayout();
    const footer = screen.getByRole('contentinfo');
    expect(footer.textContent).toContain('Not investment advice.');
  });
});

describe('FilterDrawer', () => {
  /** renderDrawer renders an open drawer with a spy for onClose and returns the spy and drawer. */
  function renderDrawer(matching: number | null = 2) {
    const onClose = vi.fn<() => void>();
    render(
      <FilterDrawer matching={matching} onClose={onClose}>
        {RAIL}
      </FilterDrawer>,
    );
    return { onClose, drawer: screen.getByRole('dialog', { name: 'Filters' }) };
  }

  it('names "Show N bonds" from the match count, singular for one and plain before facets load', () => {
    expect(showLabel(12345)).toBe('Show 12,345 bonds');
    expect(showLabel(1)).toBe('Show 1 bond');
    expect(showLabel(0)).toBe('Show 0 bonds');
    expect(showLabel(null)).toBe('Show bonds');
  });

  it('wraps Tab and Shift+Tab inside the drawer, default-prevented only at the ends', () => {
    renderDrawer();
    const close = screen.getByRole('button', { name: 'Close filters' });
    const coupon = screen.getByRole('spinbutton');
    const show = screen.getByRole('button', { name: 'Show 2 bonds' });
    show.focus();
    expect(fireEvent.keyDown(show, { key: 'Tab' })).toBe(false);
    expect(document.activeElement).toBe(close);
    expect(fireEvent.keyDown(close, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(document.activeElement).toBe(show);
    coupon.focus();
    expect(fireEvent.keyDown(coupon, { key: 'Tab' })).toBe(true);
    expect(fireEvent.keyDown(coupon, { key: 'Tab', shiftKey: true })).toBe(true);
    expect(document.activeElement).toBe(coupon);
  });

  it('closes on Esc and marks it handled', () => {
    const { onClose } = renderDrawer();
    expect(fireEvent.keyDown(screen.getByRole('spinbutton'), { key: 'Escape' })).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ignores an Esc a control inside already handled, such as an info popover', () => {
    const { onClose } = renderDrawer();
    fireEvent.keyDown(screen.getByRole('button', { name: 'About coupon' }), { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('ignores other keys', () => {
    const { onClose } = renderDrawer();
    expect(fireEvent.keyDown(screen.getByRole('spinbutton'), { key: 'Enter' })).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('calls onClose from its close button and from "Show bonds" before facets load', () => {
    const { onClose } = renderDrawer(null);
    fireEvent.click(screen.getByRole('button', { name: 'Close filters' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show bonds' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('Footer', () => {
  it('says "Not investment advice." with the risk and data note, naming no data source', () => {
    render(<Footer />);
    const text = screen.getByRole('contentinfo').textContent;
    expect(text).toBe(
      'Not investment advice. Ratings are the opinions of rating agencies. Prices and volumes are shown as recorded and may be incomplete or out of date. Bonds carry risk, including the loss of some or all of your money. Check current prices and the offer documents, and speak to a SEBI-registered adviser if you are unsure.',
    );
    expect(text).not.toMatch(/NSDL|BSE|NSE|exchange records/);
  });
});

describe('StartNote (decision 0003, 0010)', () => {
  it('says one bond is enough to start, with the title in bold, and closes by its button', () => {
    const onDismiss = vi.fn();
    render(<StartNote onDismiss={onDismiss} />);
    expect(screen.getByText('Start with 1 bond.').tagName).toBe('STRONG');
    expect(screen.getByRole('note', { name: 'Tip' }).textContent).toBe(
      'Start with 1 bond. Most bonds listed here can be bought one at a time on the exchange.',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss tip' }));

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe('U-WEB-22 glossary in the layout (decision 0003)', () => {
  it('shows the title with the glossary button, opens it modally over an inert page, and returns focus on close', () => {
    renderLayout();
    expect(screen.getByRole('heading', { level: 1, name: 'Bond Screener' })).toBeTruthy();
    const button = screen.getByRole('button', { name: GLOSSARY_BUTTON_LABEL });
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    expect(button.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(button);
    const dialog = screen.getByRole('dialog', { name: 'Bond terms in plain words' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(document.querySelector('.screener-page')?.hasAttribute('inert')).toBe(true);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Close' }));

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelector('.screener-page')?.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(button);
  });
});
