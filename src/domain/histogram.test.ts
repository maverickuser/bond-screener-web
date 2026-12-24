// U-WEB-18 (domain part): histogram bars keep the API's counts and bin order, label each bin, scale
// heights to the tallest bin and mark the bins the selected range overlaps (LLD 4.2).
import { describe, expect, it } from 'vitest';
import { emptyFilters } from './filters';
import { histogramBars } from './histogram';
import type { FacetsView } from './viewTypes';

/** facetsWith returns facets holding the given coupon and maturity bins. */
function facetsWith(
  couponBins: FacetsView['couponHistogram']['bins'],
  maturityBins: FacetsView['maturityHistogram']['bins'],
): FacetsView {
  return {
    latestTradeDate: null,
    asOfDate: '2026-11-30',
    latestTradeAgeDays: null,
    stale: null,
    totals: { matching: 0, ratedAOrBetter: 0, issuers: 0 },
    groups: {
      ratingGrade: [],
      ratingAgency: [],
      issuerType: [],
      security: [],
      seniority: [],
      interestFrequency: [],
      structure: [],
      taxTreatment: [],
      sharesListed: [],
    },
    issuers: [],
    industries: [],
    industryNotKnownCount: 0,
    couponHistogram: { bins: couponBins, unknownCount: 0 },
    priceHistogram: { bins: [], unknownCount: 0 },
    creditEnhancedCount: 0,
    maturityHistogram: { bins: maturityBins, unknownCount: 0, maturedCount: 0 },
  };
}

const FACETS = facetsWith(
  [
    { from: 0, to: 8, count: 10 },
    { from: 8, to: 8.5, count: 40 },
    { from: 8.5, to: 9, count: 0 },
    { from: 9, to: null, count: 3 },
  ],
  [
    { fromMonths: 0, toMonths: 6, count: 5 },
    { fromMonths: 6, toMonths: 12, count: 15 },
    { fromMonths: 114, toMonths: null, count: 1 },
  ],
);

describe('U-WEB-18 histogramBars', () => {
  it('labels coupon bins, keeps counts and scales heights to the tallest bin', () => {
    const bars = histogramBars(FACETS, 'coupon', emptyFilters().coupon);

    expect(bars).toEqual([
      { label: '0% to 8%', count: 10, heightPercent: 25, inRange: true },
      { label: '8% to 8.5%', count: 40, heightPercent: 100, inRange: true },
      { label: '8.5% to 9%', count: 0, heightPercent: 0, inRange: true },
      { label: '9% and above', count: 3, heightPercent: 8, inRange: true },
    ]);
  });

  it('labels maturity bins in years from whole months', () => {
    const bars = histogramBars(FACETS, 'maturityYears', emptyFilters().maturityYears);

    expect(bars.map((bar) => bar.label)).toEqual([
      '0 yrs to 0.5 yrs',
      '0.5 yrs to 1 yrs',
      '9.5 yrs and above',
    ]);
  });

  it('marks the bins a bounded range overlaps', () => {
    const bars = histogramBars(FACETS, 'coupon', ['8.25', '8.5']);

    expect(bars.map((bar) => bar.inRange)).toEqual([false, true, true, false]);
  });

  it('treats the top bound as no upper bound, so the open bin stays in range', () => {
    expect(histogramBars(FACETS, 'coupon', ['9', '16']).map((bar) => bar.inRange)).toEqual([
      false,
      false,
      false,
      true,
    ]);
    expect(histogramBars(FACETS, 'maturityYears', ['0.5', '10']).map((bar) => bar.inRange)).toEqual(
      [false, true, true],
    );
  });

  it('includes the bin a bounded maturity maximum ends on (review R2)', () => {
    expect(histogramBars(FACETS, 'maturityYears', ['0', '0.5']).map((bar) => bar.inRange)).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('gives a bin with any bond at least 1% of the height (review R5)', () => {
    const facets = facetsWith(
      [
        { from: 0, to: 8, count: 1000 },
        { from: 8, to: null, count: 1 },
      ],
      [],
    );

    expect(histogramBars(facets, 'coupon', ['0', '16']).map((bar) => bar.heightPercent)).toEqual([
      100, 1,
    ]);
  });

  it('treats an invalid range as the whole range and all-zero bins as zero height', () => {
    const zero = facetsWith([{ from: 0, to: null, count: 0 }], []);

    expect(histogramBars(zero, 'coupon', ['5', '1'])).toEqual([
      { label: '0% and above', count: 0, heightPercent: 0, inRange: true },
    ]);
    expect(histogramBars(zero, 'maturityYears', ['0', '10'])).toEqual([]);
  });
});
