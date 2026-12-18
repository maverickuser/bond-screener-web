// The rating pill's tone (LLD 4.2 "Rating pill", decision 0003): one background per grade band, so
// the strongest grades read at a glance. The tone comes from the grade the API sends; the client
// never ranks or compares ratings itself.
import type { RatingGrade } from './enums';

/** RATING_TONES are the pill's tones: AAA, AA, A, BBB, below BBB or default, and unrated. */
export const RATING_TONES = ['aaa', 'aa', 'a', 'bbb', 'low', 'none'] as const;

/** RatingTone is one pill tone; the stylesheet has a `rating-pill-<tone>` rule for each. */
export type RatingTone = (typeof RATING_TONES)[number];

/** TONE_BY_GRADE maps every rating grade to its tone. */
const TONE_BY_GRADE: Readonly<Record<RatingGrade, RatingTone>> = {
  AAA: 'aaa',
  AA: 'aa',
  A: 'a',
  BBB: 'bbb',
  BELOW_BBB: 'low',
  DEFAULT: 'low',
  UNRATED: 'none',
};

/** ratingTone returns the tone of a grade, and 'none' for a bond with no rating. */
export function ratingTone(grade: RatingGrade | null): RatingTone {
  return grade === null ? 'none' : TONE_BY_GRADE[grade];
}
