// U-WEB-14: the row detail lists every AC-13 field, every agency's current rating, "Default on
// record" naming each agency rated D, and "Not on record" for nulls and the fields with no source
// (LLD 4.2, AC-7, AC-13); only the bond page shows the outstanding face value (decision 0012).
// U-WEB-21: the bond page's How to buy card, with the price-age, matured and thin-trading lines.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BondView, RatingView } from '../domain/viewTypes';
import {
  BondDetail,
  COPY_LABELS,
  ALL_DETAILS_LABEL,
  FEWER_DETAILS_LABEL,
  FULL_DETAILS_LABEL,
  RESTRICTED_NOTE,
  type HowToBuyLines,
} from './BondDetail';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const CRISIL_AAA: RatingView = {
  grade: 'AAA',
  notch: 'AAA',
  text: 'CRISIL AAA/Stable',
  agency: 'CRISIL',
  agencyName: 'CRISIL Ratings',
  ratingDate: '2026-06-08',
  outlook: 'Stable',
};

const ICRA_D: RatingView = {
  grade: 'DEFAULT',
  notch: 'D',
  text: null,
  agency: 'ICRA',
  agencyName: null,
  ratingDate: '2026-10-01',
  outlook: null,
};

const BOND: BondView = {
  isin: 'INE001A07AB1',
  issuerName: 'Example Finance Limited',
  bseScripCode: '958123',
  rating: CRISIL_AAA,
  ratings: [CRISIL_AAA, ICRA_D],
  couponRate: { value: 8.94, unit: 'PERCENT' },
  incomePerLakhFaceValuePerYear: 8940,
  interestFrequency: 'MONTHLY',
  structure: 'REGULAR',
  redemptionDate: '2029-06-08',
  timeToMaturity: { value: 2.5, unit: 'YEARS' },
  matured: false,
  lastTrade: { tradeDate: '2026-11-27', closePrice: 114200.5, faceValue: 100000, tradedVolume: 14 },
  tradedVolume: 120,
  backing: 'UNSECURED',
  repaymentPriority: 'SUBORDINATED',
  issuerType: 'NON_PSU',
  defaultOnRecord: true,
  creditEnhanced: false,
  scheduleNote: null,
  noYieldReason: null,
  ytm: { value: 0.0769, percent: 7.69, reason: null },
  bseShortName: null,
  industry: null,
  taxTreatment: 'NOT_KNOWN',
  sharesListed: 'NOT_KNOWN',
};

/** FACE is the outstanding face value text as BondPage fills it. */
const FACE = { main: '₹600 per bond', sub: 'After the part repayment due on 10 Jun 2026' };

/** LINES are the How to buy lines as BondPage fills them, none emphasised and no warning line. */
const LINES: HowToBuyLines = {
  priceAge: { text: 'Its last trade was on 27 Nov 2026 (1 day ago).', emphasised: false },
  matured: null,
  thinTrading: null,
};

/** fields returns the detail's description list as [label, value] pairs. */
function fields(): string[][] {
  return Array.from(document.querySelectorAll('.bond-detail dl > div')).map((field) => [
    field.querySelector('dt')?.textContent ?? '',
    field.querySelector('dd')?.textContent ?? '',
  ]);
}

/** agencyRows returns the cells of the every-agency table. */
function agencyRows(): string[][] {
  const table = screen.getByRole('table', { name: "Every agency's current rating" });
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent ?? ''),
    );
}

describe('U-WEB-14 BondDetail', () => {
  it('lists every AC-13 field and "Not on record" for the fields with no source', () => {
    render(<BondDetail bond={BOND} id="detail-1" />);

    expect(fields()).toEqual([
      ['ISIN', 'INE001A07AB1'],
      ['BSE scrip code', '958123'],
      ['Rating', 'AAA'],
      ['Rating agency', 'CRISIL'],
      ['Rating date', '8 Jun 2026'],
      ['Outlook', 'Stable'],
      ['Security', 'Unsecured'],
      ['Repayment priority', 'Subordinated'],
      ['Issuer type', 'Non-PSU'],
      ['Credit enhancement', 'None on record'],
      ['Last-day volume', '14'],
      ['Last price date', '27 Nov 2026'],
      ['Price of one bond', '₹1,14,200.50'],
      ['Face value', '₹1,00,000'],
      ['Income per ₹1 lakh face value / yr', '₹8,940.00'],
      ['BSE short name', 'Not on record'],
      ['Tax treatment', 'Not known'],
      ["Issuer's shares", 'Not known'],
    ]);
    // A list row carries no outstanding face value (decision 0012), so the row has no such field
    expect(screen.queryByText(/Outstanding/)).toBeNull();
    expect(document.getElementById('detail-1')).not.toBeNull();
  });

  it("lists every agency's current rating with its date and outlook", () => {
    render(<BondDetail bond={BOND} id="detail-1" />);

    expect(agencyRows()).toEqual([
      ['CRISIL', 'AAA', '8 Jun 2026', 'Stable'],
      ['ICRA', 'D', '1 Oct 2026', 'Not on record'],
    ]);
  });

  it('shows "Default on record" naming each agency rated D, though the lead rating is AAA', () => {
    const care: RatingView = { ...ICRA_D, agency: 'CARE', agencyName: 'CARE Ratings' };
    render(<BondDetail bond={{ ...BOND, ratings: [CRISIL_AAA, ICRA_D, care] }} id="d" />);

    expect(screen.getByText('Default on record')).toBeTruthy();
    expect(
      Array.from(document.querySelectorAll('.detail-default li')).map((item) => item.textContent),
    ).toEqual(['ICRA rates this bond D', 'CARE rates this bond D']);
  });

  it('shows one note per unnamed agency rated D, without duplicate keys (review R2)', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const other: RatingView = { ...ICRA_D, agency: 'OTHER', agencyName: null };
    render(<BondDetail bond={{ ...BOND, ratings: [CRISIL_AAA, other, other] }} id="d" />);

    expect(
      Array.from(document.querySelectorAll('.detail-default li')).map((item) => item.textContent),
    ).toEqual(['Others rates this bond D', 'Others rates this bond D']);
    expect(errors).not.toHaveBeenCalled();
  });

  it('shows no default note without a default on record', () => {
    render(<BondDetail bond={{ ...BOND, defaultOnRecord: false, ratings: [CRISIL_AAA] }} id="d" />);

    expect(screen.queryByText('Default on record')).toBeNull();
    expect(screen.queryByText(/rates this bond D/)).toBeNull();
  });

  it('shows "Not on record" for every null, including income of a part-repayment bond', () => {
    const bare: BondView = {
      ...BOND,
      bseScripCode: null,
      rating: null,
      ratings: [],
      incomePerLakhFaceValuePerYear: null,
      structure: 'PART_REPAYMENT',
      lastTrade: { tradeDate: '2026-11-27', closePrice: null, faceValue: null, tradedVolume: null },
      defaultOnRecord: false,
      creditEnhanced: false,
      scheduleNote: null,
      ytm: { value: 0.0769, percent: 7.69, reason: null },
      bseShortName: null,
      industry: null,
      taxTreatment: 'NOT_KNOWN',
      sharesListed: 'NOT_KNOWN',
    };
    render(<BondDetail bond={bare} id="d" />);

    expect(Object.fromEntries(fields())).toMatchObject({
      'BSE scrip code': 'Not on record',
      Rating: 'Unrated',
      'Rating agency': 'Not on record',
      'Rating date': 'Not on record',
      Outlook: 'Not on record',
      'Last-day volume': 'Not on record',
      'Price of one bond': 'Not on record',
      'Face value': 'Not on record',
      'Income per ₹1 lakh face value / yr': 'Not on record',
    });
    expect(screen.getByText('No agency rating on record')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('U-WEB-14 BondDetail on the bond page (decision 0012)', () => {
  it('shows "Outstanding face value" with the text and basis line BondPage gives it', () => {
    render(<BondDetail bond={BOND} id="d" pageLink={false} outstandingFaceValue={FACE} />);

    const field = required(screen.getByText('Outstanding face value').closest('div'));
    expect(field.querySelector('dd')?.textContent).toBe(
      '₹600 per bondAfter the part repayment due on 10 Jun 2026',
    );
    expect(field.querySelector('.detail-field-sub')?.textContent).toBe(
      'After the part repayment due on 10 Jun 2026',
    );
    expect(fields().map(([label]) => label)).not.toContain('Outstanding principal');
  });

  it('shows "Not on record" with no second line for a null face value', () => {
    const face = { main: 'Not on record', sub: null };
    render(<BondDetail bond={BOND} id="d" pageLink={false} outstandingFaceValue={face} />);

    const field = required(screen.getByText('Outstanding face value').closest('div'));
    expect(field.querySelector('dd')?.textContent).toBe('Not on record');
    expect(field.querySelector('.detail-field-sub')).toBeNull();
  });
});

describe('U-WEB-21 How to buy on the bond page (decisions 0003, 0008)', () => {
  /** card returns the How to buy region. */
  function card(): HTMLElement {
    return screen.getByRole('region', { name: 'How to buy' });
  }

  it('says where to buy, the ISIN, the minimum at the last price and to use a limit order', () => {
    render(<BondDetail bond={{ ...BOND, repaymentPriority: 'SENIOR' }} id="d" pageLink={false} />);

    const text = card().textContent;
    expect(text).toContain('Listed bond. Buy it on the exchange through your broker.');
    expect(text).toContain('ISIN INE001A07AB1');
    expect(text).toContain('Minimum: 1 bond, about ₹1,14,200.50 at its last trade on 27 Nov 2026.');
    expect(text).toContain('place a limit order');
    expect(within(card()).queryByText(/restricted to certain investors/)).toBeNull();
    expect(within(card()).queryByRole('button')).toBeNull();
  });

  it('says only "Minimum: 1 bond." without a last price', () => {
    const bond: BondView = { ...BOND, lastTrade: { ...BOND.lastTrade, closePrice: null } };
    render(<BondDetail bond={bond} id="d" pageLink={false} />);

    expect(card().textContent).toContain('Minimum: 1 bond.');
    expect(card().textContent).not.toContain('about');
  });

  it.each([
    ['a subordinated bond', { ...BOND, repaymentPriority: 'SUBORDINATED' as const }],
    [
      'a face value of ₹10 lakh',
      {
        ...BOND,
        repaymentPriority: 'SENIOR' as const,
        lastTrade: { ...BOND.lastTrade, faceValue: 1_000_000 },
      },
    ],
  ])('adds the restricted-issue note for %s', (_name, bond) => {
    render(<BondDetail bond={bond} id="d" pageLink={false} />);

    expect(within(card()).getByText(RESTRICTED_NOTE)).toBeTruthy();
  });

  it('copies the ISIN and says it was copied', async () => {
    const copyText = vi.fn(() => Promise.resolve());
    render(<BondDetail bond={BOND} id="d" copyText={copyText} pageLink={false} />);

    fireEvent.click(screen.getByRole('button', { name: COPY_LABELS.idle }));

    expect(copyText).toHaveBeenCalledWith('INE001A07AB1');
    expect(await screen.findByRole('button', { name: COPY_LABELS.copied })).toBeTruthy();
  });

  it('shows the price-age line under the minimum, plain when the price is not stale', () => {
    render(
      <BondDetail
        bond={{ ...BOND, repaymentPriority: 'SENIOR' }}
        id="d"
        pageLink={false}
        howToBuyLines={LINES}
      />,
    );

    const paragraphs = [...card().querySelectorAll('p')].map((p) => p.textContent);
    const minimum = paragraphs.findIndex((text) => text?.startsWith('Minimum: 1 bond') === true);
    expect(paragraphs[minimum + 1]).toBe('Its last trade was on 27 Nov 2026 (1 day ago).');
    const line = required(
      within(card())
        .getByText(/Its last trade was on/)
        .closest('p'),
    );
    expect(line.classList.contains('how-to-buy-note')).toBe(false);
    expect(line.querySelector('strong')).toBeNull();
    expect(card().querySelectorAll('.how-to-buy-note')).toHaveLength(0);
  });

  it('emphasises the price-age line on the warning palette exactly when priceStale is true', () => {
    const text =
      'Its last trade was on 1 Jul 2026 (150 days ago). The price may have changed since.';
    const lines = { ...LINES, priceAge: { text, emphasised: true } };
    render(<BondDetail bond={BOND} id="d" pageLink={false} howToBuyLines={lines} />);

    const strong = required(within(card()).getByText(text));
    expect(strong.tagName).toBe('STRONG');
    expect(strong.closest('p')?.classList.contains('how-to-buy-note')).toBe(true);
  });

  it('adds the matured and thin-trading lines on the warning palette, before the limit order', () => {
    const matured = 'This bond matured on 15 Oct 2026; it may no longer trade.';
    const thin =
      'No units traded on BSE in the 3 months up to 27 Nov 2026. You may find few sellers.';
    render(
      <BondDetail
        bond={{ ...BOND, repaymentPriority: 'SENIOR' }}
        id="d"
        pageLink={false}
        howToBuyLines={{ ...LINES, matured, thinTrading: thin }}
      />,
    );

    const paragraphs = [...card().querySelectorAll('p')].map((p) => p.textContent ?? '');
    const at = (start: string) => paragraphs.findIndex((text) => text.startsWith(start));
    expect(at('Its last trade')).toBeLessThan(at('This bond matured'));
    expect(at('This bond matured')).toBeLessThan(at('No units traded'));
    expect(at('No units traded')).toBeLessThan(at('Search for this ISIN'));
    const notes = [...card().querySelectorAll('.how-to-buy-note')].map((p) => p.textContent);
    expect(notes).toEqual([matured, thin]);
  });

  it('shows no line the page did not give: no age, not matured, not thinly traded', () => {
    render(
      <BondDetail
        bond={BOND}
        id="d"
        pageLink={false}
        howToBuyLines={{ ...LINES, priceAge: null }}
      />,
    );

    expect(within(card()).queryByText(/Its last trade was on/)).toBeNull();
    expect(within(card()).queryByText(/matured/)).toBeNull();
    expect(within(card()).queryByText(/No units traded/)).toBeNull();
  });

  it('asks the reader to copy by hand when the clipboard refuses', async () => {
    const copyText = vi.fn(() => Promise.reject(new Error('denied')));
    render(<BondDetail bond={BOND} id="d" copyText={copyText} pageLink={false} />);

    fireEvent.click(screen.getByRole('button', { name: COPY_LABELS.idle }));

    expect(await screen.findByRole('button', { name: COPY_LABELS.failed })).toBeTruthy();
  });
});

/** required returns a value the test expects to exist, and fails the test when it does not. */
function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) {
    throw new Error('expected a value');
  }
  return value;
}

describe('U-WEB-27 row detail like the reference design (decision 0008)', () => {
  it('has no How to buy card, and ends with the View full details link to the bond page', () => {
    const { container } = render(
      <BondDetail bond={BOND} id="d" copyText={() => Promise.resolve()} />,
    );

    expect(screen.queryByRole('region', { name: 'How to buy' })).toBeNull();
    expect(screen.queryByRole('button', { name: COPY_LABELS.idle })).toBeNull();
    const link = screen.getByRole('link', { name: FULL_DETAILS_LABEL });
    expect(link.getAttribute('href')).toBe('/?bond=INE001A07AB1');
    expect(container.querySelector('.bond-detail')?.lastElementChild).toBe(link);
  });

  it('shows the Cash flow section after the fields and before the ratings', () => {
    const { container } = render(
      <BondDetail bond={BOND} id="d" cashFlow={<section aria-label="Cash flow slot" />} />,
    );

    const parts = [...(container.querySelector('.bond-detail')?.children ?? [])];
    const slot = screen.getByRole('region', { name: 'Cash flow slot' });
    expect(parts.indexOf(slot)).toBeGreaterThan(
      parts.indexOf(required(container.querySelector('dl'))),
    );
    expect(parts.indexOf(slot)).toBeLessThan(parts.indexOf(screen.getByRole('table')));
  });

  it('on the page has no link, and puts the Cash flow section first and How to buy after the fields', () => {
    render(
      <BondDetail
        bond={BOND}
        id="d"
        pageLink={false}
        cashFlow={<section aria-label="Cash flow slot" />}
      />,
    );

    expect(screen.queryByRole('link', { name: FULL_DETAILS_LABEL })).toBeNull();
    const card = screen.getByRole('region', { name: 'How to buy' });
    const slot = screen.getByRole('region', { name: 'Cash flow slot' });
    expect(slot.nextElementSibling?.id).toBe('bond-details');
    expect(slot.nextElementSibling?.nextElementSibling).toBe(card);
  });
});

describe('U-WEB-14, U-WEB-42 BondDetail bond-page data of a row (decision 0018)', () => {
  const bond = {
    ...BOND,
    bseShortName: '958AAA31',
    industry: 'Housing Finance Company',
    taxTreatment: 'TAX_FREE',
    sharesListed: 'NOT_LISTED',
  } as const;

  it('shows the short name, industry, tax treatment and shares, and no NSE symbol', () => {
    render(<BondDetail bond={bond} id="detail-1" />);

    expect(fields().slice(-4)).toEqual([
      ['BSE short name', '958AAA31'],
      ['Industry', 'Housing Finance Company'],
      ['Tax treatment', 'Tax-free'],
      ["Issuer's shares", 'Shares not listed'],
    ]);
    expect(screen.queryByText('NSE symbol')).toBeNull();
    expect(screen.queryByText('BSE security name')).toBeNull();
  });

  it("leaves a row's fields off the bond page, which shows its own", () => {
    render(<BondDetail bond={bond} id="detail-1" pageLink={false} />);

    expect(screen.queryByText('BSE short name')).toBeNull();
    expect(screen.queryByText('NSE symbol')).toBeNull();
  });
});

describe('U-WEB-64 BondDetail short key details on the page (decision 0043)', () => {
  it('shows a short set, and every field after "Show all details"', () => {
    render(<BondDetail bond={BOND} id="d" pageLink={false} />);
    const shown = () =>
      [...document.querySelectorAll('.detail-field:not([hidden]) dt')].map((dt) => dt.textContent);
    const all = document.querySelectorAll('.detail-field').length;

    expect(shown()).toEqual(['ISIN', 'Security']);
    const button = screen.getByRole('button', { name: ALL_DETAILS_LABEL });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(shown()).toHaveLength(all);
    expect(button.textContent).toBe(FEWER_DETAILS_LABEL);
    fireEvent.click(button);
    expect(shown()).toEqual(['ISIN', 'Security']);
  });

  it('hides nothing in a row', () => {
    render(<BondDetail bond={BOND} id="d" />);

    expect(document.querySelectorAll('.detail-field[hidden]')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: ALL_DETAILS_LABEL })).toBeNull();
  });
});
