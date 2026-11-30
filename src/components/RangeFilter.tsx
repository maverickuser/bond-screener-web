// A range filter (LLD 4.2, AC-4): paired native range and number inputs on the 0.25 grid, the
// facets histogram and the unknown-count hint. The top value means "no upper bound".
import { useState, type CSSProperties } from 'react';
import type { TopicId } from '../domain/explanations';
import {
  boundQuarters,
  gridValues,
  isRangeActive,
  type BoundRange,
  type RangeKind,
} from '../domain/filters';
import { formatNumber } from '../domain/format';
import type { HistogramBar } from '../domain/histogram';
import { InfoButton } from './InfoButton';

/**
 * RangeFilterProps describe one range, its histogram and its unknown count (null before facets).
 * Bonds with no value on record drop out while the range is active (DPS LLD 20.7), as the hint says.
 */
export interface RangeFilterProps {
  readonly kind: RangeKind;
  readonly legend: string;
  /** unit follows a bound in text: "%" or " yrs". */
  readonly unit: string;
  readonly topic: TopicId;
  readonly value: BoundRange;
  readonly bars: readonly HistogramBar[] | null;
  readonly unknownCount: number | null;
  /** unknownNoun names the missing value in the hint: "coupon", "maturity date". */
  readonly unknownNoun: string;
  readonly onChange: (value: BoundRange) => void;
}

/** END_NAMES are the accessible-name suffixes of the two ends. */
const END_NAMES = ['minimum', 'maximum'] as const;

/**
 * unknownHint returns "N bonds have no coupon on record.", adding "and are hidden while this is set"
 * while the range is active, because those bonds then drop out of the results.
 */
function unknownHint(count: number, noun: string, active: boolean): string {
  const one = count === 1;
  const hidden = active ? ` and ${one ? 'is' : 'are'} hidden while this is set` : '';
  return `${formatNumber(count)} ${one ? 'bond has' : 'bonds have'} no ${noun} on record${hidden}.`;
}

/**
 * RangeFilter renders a range as a fieldset. Each end has a slider and a number input with the same
 * name. A slider applies at once, and moving one end past the other moves both. A number input
 * applies an on-grid value that does not cross the other end at once; a value that would cross is
 * held as typed and applied on blur or Enter, moving both ends; a value off the grid or out of
 * range is held as typed and discarded on blur or Enter.
 */
export function RangeFilter({
  kind,
  legend,
  unit,
  topic,
  value,
  bars,
  unknownCount,
  unknownNoun,
  onChange,
}: RangeFilterProps) {
  const [drafts, setDrafts] = useState<readonly [string | null, string | null]>([null, null]);
  const grid = gridValues(kind);
  const top = grid[grid.length - 1] ?? '';
  const quarters = [
    boundQuarters(value[0], kind) ?? 0,
    boundQuarters(value[1], kind) ?? grid.length - 1,
  ];

  /** apply sets one end to a bound in quarters; past the other end it moves both ends. */
  function apply(end: 0 | 1, next: number): void {
    const other = quarters[1 - end] ?? 0;
    const low = end === 0 ? next : Math.min(next, other);
    const high = end === 1 ? next : Math.max(next, other);
    onChange([grid[low] ?? '0', grid[high] ?? top]);
  }

  /** setDraft holds the typed text of one end, or clears it with null. */
  function setDraft(end: 0 | 1, draft: string | null): void {
    setDrafts(end === 0 ? [draft, drafts[1]] : [drafts[0], draft]);
  }

  /**
   * type applies a typed bound that is on the grid and does not cross the other end; anything else
   * is held as a draft until blur or Enter, so a partly typed number never moves the other end.
   */
  function type(end: 0 | 1, text: string): void {
    const next = boundQuarters(text, kind);
    const other = quarters[1 - end] ?? 0;
    if (next === null || (end === 0 ? next > other : next < other)) {
      setDraft(end, text);
      return;
    }
    setDraft(end, null);
    apply(end, next);
  }

  /** commit applies a held draft that is on the grid (moving both ends if it crosses) and clears it. */
  function commit(end: 0 | 1): void {
    const draft = drafts[end];
    if (draft === null || draft === undefined) {
      return;
    }
    setDraft(end, null);
    const next = boundQuarters(draft, kind);
    if (next !== null) {
      apply(end, next);
    }
  }

  const atTop = quarters[1] === grid.length - 1;
  const summary = atTop
    ? `${grid[quarters[0] ?? 0] ?? ''}${unit} and above`
    : `${grid[quarters[0] ?? 0] ?? ''}${unit} to ${grid[quarters[1] ?? 0] ?? ''}${unit}`;
  return (
    <fieldset className={`range-filter range-${kind}`}>
      <legend>{legend}</legend>
      <InfoButton topic={topic} />
      {bars !== null && (
        <ol className="histogram" aria-label={`Bonds by ${legend.toLowerCase()}`}>
          {bars.map((bar) => (
            <li
              key={bar.label}
              className={bar.inRange ? 'histogram-bar histogram-bar-in' : 'histogram-bar'}
              style={{ '--bar-height': `${bar.heightPercent}%` } as CSSProperties}
            >
              <span className="histogram-label">{`${bar.label}: ${formatNumber(bar.count)}`}</span>
            </li>
          ))}
        </ol>
      )}
      {END_NAMES.map((name, end) => {
        const bound = grid[quarters[end] ?? 0] ?? '';
        const label = `${legend} ${name}`;
        const side = end === 0 ? 0 : 1;
        return (
          <span className={`range-end range-${name}`} key={name}>
            <input
              type="range"
              aria-label={label}
              aria-valuetext={
                end === 1 && atTop ? `${top}${unit} or more, no upper bound` : `${bound}${unit}`
              }
              min="0"
              max={top}
              step="0.25"
              value={bound}
              onChange={(event) => {
                const next = boundQuarters(event.target.value, kind);
                if (next !== null) {
                  apply(side, next);
                }
              }}
            />
            <input
              type="number"
              inputMode="decimal"
              aria-label={label}
              min="0"
              max={top}
              step="0.25"
              value={drafts[end] ?? bound}
              onChange={(event) => {
                type(side, event.target.value);
              }}
              onBlur={() => {
                commit(side);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  commit(side);
                }
              }}
            />
          </span>
        );
      })}
      <output className="range-summary">{summary}</output>
      {unknownCount !== null && unknownCount > 0 && (
        <p className="range-unknown">
          {unknownHint(unknownCount, unknownNoun, isRangeActive(value, kind))}
        </p>
      )}
    </fieldset>
  );
}
