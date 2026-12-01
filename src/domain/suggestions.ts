// Empty-state suggestions (LLD 3.1, AC-15): for each active tag whose removal has a count derivable
// from the current facets response, the number of bonds without it; at most four, highest first,
// and none whose count is 0.
// Only the facet counts the API sent are summed; no row is counted in the browser.
import { activeTags, type ActiveTag, type ListField } from './tags';
import type { ScreenerFilters } from './filters';
import type { FacetCount, FacetsView } from './viewTypes';

/** MAX_SUGGESTIONS is the most suggestions the empty state shows. */
export const MAX_SUGGESTIONS = 4;

/** EmptyStateSuggestion is a tag to remove and the bonds that would match without it. */
export interface EmptyStateSuggestion {
  readonly tag: ActiveTag;
  readonly count: number;
}

/**
 * SINGLE_VALUED_GROUPS maps each list filter whose facet counts every bond exactly once to its
 * facets group. Agencies (a bond is counted under each agency) and issuers (only the top 40 are
 * listed) are left out, so they give no suggestion.
 */
const SINGLE_VALUED_GROUPS: Partial<Record<ListField, keyof FacetsView['groups']>> = {
  ratingGrades: 'ratingGrade',
  issuerTypes: 'issuerType',
  security: 'security',
  seniority: 'seniority',
  interestFrequencies: 'interestFrequency',
  structures: 'structure',
};

/** total returns the sum of the counts. */
function total(counts: readonly { readonly count: number }[]): number {
  return counts.reduce((sum, entry) => sum + entry.count, 0);
}

/** removalCount returns the bonds that would match without the tag, or null when not derivable. */
function removalCount(filters: ScreenerFilters, facets: FacetsView, tag: ActiveTag): number | null {
  if (tag.kind === 'range') {
    if (tag.field === 'coupon') {
      return total(facets.couponHistogram.bins) + facets.couponHistogram.unknownCount;
    }
    const maturity = facets.maturityHistogram;
    return total(maturity.bins) + maturity.unknownCount + maturity.maturedCount;
  }
  if (tag.kind !== 'value') {
    return null;
  }
  const group = SINGLE_VALUED_GROUPS[tag.field];
  if (group === undefined || new Set<string>(filters[tag.field]).size !== 1) {
    return null;
  }
  const counts: readonly FacetCount[] = facets.groups[group];
  return total(counts);
}

/**
 * emptyStateSuggestions returns up to four suggestions, highest count first; equal counts keep the
 * active tags' order. A suggestion whose count is 0 is left out: removing that filter would not help.
 */
export function emptyStateSuggestions(
  filters: ScreenerFilters,
  facets: FacetsView,
): readonly EmptyStateSuggestion[] {
  const suggestions: EmptyStateSuggestion[] = [];
  for (const tag of activeTags(filters)) {
    const count = removalCount(filters, facets, tag);
    if (count !== null && count > 0) {
      suggestions.push({ tag, count });
    }
  }
  return suggestions.sort((a, b) => b.count - a.count).slice(0, MAX_SUGGESTIONS);
}
