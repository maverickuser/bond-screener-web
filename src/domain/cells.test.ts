// U-WEB-14 (cell text): the text of bond and group cells, card fields and the recorded-default notes
// (LLD 3.1, AC-11, AC-12, AC-13).
import { describe, expect, it } from 'vitest';
import {
  agencyText,
  bondCellParts,
  bondCellText,
  defaultNotes,
  groupCellText,
  groupCounts,
  groupMoreErrorText,
  groupMoreRetryText,
  groupMoreText,
  ratingText,
} from './cells';
import { COLUMN_IDS } from './columns';
import type { BondView, IssuerGroupView, RatingView } from './viewTypes';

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
  ratingDate: null,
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
  tradedVolume: 123456,
  backing: 'SECURED',
  repaymentPriority: 'SENIOR',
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

const GROUP: IssuerGroupView = {
  groupKey: 'i.RXhhbXBsZQ',
  issuerName: 'Example Finance Limited',
  bondCount: 12,
  bestRating: { grade: 'AAA', notch: 'AAA' },
  worstRating: { grade: 'AA', notch: 'AA-' },
  couponRange: { min: { value: 7.5, unit: 'PERCENT' }, max: { value: 9, unit: 'PERCENT' } },
  maturityRange: { earliest: '2027-06-08', latest: '2032-06-08' },
  tradedVolume: 1234567,
  issuerType: 'GOVERNMENT_PSU',
  defaultOnRecordCount: 2,
  bond: null,
};

describe('U-WEB-14 cell text', () => {
  it('formats every column of a bond row as sent', () => {
    expect(COLUMN_IDS.map((id) => bondCellText(id, BOND))).toEqual([
      'Example Finance Limited',
      '7.69%',
      'AAA · CRISIL',
      '8.94% · Pays monthly',
      '8 Jun 2029 · 2.5 yrs left',
      '₹1,14,200.50 · ₹1,00,000',
      '1,23,456',
      '₹8,940.00',
      'Secured',
      '8 Jun 2026 · Stable',
      'Non-PSU',
    ]);
  });

  it('U-WEB-39: the YTM column is the percent as sent, or "Not applicable" for a reason', () => {
    const none = (reason: 'NOT_YET_COMPUTED' | null) => ({ value: null, percent: null, reason });

    expect(bondCellText('ytm', BOND)).toBe('7.69%');
    expect(bondCellText('ytm', { ...BOND, ytm: none('NOT_YET_COMPUTED') })).toBe(
      'Not applicable · Not worked out yet',
    );
    expect(bondCellText('ytm', { ...BOND, ytm: none(null) })).toBe('Not on record');
    expect(groupCellText('ytm', GROUP)).toBe('');
  });

  it('shows "Not on record" once for a missing pair and "Unrated" without a lead rating', () => {
    const bare: BondView = {
      ...BOND,
      issuerName: null,
      rating: null,
      couponRate: null,
      incomePerLakhFaceValuePerYear: null,
      redemptionDate: null,
      timeToMaturity: null,
      lastTrade: { tradeDate: '2026-11-27', closePrice: null, faceValue: null, tradedVolume: null },
    };

    expect(COLUMN_IDS.map((id) => bondCellText(id, bare))).toEqual([
      'Not on record',
      '7.69%',
      'Unrated',
      'Not on record · Pays monthly',
      'Not on record',
      'Not on record',
      '1,23,456',
      'Not on record',
      'Secured',
      'Not on record',
      'Non-PSU',
    ]);
  });

  it('formats a group row: best to worst rating, ranges, summed volume and issuer type (AC-11)', () => {
    expect(COLUMN_IDS.map((id) => groupCellText(id, GROUP))).toEqual([
      'Example Finance Limited',
      '',
      'AAA to AA-',
      '7.5% to 9%',
      '8 Jun 2027 to 8 Jun 2032',
      '',
      '12,34,567',
      '',
      '',
      '',
      'Government/PSU',
    ]);
    expect(groupCounts(GROUP)).toEqual(['12 bonds', '2 with a default on record']);
  });

  it('shows one value for an equal range, and "Not on record" or "Unrated" for missing aggregates', () => {
    const narrow: IssuerGroupView = {
      ...GROUP,
      worstRating: { grade: 'AAA', notch: 'AAA' },
      couponRange: { min: { value: 9, unit: 'PERCENT' }, max: { value: 9, unit: 'PERCENT' } },
      maturityRange: { earliest: '2027-06-08', latest: '2027-06-08' },
    };
    const empty: IssuerGroupView = {
      ...GROUP,
      issuerName: null,
      bondCount: 1,
      bestRating: null,
      worstRating: null,
      couponRange: null,
      maturityRange: null,
      defaultOnRecordCount: 0,
    };

    expect(
      (['rating', 'coupon', 'maturity'] as const).map((id) => groupCellText(id, narrow)),
    ).toEqual(['AAA', '9%', '8 Jun 2027']);
    expect(
      (['bond', 'rating', 'coupon', 'maturity'] as const).map((id) => groupCellText(id, empty)),
    ).toEqual(['Not on record', 'Unrated', 'Not on record', 'Not on record']);
    expect(groupCounts(empty)).toEqual(['1 bond']);
  });

  it('names a rating by notch, else grade, and a known agency by its short label', () => {
    expect(ratingText({ ...CRISIL_AAA, notch: null, grade: 'UNRATED' })).toBe('Unrated');
    expect(ratingText({ grade: 'BELOW_BBB', notch: 'BB+' })).toBe('BB+');
    expect(agencyText(ICRA_D)).toBe('ICRA');
    expect(agencyText({ ...CRISIL_AAA, agencyName: 'CRISIL RATINGS LIMITED' })).toBe('CRISIL');
    expect(agencyText({ ...ICRA_D, agency: 'INDIA_RATINGS', agencyName: 'INDIA RATING' })).toBe(
      'India Ratings',
    );
    expect(agencyText({ ...ICRA_D, agency: 'OTHER', agencyName: 'Acuite Ratings' })).toBe(
      'Acuite Ratings',
    );
    expect(agencyText({ ...ICRA_D, agency: 'OTHER' })).toBe('Others');
  });

  it('splits a two-part cell into its main value and second line', () => {
    expect(bondCellParts('coupon', BOND)).toEqual({
      main: '8.94%',
      sub: 'Pays monthly',
    });
    expect(bondCellParts('rating', BOND)).toEqual({ main: 'AAA', sub: 'CRISIL' });
    expect(bondCellParts('rating', { ...BOND, rating: null })).toEqual({
      main: 'Unrated',
      sub: null,
    });
    expect(bondCellParts('volume', BOND).sub).toBeNull();
    expect(bondCellParts('ratedOn', { ...BOND, rating: { ...ICRA_D, ratingDate: null } })).toEqual({
      main: 'Not on record',
      sub: null,
    });
  });

  it('names each agency rating the bond D, even when the lead rating is not D (AC-13)', () => {
    const care: RatingView = { ...ICRA_D, agency: 'CARE', agencyName: 'CARE Ratings' };

    expect(defaultNotes({ ...BOND, ratings: [CRISIL_AAA, ICRA_D, care] })).toEqual([
      'ICRA rates this bond D',
      'CARE rates this bond D',
    ]);
    expect(defaultNotes({ ...BOND, defaultOnRecord: false })).toEqual([]);
  });
});

describe('U-WEB-05 group paging text (LLD 4.2)', () => {
  it('names the issuer, or "this group", and shows no number', () => {
    expect(groupMoreText(GROUP)).toBe('Show more bonds in Example Finance Limited');
    expect(groupMoreText({ ...GROUP, issuerName: null })).toBe('Show more bonds in this group');
    expect(groupMoreRetryText(GROUP)).toBe('Retry loading more bonds in Example Finance Limited');
    expect(groupMoreRetryText({ ...GROUP, issuerName: null })).toBe(
      'Retry loading more bonds in this group',
    );
    expect(groupMoreErrorText(GROUP)).toBe('Could not load more bonds in Example Finance Limited.');
    expect(groupMoreErrorText({ ...GROUP, issuerName: null })).toBe(
      'Could not load more bonds in this group.',
    );
  });
});
