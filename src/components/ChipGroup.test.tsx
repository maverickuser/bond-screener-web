// U-WEB-18 (chips): every chip is an aria-pressed toggle showing its facet count, dimmed at zero
// unless selected; grade and agency chips use the design's standalone wording (LLD 4.2, AC-4, AC-5).
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RATING_AGENCIES, RATING_GRADES, type RatingGrade } from '../domain/enums';
import { RATING_AGENCY_CHIP_LABELS, RATING_GRADE_CHIP_LABELS } from '../domain/labels';
import type { FacetCount } from '../domain/viewTypes';
import { Chip, ChipGroup } from './ChipGroup';

afterEach(cleanup);

/** COUNTS give every grade but UNRATED a count, AA a zero one. */
const COUNTS: readonly FacetCount[] = RATING_GRADES.filter((grade) => grade !== 'UNRATED').map(
  (value, i) => ({ value, count: i === 1 ? 0 : i * 1000 + 5 }),
);

/** renderGrades renders the rating-grade chips and returns the toggle spy. */
function renderGrades(selected: readonly string[], counts: readonly FacetCount[] | null = COUNTS) {
  const onToggle = vi.fn<(value: RatingGrade) => void>();
  render(
    <ChipGroup
      legend="Rating grade"
      values={RATING_GRADES}
      labels={RATING_GRADE_CHIP_LABELS}
      selected={selected}
      counts={counts}
      topic="rating"
      note="A note"
      onToggle={onToggle}
    />,
  );
  return onToggle;
}

/** chips returns the group's toggle buttons. */
function chips(): HTMLElement[] {
  return within(screen.getByRole('group', { name: 'Rating grade' }))
    .getAllByRole('button')
    .filter((button) => button.hasAttribute('aria-pressed'));
}

describe('U-WEB-18 ChipGroup', () => {
  it('renders each value as an aria-pressed toggle with its facet count, in the API order', () => {
    renderGrades(['AA']);

    expect(chips().map((chip) => chip.textContent)).toEqual([
      'AAA 5',
      'AA 0',
      'A 2,005',
      'BBB 3,005',
      'Below BBB 4,005',
      'Default (D) 5,005',
      'Unrated 0',
    ]);
    expect(chips().map((chip) => chip.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
      'false',
      'false',
      'false',
      'false',
    ]);
  });

  it('dims a zero-count chip unless it is selected, counting a value the facets lack as zero', () => {
    renderGrades(['AA']);

    expect(screen.getByRole('button', { name: 'AA 0' }).className).toBe('chip');
    expect(screen.getByRole('button', { name: 'Unrated 0' }).className).toBe('chip chip-zero');
    expect(screen.getByRole('button', { name: 'AAA 5' }).className).toBe('chip');
  });

  it('shows no count and dims nothing before facets have loaded', () => {
    renderGrades([], null);

    expect(chips().map((chip) => [chip.textContent, chip.className])).toContainEqual([
      'Unrated',
      'chip',
    ]);
  });

  it('calls onToggle with the value', () => {
    const onToggle = renderGrades(['AA']);

    fireEvent.click(screen.getByRole('button', { name: 'AA 0' }));
    fireEvent.click(screen.getByRole('button', { name: 'Below BBB 4,005' }));

    expect(onToggle.mock.calls).toEqual([['AA'], ['BELOW_BBB']]);
  });

  it('puts the info button beside the legend and the note under the chips', () => {
    renderGrades([]);

    const group = screen.getByRole('group', { name: 'Rating grade' });
    expect(within(group).getByRole('button', { name: 'About Credit rating' })).toBeTruthy();
    expect(within(group).getByText('A note').tagName).toBe('P');
  });

  it('uses standalone agency wording, unlike the "Rated by" fragments', () => {
    expect(RATING_AGENCIES.map((agency) => RATING_AGENCY_CHIP_LABELS[agency])).toEqual([
      'CRISIL',
      'ICRA',
      'India Ratings',
      'CARE',
      'Others',
    ]);
  });
});

describe('U-WEB-18 Chip', () => {
  it('can be disabled', () => {
    const onToggle = vi.fn();
    render(<Chip label="Issuer" count={undefined} pressed={false} disabled onToggle={onToggle} />);

    const chip = screen.getByRole('button', { name: 'Issuer' });
    fireEvent.click(chip);
    expect(chip.hasAttribute('disabled')).toBe(true);
    expect(onToggle).not.toHaveBeenCalled();
  });
});
