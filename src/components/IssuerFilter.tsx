// The rail's issuer filter (LLD 4.2): a search box that narrows the facets' issuers, and the issuers
// with their counts as toggles, at most MAX_ISSUERS selected.
import { MAX_ISSUERS, MAX_SEARCH_LENGTH } from '../domain/filters';
import { issuerLabel } from '../domain/issuerNames';
import type { FacetsView } from '../domain/viewTypes';
import { Chip } from './ChipGroup';

/** IssuerFilterProps describe the issuer list (null before facets), the selection and the search. */
export interface IssuerFilterProps {
  readonly issuers: FacetsView['issuers'] | null;
  readonly selected: readonly string[];
  readonly search: string;
  readonly onSearchChange: (text: string) => void;
  readonly onToggle: (name: string) => void;
}

/**
 * IssuerFilter renders the issuer search (refusing text past MAX_SEARCH_LENGTH, the API's limit on
 * `issuerSearch`) and one toggle per issuer, in the facets' order. A selected issuer the facets do not
 * list is shown after them, without a count, so it can be cleared. With MAX_ISSUERS selected, the
 * other issuers are disabled.
 */
export function IssuerFilter({
  issuers,
  selected,
  search,
  onSearchChange,
  onToggle,
}: IssuerFilterProps) {
  const listed = issuers ?? [];
  const unlisted = selected.filter((name) => !listed.some((issuer) => issuer.name === name));
  const full = new Set(selected).size >= MAX_ISSUERS;
  const entries = [
    ...listed.map((issuer) => ({ name: issuer.name, count: issuer.count as number | undefined })),
    ...unlisted.map((name) => ({ name, count: undefined })),
  ];
  return (
    <fieldset className="issuer-filter">
      <legend>Issuers</legend>
      <input
        type="search"
        className="issuer-search"
        aria-label="Find an issuer"
        placeholder="Find an issuer"
        autoComplete="off"
        maxLength={MAX_SEARCH_LENGTH}
        value={search}
        onChange={(event) => {
          if (event.target.value.length <= MAX_SEARCH_LENGTH) {
            onSearchChange(event.target.value);
          }
        }}
      />
      <span className="issuer-list">
        {entries.map(({ name, count }) => {
          const pressed = selected.includes(name);
          return (
            <Chip
              key={name}
              label={issuerLabel(name)}
              count={count}
              pressed={pressed}
              disabled={full && !pressed}
              onToggle={() => {
                onToggle(name);
              }}
            />
          );
        })}
      </span>
      {issuers !== null && entries.length === 0 && (
        <p className="issuer-empty">No issuer matches.</p>
      )}
      {full && <p className="issuer-limit">{`At most ${MAX_ISSUERS} issuers can be selected.`}</p>}
    </fieldset>
  );
}
