// U-WEB-11: empty-state suggestions come from facet counts only: a single-valued group's only
// selection gives the group's sum, an active range its histogram's bins plus unknown (and matured)
// counts; agencies, issuers, the search text and flags give none; at most four, highest first (AC-15).
import { describe, expect, it } from 'vitest';
import { emptyFilters, type ScreenerFilters } from './filters';
import { emptyStateSuggestions, MAX_SUGGESTIONS } from './suggestions';
import type { FacetCount, FacetsView } from './viewTypes';

/** counts returns facet counts for the values V0, V1, … with the given counts. */
function counts(...values: readonly number[]): readonly FacetCount[] {
  return values.map((count, index) => ({ value: `V${index}`, count }));
}

/** facets returns a facets response whose group sums are distinct, with overrides. */
function facets(overrides: Partial<FacetsView> = {}): FacetsView {
  return {
    latestTradeDate: '2026-11-27',
    asOfDate: '2026-11-30',
    latestTradeAgeDays: 3,
    stale: false,
    totals: { matching: 0, ratedAOrBetter: 0, issuers: 0 },
    groups: {
      ratingGrade: counts(30, 20, 0),
      // A bond rated by several agencies is counted under each, so these add up past the total.
      ratingAgency: counts(400, 300),
      issuerType: counts(25, 15),
      security: counts(18, 12),
      seniority: counts(11, 9),
      interestFrequency: counts(6, 4),
      structure: counts(3, 2),
      taxTreatment: [],
      sharesListed: [],
    },
    issuers: [{ name: 'HDFC Bank Limited', count: 500 }],
    industries: [],
    industryNotKnownCount: 0,
    couponHistogram: {
      bins: [
        { from: 8, to: 8.5, count: 40 },
        { from: 8.5, to: null, count: 20 },
      ],
      unknownCount: 7,
    },
    priceHistogram: { bins: [], unknownCount: 0 },
    creditEnhancedCount: 0,
    maturityHistogram: {
      bins: [
        { fromMonths: 0, toMonths: 6, count: 50 },
        { fromMonths: 6, toMonths: null, count: 20 },
      ],
      unknownCount: 3,
      maturedCount: 0,
    },
    ...overrides,
  };
}

/** suggest returns "label → count" for each suggestion of the filters. */
function suggest(filters: Partial<ScreenerFilters>, response: FacetsView = facets()): string[] {
  return emptyStateSuggestions({ ...emptyFilters(), ...filters }, response).map(
    ({ tag, count }) => `${tag.label} → ${count}`,
  );
}

describe('U-WEB-11 emptyStateSuggestions', () => {
  it("gives a single-valued group's sum when its value is the group's only selection", () => {
    expect(suggest({ ratingGrades: ['AA'] })).toEqual(['Rating AA → 50']);
    expect(suggest({ issuerTypes: ['NON_PSU'] })).toEqual(['Non-PSU → 40']);
    expect(suggest({ security: ['SECURED'] })).toEqual(['Secured → 30']);
    expect(suggest({ seniority: ['SENIOR'] })).toEqual(['Senior → 20']);
    expect(suggest({ interestFrequencies: ['MONTHLY'] })).toEqual(['Pays monthly → 10']);
    expect(suggest({ structures: ['REGULAR'] })).toEqual(['Regular → 5']);
  });

  it('gives nothing for a group with two selections, and counts a repeated value once', () => {
    expect(suggest({ ratingGrades: ['AA', 'A'] })).toEqual([]);
    expect(suggest({ ratingGrades: ['AA', 'AA'] })).toEqual(['Rating AA → 50']);
  });

  it('gives an active coupon range its bins plus the unknown count', () => {
    expect(suggest({ coupon: ['8', '10'] })).toEqual(['Coupon 8% to 10% → 67']);
  });

  it('gives an active maturity range its bins plus the unknown and matured counts', () => {
    expect(suggest({ maturityYears: ['0', '1'] })).toEqual(['Maturity 0 to 1 yrs → 73']);
    const withMatured = facets({
      maturityHistogram: { ...facets().maturityHistogram, maturedCount: 9 },
    });

    expect(suggest({ maturityYears: ['0', '1'], includeMatured: true }, withMatured)).toEqual([
      'Maturity 0 to 1 yrs → 82',
    ]);
  });

  it('gives no suggestion for an agency, even when its counts add up past the total', () => {
    expect(suggest({ ratingAgencies: ['CRISIL'] })).toEqual([]);
  });

  it('gives no suggestion for an issuer, the search text or a flag', () => {
    expect(
      suggest({
        issuers: ['HDFC Bank Limited'],
        q: 'hdfc',
        includeMatured: true,
        hideDefaults: true,
      }),
    ).toEqual([]);
  });

  it('returns at most four, highest first', () => {
    expect(MAX_SUGGESTIONS).toBe(4);
    expect(
      suggest({
        structures: ['REGULAR'],
        seniority: ['SENIOR'],
        ratingGrades: ['AA'],
        coupon: ['8', '10'],
        issuerTypes: ['NON_PSU'],
        maturityYears: ['0', '1'],
        interestFrequencies: ['MONTHLY'],
      }),
    ).toEqual([
      'Maturity 0 to 1 yrs → 73',
      'Coupon 8% to 10% → 67',
      'Rating AA → 50',
      'Non-PSU → 40',
    ]);
  });

  it('leaves out a suggestion whose count is 0 (review R1)', () => {
    const noStructure = facets({ groups: { ...facets().groups, structure: counts(0, 0) } });

    expect(suggest({ structures: ['REGULAR'], seniority: ['SENIOR'] }, noStructure)).toEqual([
      'Senior → 20',
    ]);
  });

  it('returns nothing when every suggestion is 0 (review R1)', () => {
    const empty = facets({
      groups: { ...facets().groups, ratingGrade: counts(0, 0) },
      industries: [],
      industryNotKnownCount: 0,
      couponHistogram: { bins: [{ from: 8, to: null, count: 0 }], unknownCount: 0 },
    });

    expect(suggest({ ratingGrades: ['AA'], coupon: ['8', '10'] }, empty)).toEqual([]);
  });

  it('keeps the tag order for equal counts', () => {
    const tied = facets({
      groups: { ...facets().groups, security: counts(20), seniority: counts(20) },
    });

    expect(suggest({ seniority: ['SENIOR'], security: ['SECURED'] }, tied)).toEqual([
      'Secured → 20',
      'Senior → 20',
    ]);
  });
});

describe('U-WEB-46 no suggestion for the bond-page filters', () => {
  it('gives none for an industry, tax treatment or listed-shares tag', () => {
    expect(
      suggest({
        industries: ['Power Generation'],
        industryNotKnown: true,
        taxTreatments: ['TAX_FREE'],
        sharesListed: ['LISTED'],
      }),
    ).toEqual([]);
  });
});
