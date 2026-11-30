// Filter chips (LLD 4.2, AC-4, AC-5): toggle buttons with aria-pressed that show their facet count
// and are dimmed at zero unless selected.
import type { TopicId } from '../domain/explanations';
import { formatNumber } from '../domain/format';
import type { FacetCount } from '../domain/viewTypes';
import { InfoButton } from './InfoButton';

/** ChipProps describe one chip; `count` is undefined until facets have loaded. */
export interface ChipProps {
  readonly label: string;
  readonly count: number | undefined;
  readonly pressed: boolean;
  readonly disabled?: boolean;
  readonly onToggle: () => void;
}

/** Chip renders one toggle button with its count; at a zero count it is dimmed unless pressed. */
export function Chip({ label, count, pressed, disabled = false, onToggle }: ChipProps) {
  const dimmed = count === 0 && !pressed;
  return (
    <button
      type="button"
      className={dimmed ? 'chip chip-zero' : 'chip'}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onToggle}
    >
      {label}
      {count !== undefined && (
        <>
          {' '}
          <span className="chip-count">{formatNumber(count)}</span>
        </>
      )}
    </button>
  );
}

/** ChipGroupProps describe one group of chips over an enum's values, in the API's order. */
export interface ChipGroupProps<V extends string> {
  readonly legend: string;
  readonly values: readonly V[];
  readonly labels: Readonly<Record<V, string>>;
  readonly selected: readonly string[];
  /** counts are the facets group's counts, or null before facets have loaded. */
  readonly counts: readonly FacetCount[] | null;
  readonly topic?: TopicId | undefined;
  readonly note?: string | undefined;
  readonly onToggle: (value: V) => void;
}

/**
 * ChipGroup renders a fieldset of chips with its legend, an optional info button beside the legend
 * and an optional note under the chips. A value missing from the facets counts as zero.
 */
export function ChipGroup<V extends string>({
  legend,
  values,
  labels,
  selected,
  counts,
  topic,
  note,
  onToggle,
}: ChipGroupProps<V>) {
  return (
    <fieldset className="chip-group">
      <legend>{legend}</legend>
      {topic !== undefined && <InfoButton topic={topic} />}
      <span className="chips">
        {values.map((value) => (
          <Chip
            key={value}
            label={labels[value]}
            count={
              counts === null ? undefined : (counts.find((c) => c.value === value)?.count ?? 0)
            }
            pressed={selected.includes(value)}
            onToggle={() => {
              onToggle(value);
            }}
          />
        ))}
      </span>
      {note !== undefined && <p className="chip-note">{note}</p>}
    </fieldset>
  );
}
