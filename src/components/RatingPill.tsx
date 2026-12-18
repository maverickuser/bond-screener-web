// The rating pill (LLD 4.2 "Rating pill", decision 0003): a bond's lead rating on a background tinted
// by its grade band, followed by its agency.
import { agencyText, ratingText } from '../domain/cells';
import { ratingTone } from '../domain/ratingTone';
import type { RatingView } from '../domain/viewTypes';

/** RatingPillProps hold the lead rating, or null for an unrated bond. */
export interface RatingPillProps {
  readonly rating: RatingView | null;
}

/**
 * RatingPill renders the rating's notch (or grade) in a pill whose class names its tone, then the
 * agency on a muted second line (the " · " before it is visually hidden); an unrated bond shows only an "Unrated" pill. The text equals the rating
 * cell's text, so the table, its cards and screen readers read the same words.
 */
export function RatingPill({ rating }: RatingPillProps) {
  return (
    <>
      <span className={`rating-pill rating-pill-${ratingTone(rating?.grade ?? null)}`}>
        {ratingText(rating)}
      </span>
      {rating !== null && (
        <span className="cell-sub">
          <span className="visually-hidden"> · </span>
          {agencyText(rating)}
        </span>
      )}
    </>
  );
}
