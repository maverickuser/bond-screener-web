// U-WEB-23: the rating pill's tone per grade (decision 0003).
import { describe, expect, it } from 'vitest';
import { RATING_GRADES } from './enums';
import { ratingTone } from './ratingTone';

describe('U-WEB-23 ratingTone', () => {
  it('maps every grade to its band, below BBB and default sharing one', () => {
    expect(RATING_GRADES.map((grade) => ratingTone(grade))).toEqual([
      'aaa',
      'aa',
      'a',
      'bbb',
      'low',
      'low',
      'none',
    ]);
  });

  it('gives an unrated bond the neutral tone', () => {
    expect(ratingTone(null)).toBe('none');
  });
});
