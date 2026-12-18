// The results header (LLD 4.2, AC-6, AC-9): the search box, the presets, the match summary from the
// facets totals, and the active filters as removable tags with "Clear all".
import type { ScreenerFilters } from '../domain/filters';
import { formatNumber, formatRatedAOrBetter } from '../domain/format';
import { activePresetOf, applyPreset, PRESET_LABELS, PRESETS } from '../domain/presets';
import { activeTags, clearAll, removeTag } from '../domain/tags';
import type { FacetsView } from '../domain/viewTypes';
import type { ReactNode } from 'react';
import { SearchBox } from './SearchBox';

/** ResultsHeaderProps describe the filters, the facets (null before the first response) and the change. */
export interface ResultsHeaderProps {
  readonly filters: ScreenerFilters;
  readonly facets: FacetsView | null;
  readonly onChange: (filters: ScreenerFilters) => void;
  /** options render beside the match summary: App passes the toolbar (decision 0010). */
  readonly options?: ReactNode;
}

/** counted returns "1 bond" or "1,234 bonds": a count with its noun, singular for one. */
function counted(count: number, one: string, many: string): string {
  return `${formatNumber(count)} ${count === 1 ? one : many}`;
}

/** SEPARATOR divides the summary's parts: a space that is read, and a dot that is only seen. */
const SEPARATOR = (
  <>
    {' '}
    <span className="match-separator" aria-hidden="true">
      ·
    </span>{' '}
  </>
);

/**
 * MatchSummary renders the facets totals: the match count, "% rated A or better" (left out when
 * nothing matches) and the issuer count. The percentage is the API's two counts' ratio, rounded.
 * The live region is always rendered, empty before the first facets, so the first summary is read.
 * The parts are separated, so the announced text is not run together.
 */
function MatchSummary({ totals }: { readonly totals: FacetsView['totals'] | null }) {
  const rated = totals === null ? null : formatRatedAOrBetter(totals);
  return (
    <p className="match-summary" aria-live="polite">
      {totals !== null && (
        <>
          <span className="match-count">{`${counted(totals.matching, 'bond', 'bonds')} match`}</span>
          {rated !== null && (
            <>
              {SEPARATOR}
              <span className="match-rated">{`${rated} rated A or better`}</span>
            </>
          )}
          {SEPARATOR}
          <span className="match-issuers">{counted(totals.issuers, 'issuer', 'issuers')}</span>
        </>
      )}
    </p>
  );
}

/**
 * ResultsHeader renders two rows (decision 0010), the search box beside the preset buttons (pressed while their filters are the
 * current ones; a click on the active preset clears it), then the match summary (empty until facets
 * load) beside the options App passes (the toolbar),
 * and one remove button per active tag followed by "Clear all" while any filter is set. Every action
 * passes the whole new filter set to onChange.
 */
export function ResultsHeader({ filters, facets, onChange, options }: ResultsHeaderProps) {
  const active = activePresetOf(filters);
  const tags = activeTags(filters);
  return (
    <header className="results-header">
      <div className="results-find">
        <SearchBox filters={filters} issuers={facets?.issuers ?? null} onChange={onChange} />
        <div className="presets" role="group" aria-label="Presets">
          {PRESETS.map((preset) => (
            <button
              type="button"
              key={preset}
              className="preset"
              aria-pressed={active === preset}
              onClick={() => {
                onChange(applyPreset(preset, filters));
              }}
            >
              {PRESET_LABELS[preset]}
            </button>
          ))}
        </div>
      </div>
      <div className="results-bar">
        <MatchSummary totals={facets?.totals ?? null} />
        {options}
      </div>
      {tags.length > 0 && (
        <div className="active-tags">
          <ul aria-label="Active filters">
            {tags.map((tag) => (
              <li key={tag.id} className="tag">
                {tag.label}
                <button
                  type="button"
                  className="tag-remove"
                  aria-label={`Remove ${tag.label}`}
                  onClick={() => {
                    onChange(removeTag(filters, tag));
                  }}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="clear-all"
            onClick={() => {
              onChange(clearAll());
            }}
          >
            Clear all
          </button>
        </div>
      )}
    </header>
  );
}
