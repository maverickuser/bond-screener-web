// U-WEB-14 (list): sortable headers with aria-sort and the period select, bond rows whose first-cell
// button (or a click on the row) opens their detail, issuer group rows that expand, cards with labelled fields, and the
// infinite-scroll sentinel (LLD 4.2, AC-3, AC-10 to AC-13, AC-19).
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COLUMN_SET_COLUMNS } from '../domain/columns';
import { YIELD_REASONS } from '../domain/enums';
import type { ScreenerSort } from '../domain/sort';
import type { BondPageView, BondView, IssuerGroupView, RatingView } from '../domain/viewTypes';
import type { VolumePeriod } from '../domain/volumePeriod';
import {
  ResultsTable,
  SENTINEL_MARGIN,
  type ObserverFactory,
  type ResultsTableProps,
} from './ResultsTable';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const CRISIL_AAA: RatingView = {
  grade: 'AAA',
  notch: 'AAA',
  text: null,
  agency: 'CRISIL',
  agencyName: 'CRISIL',
  ratingDate: '2026-06-08',
  outlook: 'Stable',
};

/** bond returns a bond row with the given ISIN and overrides. */
function bond(isin: string, overrides: Partial<BondView> = {}): BondView {
  return {
    isin,
    issuerName: `Issuer ${isin}`,
    bseScripCode: null,
    rating: CRISIL_AAA,
    ratings: [CRISIL_AAA],
    couponRate: { value: 9, unit: 'PERCENT' },
    incomePerLakhFaceValuePerYear: 9000,
    interestFrequency: 'YEARLY',
    structure: 'REGULAR',
    redemptionDate: '2027-11-30',
    timeToMaturity: { value: 1, unit: 'YEARS' },
    matured: false,
    lastTrade: { tradeDate: '2026-11-27', closePrice: 1000, faceValue: 1000, tradedVolume: 3 },
    tradedVolume: 40,
    backing: 'SECURED',
    repaymentPriority: 'SENIOR',
    issuerType: 'NON_PSU',
    defaultOnRecord: false,
    creditEnhanced: false,
    scheduleNote: null,
    noYieldReason: null,
    ytm: { value: 0.0769, percent: 7.69, reason: null },
    bseShortName: null,
    industry: null,
    taxTreatment: 'NOT_KNOWN',
    sharesListed: 'NOT_KNOWN',
    ...overrides,
  };
}

/** group returns an issuer group row with the given key and overrides. */
function group(groupKey: string, overrides: Partial<IssuerGroupView> = {}): IssuerGroupView {
  return {
    groupKey,
    issuerName: `Group ${groupKey}`,
    bondCount: 3,
    bestRating: { grade: 'AAA', notch: 'AAA' },
    worstRating: { grade: 'A', notch: 'A-' },
    couponRange: { min: { value: 8, unit: 'PERCENT' }, max: { value: 9.5, unit: 'PERCENT' } },
    maturityRange: { earliest: '2027-01-15', latest: '2030-03-31' },
    tradedVolume: 500,
    issuerType: 'NON_PSU',
    defaultOnRecordCount: 0,
    bond: null,
    ...overrides,
  };
}

/** page returns a list page of bonds, or of groups when `groups` is given. */
function page(
  items: readonly BondView[],
  groups: readonly IssuerGroupView[] | null = null,
  nextToken: string | null = null,
): BondPageView {
  return {
    latestTradeDate: '2026-11-27',
    asOfDate: '2026-11-30',
    latestTradeAgeDays: 3,
    stale: false,
    volumePeriod: '1M',
    items,
    groups,
    nextToken,
  };
}

/** IDLE is the state of a group or list with no next-page call. */
const IDLE = { status: 'idle', retrying: null } as const;

/** FakeObserver records what the sentinel asked for and lets a test report intersections. */
class FakeObserver {
  static created: FakeObserver[] = [];
  readonly targets: Element[] = [];
  disconnected = false;
  constructor(
    readonly onChange: Parameters<ObserverFactory>[0],
    readonly options: Parameters<ObserverFactory>[1],
  ) {
    FakeObserver.created.push(this);
  }
  observe(target: Element): void {
    this.targets.push(target);
  }
  disconnect(): void {
    this.disconnected = true;
  }
}

/** fakeFactory creates FakeObservers. */
const fakeFactory: ObserverFactory = (onChange, options) => new FakeObserver(onChange, options);

/** renderTable renders the table with spies for every callback and returns the spies and rerender. */
function renderTable(props: Partial<ResultsTableProps> = {}) {
  const spies = {
    onSortChange: vi.fn<(sort: ScreenerSort) => void>(),
    onVolumePeriodChange: vi.fn<(period: VolumePeriod) => void>(),
    onExpandGroup: vi.fn<(key: string) => void>(),
    onCollapseGroup: vi.fn<(key: string) => void>(),
    onLoadMore: vi.fn<() => void>(),
    onLoadMoreInGroup: vi.fn<(key: string) => void>(),
  };
  const all: ResultsTableProps = {
    page: page([bond('INE000000001'), bond('INE000000002')]),
    columns: COLUMN_SET_COLUMNS.essentials,
    layout: 'table',
    compact: false,
    sort: { key: 'rating' },
    volumePeriod: '1M',
    groups: {},
    paging: { status: 'idle', retrying: null },
    createObserver: fakeFactory,
    ...spies,
    ...props,
  };
  const view = render(<ResultsTable {...all} />);
  return {
    ...spies,
    rerender: (next: Partial<ResultsTableProps>) => {
      view.rerender(<ResultsTable {...all} {...next} />);
    },
  };
}

/** header returns the column header whose text starts with `name`. */
function header(name: string): HTMLElement {
  const found = screen
    .getAllByRole('columnheader')
    .find((cell) => cell.textContent?.startsWith(name) === true);
  if (found === undefined) {
    throw new Error(`no header ${name}`);
  }
  return found;
}

/** rowOf returns the bond or group row whose text contains `text`. */
function rowOf(text: string): HTMLElement {
  const found = screen
    .getAllByRole('row')
    .find(
      (row) =>
        /\b(bond|group)-row\b/.test(row.className) && row.textContent?.includes(text) === true,
    );
  if (found === undefined) {
    throw new Error(`no row ${text}`);
  }
  return found;
}

/** toggleOf returns the disclosure button in the first cell of the row whose text contains `text`. */
function toggleOf(text: string): HTMLElement {
  const cell = within(rowOf(text)).getAllByRole('cell')[0] as HTMLElement;
  return within(cell).getByRole('button');
}

describe('U-WEB-14 ResultsTable headers', () => {
  it('toggles the direction of the sorted column and sends a new column with its default (AC-10)', () => {
    const props = renderTable({ sort: { key: 'coupon' } });

    fireEvent.click(within(header('Coupon')).getByRole('button', { name: 'Coupon · pays' }));
    fireEvent.click(within(header('Bond')).getByRole('button', { name: 'Bond' }));
    fireEvent.click(within(header('Matures')).getByRole('button'));

    expect(props.onSortChange.mock.calls).toEqual([
      [{ key: 'coupon', order: 'asc' }],
      [{ key: 'issuer' }],
      [{ key: 'maturity' }],
    ]);
  });

  it('U-WEB-39: the YTM header sorts by ytm with the API default order, then reverses it', () => {
    const props = renderTable({ sort: { key: 'rating' } });

    fireEvent.click(within(header('YTM')).getByRole('button', { name: 'YTM' }));
    props.rerender({ sort: { key: 'ytm' } });
    expect(header('YTM').getAttribute('aria-sort')).toBe('descending');
    fireEvent.click(within(header('YTM')).getByRole('button', { name: 'YTM' }));

    expect(props.onSortChange.mock.calls).toEqual([
      [{ key: 'ytm' }],
      [{ key: 'ytm', order: 'asc' }],
    ]);
  });

  it('U-WEB-39: the YTM cell shows the percent as sent or "Not applicable", and a card labels it', () => {
    renderTable({
      page: page([
        bond('INE00000000A'),
        bond('INE00000000B', { ytm: { value: null, percent: null, reason: 'OUT_OF_RANGE' } }),
      ]),
    });
    const cells = (id: string) =>
      within(rowOf(id))
        .getAllByRole('cell')
        .map((cell) => cell.textContent);

    expect(cells('INE00000000A')).toContain('7.69%');
    expect(cells('INE00000000B')).toContain('Not applicable · Outside the range we show');
    cleanup();
    renderTable({
      layout: 'cards',
      page: page([
        bond('INE00000000B', { ytm: { value: null, percent: null, reason: 'NO_PRICE' } }),
      ]),
    });
    const card = screen.getAllByRole('listitem')[0] as HTMLElement;
    const terms = within(card).getAllByRole('term');
    const at = terms.findIndex((term) => term.textContent === 'YTM');
    expect(at).toBeGreaterThanOrEqual(0);
    expect(within(card).getAllByRole('definition')[at]?.textContent).toBe(
      'Not applicable · No usable trade price',
    );
  });

  it('U-WEB-49: the YTM cell says "Not applicable" when too close to maturity, never a number', () => {
    renderTable({
      page: page([
        bond('INE00000000C', {
          scheduleNote: null,
          ytm: { value: 0.31, percent: null, reason: 'TOO_CLOSE_TO_MATURITY' },
        }),
      ]),
    });
    const cells = within(rowOf('INE00000000C'))
      .getAllByRole('cell')
      .map((cell) => cell.textContent);

    expect(cells).toContain('Not applicable · Too close to maturity');
  });

  it('U-WEB-55: every reason reads "Not applicable" with the API’s sentence, the row staying shut', () => {
    const sentence = 'The sentence the service worded.';
    for (const reason of YIELD_REASONS) {
      for (const layout of ['table', 'cards'] as const) {
        const ytm = { value: null, percent: null, reason };
        renderTable({
          layout,
          page: page([bond('INE00000000D', { ytm, noYieldReason: sentence })]),
        });
        expect(document.body.textContent, reason).toContain('Not applicable');
        const mark = screen.getByRole('button', { name: /^Not applicable: .*INE00000000D$/ });
        const row = screen.getByRole('button', { name: /^Issuer INE00000000D/, expanded: false });

        // A native button turns Enter and Space into this click
        fireEvent.click(mark);
        const popover = screen.getByRole('dialog', { name: 'Not applicable' });
        expect(popover.textContent, reason).toBe(`Not applicable${sentence}`);
        fireEvent.click(popover.firstElementChild as Element);
        fireEvent.keyDown(popover, { key: 'Escape' });

        expect(row.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(mark);
        cleanup();
      }
    }
  });

  it('U-WEB-55: a shown yield has no mark', () => {
    renderTable({ page: page([bond('INE00000000E')]) });
    expect(screen.queryByRole('button', { name: /^Not applicable/ })).toBeNull();
  });

  it('U-WEB-55: a schedule that differs from the terms has one mark, and another reason keeps both', () => {
    const scheduleNote = { status: 'MISMATCH', title: 'Schedule differs', text: 'Why.' } as const;
    const row = (reason: 'SCHEDULE_DIFFERS_FROM_TERMS' | 'NO_PRICE') =>
      page([
        bond('INE00000000F', {
          ytm: { value: null, percent: null, reason },
          noYieldReason: 'Why.',
          scheduleNote,
        }),
      ]);
    const marks = () => screen.queryAllByRole('button', { name: /INE00000000F$/ }).length;
    renderTable({ page: row('SCHEDULE_DIFFERS_FROM_TERMS') });
    // The row's own disclosure button is named after the issuer too
    expect(marks()).toBe(2);
    cleanup();
    renderTable({ page: row('NO_PRICE') });
    expect(marks()).toBe(3);
  });

  it('marks only the sorted header with aria-sort, in its true direction', () => {
    const props = renderTable({ sort: { key: 'coupon' } });

    expect(header('Coupon').getAttribute('aria-sort')).toBe('descending');
    expect(header('Rating').hasAttribute('aria-sort')).toBe(false);
    props.rerender({ sort: { key: 'coupon', order: 'asc' } });
    expect(header('Coupon').getAttribute('aria-sort')).toBe('ascending');
    props.rerender({ sort: { key: 'issuer' } });
    expect(header('Bond').getAttribute('aria-sort')).toBe('ascending');
    expect(header('Coupon').hasAttribute('aria-sort')).toBe(false);
  });

  it('gives the optional columns plain headers that do not sort', () => {
    renderTable({ columns: COLUMN_SET_COLUMNS.risk });

    for (const name of ['Security', 'Rated on · outlook', 'Issuer type']) {
      expect(within(header(name)).queryByRole('button')).toBeNull();
    }
  });

  it('holds the period select in the Traded volume header (AC-12)', () => {
    const props = renderTable({ volumePeriod: '3M' });
    const select = within(header('Traded volume')).getByRole('combobox', {
      name: 'Traded volume period',
    }) as HTMLSelectElement;

    expect(select.value).toBe('3M');
    expect(
      Array.from(select.options)
        .map((option) => option.text)
        .slice(0, 4),
    ).toEqual(['1 day', '1 week', '1 month', '2 months']);
    fireEvent.change(select, { target: { value: '12M' } });
    fireEvent.change(select, { target: { value: '13M' } });

    expect(props.onVolumePeriodChange.mock.calls).toEqual([['12M']]);
  });
});

describe('U-WEB-14 ResultsTable bond rows', () => {
  it('shows each column of a row and the "Default on record" tag in the Bond cell', () => {
    renderTable({ page: page([bond('INE000000009', { defaultOnRecord: true })]) });
    const row = rowOf('INE000000009');

    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Issuer INE000000009 INE000000009Default on record',
      '7.69%',
      'AAA · CRISIL',
      '9% · Pays yearly',
      '30 Nov 2027 · 1.0 yrs left',
      '₹1,000.00 · ₹1,000',
      '40',
    ]);
    expect(within(rowOf('INE000000009')).getByText('Default on record')).toBeTruthy();
  });

  it('opens and closes the detail from the first-cell button, with aria-expanded and aria-controls (AC-13, AC-19)', () => {
    renderTable();
    const toggle = toggleOf('INE000000001');

    // A native button (so Enter and Space click it) named by the bond, holding the row's state.
    expect(toggle.tagName).toBe('BUTTON');
    expect(toggle.getAttribute('type')).toBe('button');
    expect(toggle.textContent).toBe('Issuer INE000000001 INE000000001');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.hasAttribute('aria-controls')).toBe(false);
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const detailId = toggle.getAttribute('aria-controls') ?? '';
    expect(document.getElementById(detailId)?.textContent).toContain('ISIN');
    expect(rowOf('INE000000001').className).toBe('bond-row expanded');
    // The button's click bubbles to the row, which toggles once: a second click closes it.
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(detailId)).toBeNull();
    expect(rowOf('INE000000001').className).toBe('bond-row');
    expect(toggleOf('INE000000002').getAttribute('aria-expanded')).toBe('false');
  });

  it('opens the detail on a click anywhere on the row, and keeps native table semantics (W18)', () => {
    renderTable();
    const row = rowOf('INE000000001');

    fireEvent.click(within(row).getAllByRole('cell')[2] as HTMLElement);
    expect(toggleOf('INE000000001').getAttribute('aria-expanded')).toBe('true');
    // No ARIA state or Tab stop on the row: axe allows aria-expanded only on the button.
    expect(row.closest('table')?.hasAttribute('role')).toBe(false);
    expect(screen.queryByRole('treegrid')).toBeNull();
    for (const name of ['role', 'tabindex', 'aria-expanded', 'aria-controls', 'aria-level']) {
      expect(row.hasAttribute(name)).toBe(false);
    }
    expect(within(row).getAllByRole('button')).toHaveLength(1);
  });

  it('marks every header and cell with its column class, which the stylesheet keeps unwrapped (W16b)', () => {
    renderTable({ page: page([], [group('a'), group('b', { bond: bond('INE000000003') })]) });
    const classes = (cells: HTMLElement[]) => cells.map((cell) => cell.className);
    const essentials = COLUMN_SET_COLUMNS.essentials.map((id) => `col-${id}`);

    expect(classes(screen.getAllByRole('columnheader'))).toEqual(essentials);
    expect(classes(within(rowOf('Group a')).getAllByRole('cell'))).toEqual(essentials);
    expect(classes(within(rowOf('INE000000003')).getAllByRole('cell'))).toEqual(essentials);
  });

  it('marks compact rows with a class', () => {
    const { rerender } = renderTable({ compact: true });

    expect(document.querySelector('.results')?.className).toBe('results compact');
    rerender({ compact: false });
    expect(document.querySelector('.results')?.className).toBe('results');
  });
});

describe('U-WEB-42 ResultsTable industry line (decision 0018)', () => {
  it.each(['table', 'cards'] as const)('shows it under the issuer in the %s', (layout) => {
    renderTable({
      layout,
      page: page([bond('INE000000001', { industry: 'Power Generation' }), bond('INE000000002')]),
    });

    const lines = [...document.querySelectorAll('.bond-industry')];
    expect(lines.map((line) => line.textContent)).toEqual(['Power Generation']);
    expect(lines[0]?.closest('button')?.textContent).toBe(
      'Issuer INE000000001 INE000000001 Power Generation',
    );
  });
});

describe('U-WEB-14 ResultsTable group rows (AC-11)', () => {
  it('shows count, best to worst rating, ranges, volume and the default count', () => {
    renderTable({
      page: page([], [group('a', { defaultOnRecordCount: 2 }), group('b')]),
    });

    expect(toggleOf('Group a').textContent).toBe('Group a 3 bonds 2 with a default on record');
    expect(
      within(rowOf('Group a'))
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Group a 3 bonds 2 with a default on record',
      '',
      'AAA to A-',
      '8% to 9.5%',
      '15 Jan 2027 to 31 Mar 2030',
      '',
      '500',
    ]);
    expect(rowOf('Group b').textContent).not.toContain('default on record');
  });

  it('expands by its button or a click on the row, once per click, and collapses an expanded group', () => {
    const props = renderTable({ page: page([], [group('a'), group('b')]) });

    expect(toggleOf('Group a').getAttribute('aria-expanded')).toBe('false');
    expect(toggleOf('Group a').tagName).toBe('BUTTON');
    expect(rowOf('Group a').hasAttribute('tabindex')).toBe(false);
    expect(rowOf('Group a').hasAttribute('aria-expanded')).toBe(false);
    fireEvent.click(toggleOf('Group a'));
    fireEvent.click(within(rowOf('Group b')).getAllByRole('cell')[1] as HTMLElement);
    expect(props.onExpandGroup.mock.calls).toEqual([['a'], ['b']]);

    props.rerender({ groups: { a: { status: 'loading', data: null, paging: IDLE } } });
    expect(toggleOf('Group a').getAttribute('aria-expanded')).toBe('true');
    expect(rowOf('Group a').className).toBe('group-row expanded');
    expect(screen.getByText('Loading bonds…')).toBeTruthy();
    fireEvent.click(toggleOf('Group a'));
    expect(props.onCollapseGroup.mock.calls).toEqual([['a']]);
    expect(props.onExpandGroup).toHaveBeenCalledTimes(2);
  });

  it("shows an expanded group's bonds, and Retry after its call failed", () => {
    const props = renderTable({
      page: page([], [group('a'), group('b')]),
      groups: {
        a: { status: 'loaded', data: page([bond('INE00000000A')]), paging: IDLE },
        b: { status: 'error', data: null, paging: IDLE },
      },
    });

    expect(toggleOf('INE00000000A').getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByText(/Could not load this issuer/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(props.onExpandGroup.mock.calls).toEqual([['b']]);
  });

  it('shows a single-bond group as a plain bond row', () => {
    renderTable({ page: page([], [group('solo', { bondCount: 1, bond: bond('INE00000SOLO') })]) });

    expect(screen.queryByText('Group solo')).toBeNull();
    fireEvent.click(toggleOf('INE00000SOLO'));
    expect(toggleOf('INE00000SOLO').getAttribute('aria-expanded')).toBe('true');
  });
});

describe('U-WEB-14 ResultsTable cards (AC-19)', () => {
  it('renders cards with a labelled field per shown column, the volume with its period', () => {
    const props = renderTable({ layout: 'cards', columns: COLUMN_SET_COLUMNS.income });
    const cards = screen.getAllByRole('listitem');

    expect(screen.queryByRole('table')).toBeNull();
    expect(cards).toHaveLength(2);
    const card = cards[0] as HTMLElement;
    expect(
      within(card)
        .getAllByRole('term')
        .map((term) => term.textContent),
    ).toEqual([
      'YTM',
      'Rating',
      'Coupon · pays',
      'Matures',
      'Price · face value',
      'Traded, 1 month',
      'Income per ₹1 lakh face value / yr',
    ]);
    expect(within(card).getAllByRole('definition')[6]?.textContent).toBe('₹9,000.00');
    // The period select is in the toolbar's View panel (decision 0043), not above the cards
    expect(screen.queryByRole('combobox', { name: 'Traded volume period' })).toBeNull();
    expect(props.onVolumePeriodChange).not.toHaveBeenCalled();
  });

  it('opens a card from a tap on its text, but not from a mark or inside its detail', () => {
    renderTable({ layout: 'cards' });
    const card = screen.getAllByRole('listitem')[0] as HTMLElement;
    const button = card.querySelector(':scope > button') as HTMLElement;

    fireEvent.click(card.querySelector('.card-meta') as HTMLElement);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(card.querySelector('.bond-detail') as HTMLElement);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(card);
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('opens a card detail from its focusable button with aria-expanded', () => {
    renderTable({ layout: 'cards' });
    const button = within(screen.getAllByRole('listitem')[0] as HTMLElement).getByRole('button');

    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.hasAttribute('aria-controls')).toBe(false);
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(button.getAttribute('aria-controls') ?? '')).not.toBeNull();
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.hasAttribute('aria-controls')).toBe(false);
  });

  it('renders group cards that expand, with their bonds, status and only the group fields', () => {
    const props = renderTable({
      layout: 'cards',
      page: page([], [group('a', { defaultOnRecordCount: 1 }), group('b'), group('c')]),
      groups: {
        a: { status: 'loaded', data: page([bond('INE00000000A')]), paging: IDLE },
        b: { status: 'loading', data: null, paging: IDLE },
      },
    });
    const [first, second, third] = screen
      .getAllByRole('button')
      .filter((button) => button.textContent?.startsWith('Group') === true);

    expect(first?.textContent).toBe('Group a 3 bonds 1 with a default on record');
    expect(first?.getAttribute('aria-expanded')).toBe('true');
    expect(third?.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByText('Loading bonds…').tagName).toBe('LI');
    expect(screen.getByRole('button', { name: /INE00000000A/ })).toBeTruthy();
    const groupCard = first?.closest('li') as HTMLElement;
    expect(
      Array.from(groupCard.querySelectorAll(':scope > dl dt')).map((term) => term.textContent),
    ).toEqual(['Rating', 'Coupon · pays', 'Matures', 'Traded volume']);
    fireEvent.click(second as HTMLElement);
    fireEvent.click(third as HTMLElement);
    expect(props.onCollapseGroup.mock.calls).toEqual([['b']]);
    expect(props.onExpandGroup.mock.calls).toEqual([['c']]);
  });
});

describe('U-WEB-14 ResultsTable infinite scroll (AC-3)', () => {
  it('asks for the next page when the sentinel comes within 400 px', () => {
    FakeObserver.created = [];
    const props = renderTable({ page: page([bond('INE000000001')], null, 'next') });
    const observer = FakeObserver.created[0] as FakeObserver;

    expect(SENTINEL_MARGIN).toBe('0px 0px 400px 0px');
    expect(observer.options).toEqual({ rootMargin: SENTINEL_MARGIN });
    expect(observer.targets).toEqual([document.querySelector('.scroll-sentinel')]);
    observer.onChange([{ isIntersecting: false }]);
    expect(props.onLoadMore).not.toHaveBeenCalled();
    observer.onChange([{ isIntersecting: true }]);
    expect(props.onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('observes again after a page is appended and stops when no page is left', () => {
    FakeObserver.created = [];
    const props = renderTable({ page: page([bond('INE000000001')], null, 'next') });

    props.rerender({ page: page([bond('INE000000001'), bond('INE000000002')], null, 'later') });
    expect(FakeObserver.created).toHaveLength(2);
    expect(FakeObserver.created[0]?.disconnected).toBe(true);
    props.rerender({ page: page([bond('INE000000001'), bond('INE000000002')]) });
    expect(FakeObserver.created[1]?.disconnected).toBe(true);
    expect(document.querySelector('.scroll-sentinel')).toBeNull();
    expect(FakeObserver.created).toHaveLength(2);
  });

  it('observes again when a new query replaces the rows with as many rows (review R1)', () => {
    FakeObserver.created = [];
    const props = renderTable({ page: page([bond('INE000000001')], null, 'next') });

    props.rerender({ page: page([bond('INE000000099')], null, 'other') });
    expect(FakeObserver.created).toHaveLength(2);
    expect(FakeObserver.created[0]?.disconnected).toBe(true);
    FakeObserver.created[1]?.onChange([{ isIntersecting: true }]);
    expect(props.onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('observes again when new rows arrive with the same token (W9 review S1)', () => {
    FakeObserver.created = [];
    const props = renderTable({ page: page([bond('INE000000001')], null, 'next') });

    props.rerender({ page: page([bond('INE000000099')], null, 'next') });
    expect(FakeObserver.created).toHaveLength(2);
    expect(FakeObserver.created[0]?.disconnected).toBe(true);
    FakeObserver.created[1]?.onChange([{ isIntersecting: true }]);
    expect(props.onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('observes again when new groups arrive with the same token and items (W9 review S1)', () => {
    FakeObserver.created = [];
    const items: readonly BondView[] = [];
    const props = renderTable({ page: page(items, [group('G1')], 'next') });

    props.rerender({ page: page(items, [group('G2')], 'next') });
    expect(FakeObserver.created).toHaveLength(2);
    expect(FakeObserver.created[0]?.disconnected).toBe(true);
  });

  it("uses the browser's IntersectionObserver by default", () => {
    FakeObserver.created = [];
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    render(
      <ResultsTable
        page={page([bond('INE000000001')], null, 'next')}
        columns={COLUMN_SET_COLUMNS.essentials}
        layout="table"
        compact={false}
        sort={{ key: 'rating' }}
        onSortChange={vi.fn()}
        volumePeriod="1M"
        onVolumePeriodChange={vi.fn()}
        groups={{}}
        onExpandGroup={vi.fn()}
        onCollapseGroup={vi.fn()}
        onLoadMoreInGroup={vi.fn()}
        onLoadMore={vi.fn()}
        paging={{ status: 'idle', retrying: null }}
      />,
    );

    expect(FakeObserver.created).toHaveLength(1);
  });
});

describe('U-WEB-05 ResultsTable paging states (AC-16)', () => {
  it('shows "Could not load more" with a Retry that asks for the page again, below the rows', () => {
    const props = renderTable({
      page: page([bond('INE000000001')], null, 'next'),
      paging: { status: 'error', retrying: null },
    });
    const line = screen.getByRole('alert');

    expect(line.textContent).toBe('Could not load more. Retry');
    expect(screen.getByRole('table').compareDocumentPosition(line)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(screen.getByText('Issuer INE000000001')).toBeTruthy();
    fireEvent.click(within(line).getByRole('button', { name: 'Retry' }));
    expect(props.onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('shows "Busy, retrying" only while a page call is retried after a busy answer', () => {
    const props = renderTable({
      page: page([bond('INE000000001')], null, 'next'),
      paging: { status: 'loading', retrying: 'busy' },
    });

    expect(screen.getByRole('status').textContent).toBe('Busy, retrying');
    expect(screen.queryByRole('alert')).toBeNull();
    props.rerender({ paging: { status: 'loading', retrying: 'network' } });
    expect(screen.queryByRole('status')).toBeNull();
    props.rerender({ paging: { status: 'loading', retrying: null } });
    expect(screen.queryByRole('status')).toBeNull();
    props.rerender({ paging: { status: 'idle', retrying: null } });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the paging error under cards too', () => {
    renderTable({ layout: 'cards', paging: { status: 'error', retrying: null } });

    expect(screen.getByRole('alert').textContent).toBe('Could not load more. Retry');
  });
});

describe('U-WEB-05 ResultsTable paging inside an expanded group (W16c)', () => {
  /** groupState returns group a's state: `isins` loaded with `nextToken`, and `paging`. */
  function groupState(
    isins: readonly string[],
    nextToken: string | null,
    paging: ResultsTableProps['paging'] = IDLE,
  ): ResultsTableProps['groups'] {
    return {
      a: {
        status: 'loaded',
        data: page(
          isins.map((isin) => bond(isin)),
          null,
          nextToken,
        ),
        paging,
      },
    };
  }

  /** expandedA renders group a expanded with one bond, `nextToken` and `paging`. */
  function expandedA(
    nextToken: string | null,
    paging: ResultsTableProps['paging'] = IDLE,
    layout: ResultsTableProps['layout'] = 'table',
  ) {
    return renderTable({
      layout,
      page: page([], [group('a'), group('b')]),
      groups: groupState(['INE00000000A'], nextToken, paging),
    });
  }

  it('shows "Show more bonds in <issuer>" after the group\'s rows, which asks for its next page', () => {
    const props = expandedA('gt1');
    const button = screen.getByRole('button', { name: 'Show more bonds in Group a' });

    expect(button.tagName).toBe('BUTTON');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-disabled')).toBe('false');
    const rows = screen.getAllByRole('row');
    const at = rows.findIndex((row) => row.contains(button));
    expect(rows[at - 1]?.textContent).toContain('INE00000000A');
    expect(rows[at + 1]?.textContent).toContain('Group b');
    expect(button.closest('td')?.colSpan).toBe(COLUMN_SET_COLUMNS.essentials.length);
    fireEvent.click(button);
    expect(props.onLoadMoreInGroup.mock.calls).toEqual([['a']]);
    expect(props.onLoadMore).not.toHaveBeenCalled();
  });

  it('shows no button without a nextToken', () => {
    expandedA(null);
    expect(screen.queryByRole('button', { name: /more bonds/ })).toBeNull();
  });

  it('keeps the button, disabled for a second call, while the page loads; "Busy, retrying" only when busy', () => {
    const props = expandedA('gt1', { status: 'loading', retrying: 'network' });
    const button = screen.getByRole('button', { name: 'Show more bonds in Group a' });

    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button);
    expect(props.onLoadMoreInGroup).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();

    props.rerender({
      groups: groupState(['INE00000000A'], 'gt1', { status: 'loading', retrying: 'busy' }),
    });
    expect(screen.getByRole('status').textContent).toBe('Busy, retrying');
  });

  it('after a failure the same button retries, with the alert next to it', () => {
    const props = expandedA('gt1', { status: 'error', retrying: null });
    const button = screen.getByRole('button', { name: 'Retry loading more bonds in Group a' });

    expect(button.getAttribute('aria-disabled')).toBe('false');
    expect(screen.getByRole('alert').textContent).toBe('Could not load more bonds in Group a.');
    expect(button.closest('tr')?.contains(screen.getByRole('alert'))).toBe(true);
    fireEvent.click(button);
    expect(props.onLoadMoreInGroup.mock.calls).toEqual([['a']]);
    expect(props.onExpandGroup).not.toHaveBeenCalled();
  });

  it('keeps focus on one button across load, failure, Retry and a page with more (R2)', () => {
    const props = expandedA('gt1');
    const button = screen.getByRole('button', { name: 'Show more bonds in Group a' });
    button.focus();
    fireEvent.click(button);

    for (const paging of [
      { status: 'loading', retrying: null },
      { status: 'error', retrying: null },
      { status: 'loading', retrying: 'busy' },
    ] as const) {
      props.rerender({ groups: groupState(['INE00000000A'], 'gt1', paging) });
      expect(document.activeElement).toBe(button);
      expect(button.closest('tr')?.querySelectorAll('button')).toHaveLength(1);
    }
    props.rerender({ groups: groupState(['INE00000000A', 'INE00000000B'], 'gt2') });
    expect(document.activeElement).toBe(button);
    expect(button.textContent).toBe('Show more bonds in Group a');
  });

  it('moves focus to the first appended row when the last page arrives (R3)', () => {
    const props = expandedA('gt1');
    const button = screen.getByRole('button', { name: 'Show more bonds in Group a' });
    button.focus();
    fireEvent.click(button);
    props.rerender({
      groups: groupState(['INE00000000A'], 'gt1', { status: 'loading', retrying: null }),
    });

    props.rerender({ groups: groupState(['INE00000000A', 'INE00000000B', 'INE00000000C'], null) });
    expect(screen.queryByRole('button', { name: /more bonds/ })).toBeNull();
    expect(document.activeElement).toBe(toggleOf('INE00000000B'));
  });

  it('moves no focus when a page with more arrives, even if the click did not focus the button (R3)', () => {
    const props = expandedA('gt1');
    fireEvent.click(screen.getByRole('button', { name: 'Show more bonds in Group a' }));

    props.rerender({ groups: groupState(['INE00000000A', 'INE00000000B'], 'gt2') });
    expect(document.activeElement).toBe(document.body);
  });

  it('leaves focus alone when it moved elsewhere before the last page arrived (R3)', () => {
    const props = expandedA('gt1');
    fireEvent.click(screen.getByRole('button', { name: 'Show more bonds in Group a' }));
    toggleOf('Group b').focus();

    props.rerender({ groups: groupState(['INE00000000A', 'INE00000000B'], null) });
    expect(document.activeElement).toBe(toggleOf('Group b'));
  });

  it('puts the button and the failure in the group card, after its bonds, and focuses the first new card', () => {
    const props = expandedA('gt1', IDLE, 'cards');
    const button = screen.getByRole('button', { name: 'Show more bonds in Group a' });
    const item = button.closest('li') as HTMLElement;

    expect(item.className).toBe('group-more');
    expect(item.parentElement?.className).toBe('group-bonds');
    expect(item.previousElementSibling?.textContent).toContain('INE00000000A');
    button.focus();
    fireEvent.click(button);
    expect(props.onLoadMoreInGroup.mock.calls).toEqual([['a']]);

    props.rerender({
      groups: groupState(['INE00000000A'], 'gt1', { status: 'error', retrying: null }),
    });
    expect(screen.getByRole('alert').closest('li')).toBe(item);
    expect(document.activeElement).toBe(button);
    props.rerender({ groups: groupState(['INE00000000A', 'INE00000000B'], null) });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /INE00000000B/ }));
  });
});

describe('U-WEB-52 ResultsTable schedule marks (decision 0021)', () => {
  const note = { status: 'REPAIRED', title: 'Repaired', text: 'Why it was.' } as const;
  const bonds = [
    bond('INE000000001', { scheduleNote: note }),
    bond('INE000000002', {
      scheduleNote: { status: 'MISMATCH', title: 'Differs', text: 'Why it differs.' },
    }),
    bond('INE000000003'),
  ];
  const name = 'Repaired: Issuer INE000000001, INE000000001';

  it.each(['table', 'cards'] as const)('marks noted bonds beside the YTM in %s', (layout) => {
    renderTable({ page: page(bonds), layout });
    const marks = screen.getAllByRole('button', { name: /: Issuer/ });
    expect(marks).toHaveLength(2);
    expect(marks[1]?.parentElement?.className).toContain('info-warn');

    fireEvent.click(screen.getByRole('button', { name }));
    fireEvent.click(screen.getByText('Why it was.'));

    expect(screen.getByRole('dialog', { name: 'Repaired' })).toBeTruthy();
    expect(document.querySelector('[aria-expanded="true"]:not(.info-button)')).toBeNull();
  });

  it.each(['table', 'cards'] as const)(
    'puts the mark by the bond, outside its button, with no YTM column in %s',
    (layout) => {
      renderTable({
        page: page(bonds),
        layout,
        columns: COLUMN_SET_COLUMNS.essentials.filter((id) => id !== 'ytm'),
      });
      const mark = screen.getByRole('button', { name });
      expect(mark.parentElement?.previousElementSibling?.tagName).toBe('BUTTON');
    },
  );
});
