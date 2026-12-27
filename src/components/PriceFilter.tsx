// The price filter (LLD 4.2, decision 0004): two sliders that step through the price histogram's bin
// edges as the API sends them, and two text boxes for any price the API accepts. The browser never
// computes a price: it compares texts with the API's edges to place each thumb and sends what was
// chosen or typed, as canonical text.
import { useState } from 'react';
import { canonicalPrice, priceText, type PriceRange } from '../domain/filters';
import { formatNumber, formatFaceValue } from '../domain/format';

/** PriceFilterProps are the range, the API's bin edges (null before facets) and the unknown count. */
export interface PriceFilterProps {
  readonly value: PriceRange;
  /** edges are the lower edges of the facets' price bins, lowest first; the last bin is open. */
  readonly edges: readonly number[] | null;
  readonly unknownCount: number | null;
  readonly onChange: (value: PriceRange) => void;
}

/** END_NAMES are the accessible-name suffixes of the two ends. */
const END_NAMES = ['minimum', 'maximum'] as const;

/**
 * thumbIndex places one end on the slider: the lower end at the highest edge at or below it (0 when
 * open), the upper end at the lowest edge at or above it (past the last edge when open or above it).
 */
function thumbIndex(end: 0 | 1, text: string, edges: readonly number[]): number {
  if (text === '') {
    return end === 0 ? 0 : edges.length;
  }
  const price = Number(text);
  if (end === 0) {
    const below = edges.filter((edge) => edge <= price);
    return Math.max(0, below.length - 1);
  }
  const index = edges.findIndex((edge) => edge >= price);
  return index === -1 ? edges.length : index;
}

/** edgeText returns the price an index stands for: an edge as text, or '' for an open end. */
function edgeText(end: 0 | 1, index: number, edges: readonly number[]): string {
  const edge = edges[index];
  return edge === undefined || (end === 0 && index === 0) ? '' : String(edge);
}

/** summaryText describes the range: "Any price", "₹1,000 and above", "Up to ₹200", "₹1,000 to ₹5,000". */
export function summaryText(value: PriceRange): string {
  const range = canonicalPrice(value);
  if (range === null) {
    return 'Any price';
  }
  const [min, max] = range;
  if (max === '') {
    return `${formatFaceValue(Number(min))} and above`;
  }
  if (min === '') {
    return `Up to ${formatFaceValue(Number(max))}`;
  }
  return `${formatFaceValue(Number(min))} to ${formatFaceValue(Number(max))}`;
}

/**
 * PriceFilter renders the price of one bond as a fieldset. A slider applies at once, and moving one
 * end past the other moves both. A text box applies a valid price (or an empty box, an open end) on
 * blur or Enter; a crossed range applies both ends swapped as typed, and anything else is discarded.
 */
export function PriceFilter({ value, edges, unknownCount, onChange }: PriceFilterProps) {
  const [drafts, setDrafts] = useState<readonly [string | null, string | null]>([null, null]);
  const active = canonicalPrice(value) !== null;

  /** setDraft holds the typed text of one end, or clears it with null. */
  function setDraft(end: 0 | 1, draft: string | null): void {
    setDrafts(end === 0 ? [draft, drafts[1]] : [drafts[0], draft]);
  }

  /** commit applies a held draft when it is a price or empty, then clears it. */
  function commit(end: 0 | 1): void {
    const draft = drafts[end];
    if (draft === null || draft === undefined) {
      return;
    }
    setDraft(end, null);
    const text = draft.trim() === '' ? '' : priceText(draft);
    if (text === null) {
      return;
    }
    const next: PriceRange = end === 0 ? [text, value[1]] : [value[0], text];
    const crossed = canonicalPrice(next) === null && next[0] !== '' && next[1] !== '';
    onChange(crossed ? [next[1], next[0]] : next);
  }

  /**
   * slide sets one end to an edge and keeps the other end as it is, typed price included, unless
   * the slid end passes it; then the other end moves to the same edge.
   */
  function slide(end: 0 | 1, index: number, stops: readonly number[]): void {
    const text = edgeText(end, index, stops);
    const next: PriceRange = end === 0 ? [text, value[1]] : [value[0], text];
    if (canonicalPrice(next) !== null || (next[0] === '' && next[1] === '')) {
      onChange(next);
      return;
    }
    // Crossed: both ends sit on the slid edge
    onChange([edgeText(0, index, stops) || text, edgeText(1, index, stops) || text]);
  }

  return (
    <fieldset className="range-filter range-price">
      <legend>Price of one bond</legend>
      {END_NAMES.map((name, end) => {
        const side = end === 0 ? 0 : 1;
        const label = `Price ${name}`;
        return (
          <span className={`range-end range-${name}`} key={name}>
            {edges !== null && edges.length > 0 && (
              <input
                type="range"
                aria-label={label}
                aria-valuetext={
                  value[side] === ''
                    ? side === 0
                      ? 'No lower bound'
                      : 'No upper bound'
                    : formatFaceValue(Number(value[side]))
                }
                min="0"
                max={String(side === 0 ? edges.length - 1 : edges.length)}
                step="1"
                value={String(thumbIndex(side, value[side], edges))}
                onChange={(event) => {
                  slide(side, Number(event.target.value), edges);
                }}
              />
            )}
            <input
              type="text"
              inputMode="decimal"
              aria-label={`${label} in rupees`}
              placeholder={side === 0 ? 'No minimum' : 'No maximum'}
              value={drafts[end] ?? value[side]}
              onChange={(event) => {
                setDraft(side, event.target.value);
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
      <output className="range-summary">{summaryText(value)}</output>
      {unknownCount !== null && unknownCount > 0 && (
        <p className="range-unknown">
          {`${formatNumber(unknownCount)} ${unknownCount === 1 ? 'bond has' : 'bonds have'} no price on record${
            active ? ` and ${unknownCount === 1 ? 'is' : 'are'} hidden while this is set` : ''
          }.`}
        </p>
      )}
    </fieldset>
  );
}
