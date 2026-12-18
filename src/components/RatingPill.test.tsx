// U-WEB-23: the rating pill (decision 0003).
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { RatingView } from '../domain/viewTypes';
import { RatingPill } from './RatingPill';

afterEach(() => {
  cleanup();
});

const ICRA_AA_PLUS: RatingView = {
  grade: 'AA',
  notch: 'AA+',
  text: null,
  agency: 'ICRA',
  agencyName: 'ICRA Limited',
  ratingDate: null,
  outlook: null,
};

describe('U-WEB-23 RatingPill', () => {
  it('shows the notch in a pill tinted by grade, then the agency, as the cell text reads', () => {
    const { container } = render(<RatingPill rating={ICRA_AA_PLUS} />);

    const pill = container.querySelector('.rating-pill');
    expect(pill?.className).toBe('rating-pill rating-pill-aa');
    expect(pill?.textContent).toBe('AA+');
    expect(container.textContent).toBe('AA+ · ICRA Limited');
  });

  it('shows an unrated bond as a neutral "Unrated" pill with no agency', () => {
    const { container } = render(<RatingPill rating={null} />);

    expect(container.querySelector('.rating-pill-none')?.textContent).toBe('Unrated');
    expect(container.textContent).toBe('Unrated');
  });
});
