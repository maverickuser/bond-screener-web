// The rail's industry filter (LLD 4.2, decision 0018): the facets' industries and "Not known" with
// their counts as toggles, at most MAX_INDUSTRIES named industries selected. It reuses the issuer
// filter's styles.
import { MAX_INDUSTRIES } from '../domain/filters';
import type { FacetsView } from '../domain/viewTypes';
import { Chip } from './ChipGroup';

/** IndustryFilterProps describe the facets' industries (null before facets) and the selection. */
export interface IndustryFilterProps {
  readonly industries: FacetsView['industries'] | null;
  /** notKnownCount counts the bonds without an industry, or is undefined before facets. */
  readonly notKnownCount: number | undefined;
  readonly selected: readonly string[];
  readonly notKnown: boolean;
  readonly onToggle: (name: string) => void;
  readonly onNotKnownChange: (notKnown: boolean) => void;
}

/**
 * IndustryFilter renders one toggle per industry, in the facets' order, then "Not known", then any
 * selected industry the facets do not list, without a count, so it can be cleared. With
 * MAX_INDUSTRIES selected, the other industries are disabled; "Not known" is not one of them.
 */
export function IndustryFilter({
  industries,
  notKnownCount,
  selected,
  notKnown,
  onToggle,
  onNotKnownChange,
}: IndustryFilterProps) {
  const listed = industries ?? [];
  const unlisted = selected.filter((name) => !listed.some((industry) => industry.name === name));
  const full = new Set(selected).size >= MAX_INDUSTRIES;
  /** toggle renders one industry's toggle. */
  const toggle = (name: string, count: number | undefined) => {
    const pressed = selected.includes(name);
    return (
      <Chip
        key={`industry:${name}`}
        label={name}
        count={count}
        pressed={pressed}
        disabled={full && !pressed}
        onToggle={() => {
          onToggle(name);
        }}
      />
    );
  };
  return (
    <fieldset className="issuer-filter industry-filter">
      <legend>Industries</legend>
      <span className="issuer-list">
        {listed.map((industry) => toggle(industry.name, industry.count))}
        <Chip
          label="Not known"
          count={notKnownCount}
          pressed={notKnown}
          onToggle={() => {
            onNotKnownChange(!notKnown);
          }}
        />
        {unlisted.map((name) => toggle(name, undefined))}
      </span>
      {full && (
        <p className="issuer-limit">{`At most ${MAX_INDUSTRIES} industries can be selected.`}</p>
      )}
    </fieldset>
  );
}
