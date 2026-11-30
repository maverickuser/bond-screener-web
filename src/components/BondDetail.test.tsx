// U-WEB-14: the row detail lists every AC-13 field, every agency's current rating, "Default on
// record" naming each agency rated D, and "Not on record" for nulls and the fields with no source
// (LLD 4.2, AC-7, AC-13).
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BondView, RatingView } from '../domain/viewTypes';
import { BondDetail } from './BondDetail';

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
  matured: false,
  lastTrade: { tradeDate: '2026-11-27', closePrice: 114200.5, faceValue: 100000, tradedVolume: 14 },
  tradedVolume: 120,
  backing: 'UNSECURED',
  repaymentPriority: 'SUBORDINATED',
  issuerType: 'NON_PSU',
  defaultOnRecord: true,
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
      ['Rating agency', 'CRISIL Ratings'],
      ['Rating date', '8 Jun 2026'],
      ['Outlook', 'Stable'],
      ['Security', 'Unsecured'],
      ['Repayment priority', 'Subordinated'],
      ['Issuer type', 'Non-PSU'],
      ['Last-day volume', '14'],
      ['Last price date', '27 Nov 2026'],
      ['Price of one bond', '₹1,14,200.5'],
      ['Face value', '₹1,00,000'],
      ['Income per ₹1 lakh face value / yr', '₹8,940'],
      ['NSE symbol', 'Not on record'],
      ['BSE security name', 'Not on record'],
      ['Outstanding principal', 'Not on record'],
    ]);
    expect(document.getElementById('detail-1')).not.toBeNull();
  });

  it("lists every agency's current rating with its date and outlook", () => {
    render(<BondDetail bond={BOND} id="detail-1" />);

    expect(agencyRows()).toEqual([
      ['CRISIL Ratings', 'AAA', '8 Jun 2026', 'Stable'],
      ['ICRA', 'D', '1 Oct 2026', 'Not on record'],
    ]);
  });

  it('shows "Default on record" naming each agency rated D, though the lead rating is AAA', () => {
    const care: RatingView = { ...ICRA_D, agency: 'CARE', agencyName: 'CARE Ratings' };
    render(<BondDetail bond={{ ...BOND, ratings: [CRISIL_AAA, ICRA_D, care] }} id="d" />);

    expect(screen.getByText('Default on record')).toBeTruthy();
    expect(
      Array.from(document.querySelectorAll('.detail-default li')).map((item) => item.textContent),
    ).toEqual(['ICRA rates this bond D', 'CARE Ratings rates this bond D']);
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
