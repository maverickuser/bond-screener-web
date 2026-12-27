// The search box (LLD 4.2): free text of at most MAX_SEARCH_LENGTH characters, with up to six of the
// facets' issuers that contain the text as suggestions. Picking one adds it and clears the text.
import {
  MAX_ISSUERS,
  MAX_SEARCH_LENGTH,
  normaliseSearch,
  type ScreenerFilters,
} from '../domain/filters';
import { formatNumber } from '../domain/format';
import { issuerLabel } from '../domain/issuerNames';
import { toggleValue } from '../domain/tags';
import type { FacetsView } from '../domain/viewTypes';

/** MAX_SUGGESTIONS is how many issuer suggestions the box lists. */
export const MAX_SUGGESTIONS = 6;

/** SearchBoxProps describe the filters, the facets' issuers (null before facets) and the change. */
export interface SearchBoxProps {
  readonly filters: ScreenerFilters;
  readonly issuers: FacetsView['issuers'] | null;
  readonly onChange: (filters: ScreenerFilters) => void;
}

/**
 * SearchBox renders the search input, which refuses text past MAX_SEARCH_LENGTH, and the issuers
 * whose names (as sent or as shown) contain the typed text (trimmed, ignoring case), not yet selected, in the facets' order. With
 * MAX_ISSUERS selected, suggestions are disabled.
 */
export function SearchBox({ filters, issuers, onChange }: SearchBoxProps) {
  const text = normaliseSearch(filters.q).toLowerCase();
  const suggestions =
    text === ''
      ? []
      : (issuers ?? [])
          .filter(
            (issuer) =>
              [issuer.name, issuerLabel(issuer.name)].some((name) =>
                name.toLowerCase().includes(text),
              ) && !filters.issuers.includes(issuer.name),
          )
          .slice(0, MAX_SUGGESTIONS);
  const full = new Set(filters.issuers).size >= MAX_ISSUERS;
  return (
    <span className="search-box">
      <input
        type="search"
        aria-label="Search bond name, issuer, ISIN or BSE code"
        placeholder="Search bond name, issuer, ISIN or BSE code"
        autoComplete="off"
        maxLength={MAX_SEARCH_LENGTH}
        value={filters.q}
        onChange={(event) => {
          if (event.target.value.length <= MAX_SEARCH_LENGTH) {
            onChange({ ...filters, q: event.target.value });
          }
        }}
      />
      {suggestions.length > 0 && (
        <ul className="search-suggestions" aria-label="Issuer suggestions">
          {suggestions.map((issuer) => (
            <li key={issuer.name}>
              <button
                type="button"
                disabled={full}
                onClick={() => {
                  onChange({ ...toggleValue(filters, 'issuers', issuer.name), q: '' });
                }}
              >
                {issuerLabel(issuer.name)}{' '}
                <span className="search-suggestion-count">
                  {`${formatNumber(issuer.count)} ${issuer.count === 1 ? 'bond' : 'bonds'}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}
