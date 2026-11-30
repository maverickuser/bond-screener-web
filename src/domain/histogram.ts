// Histogram bars of the coupon and maturity ranges (LLD 4.2): the facets' bins as the rail draws
// them. Counts are the API's; only each bar's height relative to the tallest bar is derived here.
import { canonicalRange, gridValues, type BoundRange, type RangeKind } from './filters';
import { formatNumber } from './format';
import type { FacetsView } from './viewTypes';

/** HistogramBar is one bin as drawn: its label, the API's count, height and whether it is selected. */
export interface HistogramBar {
  readonly label: string;
  readonly count: number;
  /**
   * heightPercent is the count as a whole percent of the tallest bin's count: 0 for an empty bin, and
   * at least 1 for a bin with any bond, so it never looks empty.
   */
  readonly heightPercent: number;
  /** inRange is true when the bin overlaps the selected range (every bin for the whole range). */
  readonly inRange: boolean;
}

/** Histograms are the two histograms of a facets response, all histogramBars reads. */
export type Histograms = Pick<FacetsView, 'couponHistogram' | 'maturityHistogram'>;

/** QuarterBin is a bin in 0.25 steps of its range; `to` is exclusive and null for the open last bin. */
interface QuarterBin {
  readonly from: number;
  readonly to: number | null;
  readonly count: number;
  readonly label: string;
}

/** binLabel returns "8% to 8.5%" for a closed bin and "15.5% and above" for the open last bin. */
function binLabel(from: number, to: number | null, unit: string): string {
  return to === null
    ? `${formatNumber(from)}${unit} and above`
    : `${formatNumber(from)}${unit} to ${formatNumber(to)}${unit}`;
}

/** quarterBins returns a range's bins in 0.25 steps: coupon percent times 4, maturity months over 3. */
function quarterBins(facets: Histograms, kind: RangeKind): readonly QuarterBin[] {
  if (kind === 'coupon') {
    return facets.couponHistogram.bins.map((bin) => ({
      from: bin.from * 4,
      to: bin.to === null ? null : bin.to * 4,
      count: bin.count,
      label: binLabel(bin.from, bin.to, '%'),
    }));
  }
  return facets.maturityHistogram.bins.map((bin) => ({
    from: bin.fromMonths / 3,
    to: bin.toMonths === null ? null : bin.toMonths / 3,
    count: bin.count,
    label: binLabel(bin.fromMonths / 12, bin.toMonths === null ? null : bin.toMonths / 12, ' yrs'),
  }));
}

/**
 * histogramBars returns the bars of a range's histogram in the API's bin order. A bin is in range
 * when it overlaps the selected bounds; a top bound at the range's top has no upper bound.
 */
export function histogramBars(
  facets: Histograms,
  kind: RangeKind,
  range: BoundRange,
): readonly HistogramBar[] {
  const bins = quarterBins(facets, kind);
  const tallest = Math.max(0, ...bins.map((bin) => bin.count));
  const selected = canonicalRange(range, kind);
  const grid = gridValues(kind);
  const min = selected === null ? 0 : grid.indexOf(selected[0]);
  const max = selected === null ? grid.length - 1 : grid.indexOf(selected[1]);
  return bins.map((bin) => ({
    label: bin.label,
    count: bin.count,
    heightPercent: bin.count === 0 ? 0 : Math.max(1, Math.round((bin.count * 100) / tallest)),
    inRange: (bin.to === null || bin.to > min) && (max === grid.length - 1 || bin.from <= max),
  }));
}
