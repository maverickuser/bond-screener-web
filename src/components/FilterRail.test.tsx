// U-WEB-18: the filter rail's chips, ranges, issuer filter and flags (LLD 4.2, AC-4, AC-5,
// AC-7). U-WEB-40 and U-WEB-46: the industry section and the tax treatment and listed-shares chips.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BACKINGS,
  INTEREST_FREQUENCIES,
  ISSUER_TYPES,
  RATING_AGENCIES,
  RATING_GRADES,
  REPAYMENT_PRIORITIES,
  SHARES_LISTED,
  STRUCTURES,
  TAX_TREATMENTS,
} from '../domain/enums';
import {
  emptyFilters,
  MAX_ISSUERS,
  MAX_SEARCH_LENGTH,
  type ScreenerFilters,
} from '../domain/filters';
import type { FacetCount, FacetsView } from '../domain/viewTypes';
import { AGENCY_NOTE, FilterRail, MATURITY_CHOICES } from './FilterRail';

afterEach(cleanup);

/** counted gives each value a count: 0 for the second value, otherwise 10 times its position plus 5. */
function counted(values: readonly string[]): readonly FacetCount[] {
  return values.map((value, i) => ({ value, count: i === 1 ? 0 : i * 10 + 5 }));
}

/** FACETS has every group, 32 coupon bins of 0.5 % and 20 maturity bins of 6 months. */
const FACETS: FacetsView = {
  latestTradeDate: '2026-11-27',
  asOfDate: '2026-11-30',
  latestTradeAgeDays: 3,
  stale: false,
  totals: { matching: 1200, ratedAOrBetter: 800, issuers: 300 },
  groups: {
    ratingGrade: counted(RATING_GRADES),
    ratingAgency: counted(RATING_AGENCIES),
    issuerType: counted(ISSUER_TYPES),
    security: counted(BACKINGS),
    seniority: counted(REPAYMENT_PRIORITIES),
    interestFrequency: counted(INTEREST_FREQUENCIES),
    structure: counted(STRUCTURES),
    taxTreatment: counted(TAX_TREATMENTS),
    sharesListed: counted(SHARES_LISTED),
  },
  issuers: [
    { name: 'Muthoot Finance Limited', count: 1250 },
    { name: 'Tata Capital Limited', count: 0 },
  ],
  industries: [],
  industryNotKnownCount: 0,
  couponHistogram: {
    bins: Array.from({ length: 32 }, (_, i) => ({
      from: i / 2,
      to: i === 31 ? null : (i + 1) / 2,
      count: i,
    })),
    unknownCount: 1234,
  },
  priceHistogram: {
    bins: [0, 100, 200, 500, 1000].map((from, i, edges) => ({
      from,
      to: edges[i + 1] ?? null,
      count: i,
    })),
    unknownCount: 2,
  },
  creditEnhancedCount: 7,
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

/** renderRail renders the rail and returns the change and issuer-search spies. */
function renderRail(
  filters: ScreenerFilters = emptyFilters(),
  facets: FacetsView | null = FACETS,
  issuerSearch = '',
) {
  const onChange = vi.fn<(next: ScreenerFilters) => void>();
  const onIssuerSearchChange = vi.fn<(text: string) => void>();
  render(
    <FilterRail
      filters={filters}
      facets={facets}
      issuerSearch={issuerSearch}
      onIssuerSearchChange={onIssuerSearchChange}
      onChange={onChange}
    />,
  );
  return { onChange, onIssuerSearchChange };
}

/** group returns the fieldset named by its legend. */
function group(name: string): HTMLElement {
  return screen.getByRole('group', { name });
}

describe('U-WEB-18 FilterRail chips', () => {
  it('renders every chip as an aria-pressed toggle with its facet count', () => {
    renderRail({ ...emptyFilters(), ratingGrades: ['AA'] });

    const grades = within(group('Rating grade')).getAllByRole('button');
    expect(grades.map((chip) => chip.textContent)).toEqual([
      'AAA 5',
      'AA 0',
      'A 25',
      'BBB 35',
      'Below BBB 45',
      'Default (D) 55',
      'Unrated 65',
    ]);
    expect(grades.map((chip) => chip.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
      'false',
      'false',
      'false',
      'false',
    ]);
    expect(
      within(group('Rated by'))
        .getAllByRole('button')
        .map((chip) => chip.textContent),
    ).toEqual(['CRISIL 5', 'ICRA 0', 'India Ratings 25', 'CARE 35', 'Others 45']);
  });

  it('notes under the agency chips that a bond is counted under each agency', () => {
    renderRail();

    expect(within(group('Rated by')).getByText(AGENCY_NOTE).textContent).toBe(
      'A bond rated by several agencies is counted under each',
    );
  });

  it('renders the issuer type, security, seniority, interest payout and structure groups', () => {
    renderRail();

    const legends = [
      ['Issuer type', ISSUER_TYPES.length],
      ['Backing', BACKINGS.length],
      ['Repayment priority', REPAYMENT_PRIORITIES.length],
      ['How often interest is paid', INTEREST_FREQUENCIES.length],
      ['Structure', STRUCTURES.length],
    ] as const;
    for (const [legend, size] of legends) {
      const chips = within(group(legend))
        .getAllByRole('button')
        .filter((button) => button.hasAttribute('aria-pressed'));
      expect(chips).toHaveLength(size);
    }
    expect(screen.getByRole('button', { name: 'Pays monthly 5' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Part repayment 25' })).toBeTruthy();
  });

  it('toggles a value on and off through onChange', () => {
    const { onChange } = renderRail({ ...emptyFilters(), security: ['SECURED'] });

    fireEvent.click(screen.getByRole('button', { name: 'Unsecured 0' }));
    fireEvent.click(screen.getByRole('button', { name: 'Secured 5' }));
    fireEvent.click(screen.getByRole('button', { name: 'Government/PSU 5' }));

    expect(onChange.mock.calls.map(([next]) => [next.security, next.issuerTypes])).toEqual([
      [['SECURED', 'UNSECURED'], []],
      [[], []],
      [['SECURED'], ['GOVERNMENT_PSU']],
    ]);
  });

  it('shows no counts and dims nothing before facets have loaded', () => {
    renderRail(emptyFilters(), null);

    const chip = screen.getByRole('button', { name: 'ICRA' });
    expect(chip.className).toBe('chip');
    expect(screen.queryByRole('list', { name: 'Bonds by coupon rate' })).toBeNull();
    expect(screen.queryByText(/on record/)).toBeNull();
  });
});

describe('U-WEB-18 FilterRail ranges', () => {
  it('draws the coupon (0 to 16) and maturity (0 to 10) ranges from the facets', () => {
    renderRail({ ...emptyFilters(), coupon: ['15', '16'] });

    expect(screen.getByRole('slider', { name: 'Coupon rate maximum' }).getAttribute('max')).toBe(
      '16',
    );
    expect(
      screen.getByRole('slider', { name: 'Years to maturity maximum' }).getAttribute('max'),
    ).toBe('10');
    expect(
      within(screen.getByRole('list', { name: 'Bonds by coupon rate' })).getAllByRole('listitem'),
    ).toHaveLength(32);
    expect(
      within(screen.getByRole('list', { name: 'Bonds by years to maturity' })).getAllByRole(
        'listitem',
      ),
    ).toHaveLength(20);
    expect(
      screen.getByText('1,234 bonds have no coupon on record and are hidden while this is set.'),
    ).toBeTruthy();
    expect(screen.getByText('1 bond has no maturity date on record.')).toBeTruthy();
  });

  it('changes each range, keeping the other filters', () => {
    const { onChange } = renderRail({ ...emptyFilters(), includeMatured: true });

    fireEvent.change(screen.getByRole('slider', { name: 'Coupon rate minimum' }), {
      target: { value: '9' },
    });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Years to maturity minimum' }), {
      target: { value: '0.75' },
    });

    expect(onChange.mock.calls.map(([next]) => next)).toEqual([
      { ...emptyFilters(), includeMatured: true, coupon: ['9', '16'] },
      { ...emptyFilters(), includeMatured: true, maturityYears: ['0.75', '10'] },
    ]);
  });

  it('toggles Include matured and Hide recorded payment defaults', () => {
    const { onChange } = renderRail({ ...emptyFilters(), hideDefaults: true });

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Include bonds that have already matured' }),
    );
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Hide bonds with a recorded payment default' }),
    );

    expect(onChange.mock.calls.map(([next]) => [next.includeMatured, next.hideDefaults])).toEqual([
      [true, true],
      [false, false],
    ]);
  });
});

describe('U-WEB-18 FilterRail issuers', () => {
  it('lists the facets issuers with counts and toggles them', () => {
    const { onChange } = renderRail({ ...emptyFilters(), issuers: ['Tata Capital Limited'] });
    const issuers = group('Issuers');

    expect(
      within(issuers).getByRole('button', { name: 'Muthoot Finance Limited 1,250' }).className,
    ).toBe('chip');
    const tata = within(issuers).getByRole('button', { name: 'Tata Capital Limited 0' });
    expect(tata.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(issuers).getByRole('button', { name: 'Muthoot Finance Limited 1,250' }));

    expect(onChange.mock.calls[0]?.[0].issuers).toEqual([
      'Tata Capital Limited',
      'Muthoot Finance Limited',
    ]);
  });

  it('keeps a selected issuer the facets do not list, without a count, so it can be cleared', () => {
    const { onChange } = renderRail({ ...emptyFilters(), issuers: ['Old Issuer'] });

    fireEvent.click(screen.getByRole('button', { name: 'Old Issuer', pressed: true }));

    expect(onChange.mock.calls[0]?.[0].issuers).toEqual([]);
  });

  it(`allows at most ${MAX_ISSUERS} selected issuers`, () => {
    const names = Array.from({ length: MAX_ISSUERS }, (_, i) => `Issuer ${i}`);
    const { onChange } = renderRail({ ...emptyFilters(), issuers: names });

    const muthoot = screen.getByRole('button', { name: 'Muthoot Finance Limited 1,250' });
    expect(muthoot.hasAttribute('disabled')).toBe(true);
    fireEvent.click(muthoot);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText('At most 20 issuers can be selected.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Issuer 0' }));
    expect(onChange.mock.calls[0]?.[0].issuers).toHaveLength(MAX_ISSUERS - 1);
  });

  it(`passes issuer search text up to ${MAX_SEARCH_LENGTH} characters and refuses more`, () => {
    const { onIssuerSearchChange } = renderRail(emptyFilters(), FACETS, 'mut');
    const search = screen.getByRole('searchbox', { name: 'Find an issuer' }) as HTMLInputElement;

    expect(search.value).toBe('mut');
    expect(search.maxLength).toBe(64);
    fireEvent.change(search, { target: { value: 'a'.repeat(MAX_SEARCH_LENGTH) } });
    fireEvent.change(search, { target: { value: 'a'.repeat(MAX_SEARCH_LENGTH + 1) } });

    expect(onIssuerSearchChange.mock.calls).toEqual([['a'.repeat(MAX_SEARCH_LENGTH)]]);
  });

  it('says when no issuer matches', () => {
    renderRail(emptyFilters(), { ...FACETS, issuers: [] });

    expect(screen.getByText('No issuer matches.')).toBeTruthy();
  });

  it('does not say no issuer matches before facets have loaded (review R2)', () => {
    renderRail(emptyFilters(), null);

    expect(within(group('Issuers')).queryAllByRole('button', { pressed: false })).toEqual([]);
    expect(screen.queryByText('No issuer matches.')).toBeNull();
  });
});

describe('U-WEB-18 FilterRail needs-data entries and info buttons', () => {
  it('has no "needs data" entry left (decision 0018)', () => {
    renderRail();

    expect(screen.queryByText(/needs data|open for subscription/i)).toBeNull();
  });

  it('puts info buttons beside labels, never inside one', () => {
    renderRail();

    expect(screen.getAllByRole('button', { name: /^About / })).toHaveLength(10);
    for (const label of document.querySelectorAll('label')) {
      expect(label.querySelector('button')).toBeNull();
    }
    expect(
      screen.getByRole('checkbox', { name: 'Hide bonds with a recorded payment default' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'About Payment default' })).toBeTruthy();
  });
  it('is not a landmark itself: the layout or the drawer names its region (W16b)', () => {
    renderRail();

    expect(screen.queryByRole('complementary')).toBeNull();
    expect(document.querySelector('aside')).toBeNull();
    expect(document.querySelector('.filter-rail')).not.toBeNull();
  });
});

describe('U-WEB-24 FilterRail price and credit enhancement', () => {
  it('passes the API price edges and changes the price range alone', () => {
    const { onChange } = renderRail();

    expect(screen.getByRole('slider', { name: 'Price maximum' }).getAttribute('max')).toBe(
      String(FACETS.priceHistogram.bins.length),
    );
    fireEvent.change(screen.getByRole('slider', { name: 'Price minimum' }), {
      target: { value: '1' },
    });
    expect(onChange).toHaveBeenCalledWith({
      ...emptyFilters(),
      price: [String(FACETS.priceHistogram.bins[1]?.from), ''],
    });
  });

  it('shows the API count of credit-enhanced bonds and sets the flag alone', () => {
    const { onChange } = renderRail();

    const checkbox = screen.getByRole('checkbox', { name: /credit enhancement/ });
    expect(checkbox.parentElement?.textContent).toContain(
      `(${String(FACETS.creditEnhancedCount)})`,
    );
    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalledWith({ ...emptyFilters(), creditEnhanced: true });
  });
});

describe('U-WEB-34 rail sections open and close', () => {
  const summaryOf = (title: string) =>
    screen.getByRole('heading', { name: title }).closest('summary') as HTMLElement;
  const isOpen = (title: string) => summaryOf(title).closest('details')?.open;

  it('starts with rating, price, time to maturity and issuer open and no count with nothing chosen', () => {
    renderRail();
    const open = ['Credit rating', 'Price', 'Time to maturity', 'Issuer'];
    expect(open.map(isOpen)).toEqual([true, true, true, true]);
    expect(['Coupon', 'More filters'].map(isOpen)).toEqual([false, false]);
    expect(document.querySelectorAll('.rail-count')).toHaveLength(0);
  });

  it('opens a section with something chosen and counts it', () => {
    renderRail({ ...emptyFilters(), coupon: ['9', '16'], structures: [STRUCTURES[0]] });
    expect(isOpen('Coupon')).toBe(true);
    expect(summaryOf('Coupon').textContent).toBe('Coupon1 chosen');
    expect(summaryOf('Interest payout and structure').textContent).toContain('1 chosen');
  });
});

describe('U-WEB-40, U-WEB-46 FilterRail industry, tax treatment and listed shares', () => {
  it('shows the two chip groups with the facet counts, dimmed at zero', () => {
    renderRail();

    const texts = (name: string) =>
      within(group(name))
        .getAllByRole('button')
        .map((chip) => chip.textContent);
    expect(texts('Tax treatment')).toEqual(['Tax-free 5', 'Taxable 0', 'Not known 25']);
    expect(texts("Issuer's shares")).toEqual([
      'Shares listed 5',
      'Shares not listed 0',
      'Not known 25',
    ]);
    expect(screen.getByRole('button', { name: 'Taxable 0' }).className).toContain('chip-zero');
  });

  it('sends each choice through onChange', () => {
    const { onChange } = renderRail(emptyFilters(), {
      ...FACETS,
      industries: [{ name: 'Power Generation', count: 3 }],
      industryNotKnownCount: 4,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Power Generation 3', hidden: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Not known 4', hidden: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Tax-free 5' }));
    fireEvent.click(screen.getByRole('button', { name: 'Shares listed 5' }));

    const [industry, notKnown, tax, shares] = onChange.mock.calls.map(([next]) => next);
    expect(industry?.industries).toEqual(['Power Generation']);
    expect(notKnown?.industryNotKnown).toBe(true);
    expect(tax?.taxTreatments).toEqual(['TAX_FREE']);
    expect(shares?.sharesListed).toEqual(['LISTED']);
  });
});

describe('U-WEB-63 FilterRail one-tap times to maturity (decision 0043)', () => {
  it('sets the years range of the choice and marks it pressed', () => {
    for (const [label, range] of MATURITY_CHOICES) {
      const onChange = vi.fn();
      const view = render(
        <FilterRail
          filters={emptyFilters()}
          facets={null}
          issuerSearch=""
          onIssuerSearchChange={vi.fn()}
          onChange={onChange}
        />,
      );
      const chip = screen.getByRole('button', { name: label });
      expect(chip.getAttribute('aria-pressed')).toBe('false');
      fireEvent.click(chip);
      expect(onChange).toHaveBeenCalledWith({ ...emptyFilters(), maturityYears: range });
      view.unmount();
    }
  });

  it('clears the range when the pressed choice is pressed again', () => {
    const onChange = vi.fn();
    render(
      <FilterRail
        filters={{ ...emptyFilters(), maturityYears: ['1', '3'] }}
        facets={null}
        issuerSearch=""
        onIssuerSearchChange={vi.fn()}
        onChange={onChange}
      />,
    );
    const chip = screen.getByRole('button', { name: '1–3 years' });
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(chip);
    expect(onChange).toHaveBeenCalledWith(emptyFilters());
  });
});
