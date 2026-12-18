// U-WEB-24 (component part): the price filter's sliders step through the API's bin edges, its text
// boxes take any price the API accepts, and nothing is computed (LLD 4.2, decision 0004).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PriceRange } from '../domain/filters';
import { PriceFilter, summaryText } from './PriceFilter';

afterEach(cleanup);

/** EDGES are the API's lower bin edges, as in the facets response. */
const EDGES = [0, 100, 200, 500, 1000, 2000, 5000];

/** renderPrice renders the filter and returns its change handler. */
function renderPrice(
  value: PriceRange = ['', ''],
  edges: readonly number[] | null = EDGES,
  unknownCount: number | null = 3,
) {
  const onChange = vi.fn<(next: PriceRange) => void>();
  render(
    <PriceFilter value={value} edges={edges} unknownCount={unknownCount} onChange={onChange} />,
  );
  return onChange;
}

/** slider and box return one end's inputs by accessible name. */
const slider = (end: 'minimum' | 'maximum') =>
  screen.getByRole<HTMLInputElement>('slider', { name: `Price ${end}` });
const box = (end: 'minimum' | 'maximum') =>
  screen.getByRole<HTMLInputElement>('textbox', { name: `Price ${end} in rupees` });

describe('U-WEB-24 PriceFilter', () => {
  it('places the thumbs on the API edges, open ends at the two extremes', () => {
    renderPrice(['150', '1000']);

    expect(slider('minimum').value).toBe('1');
    expect(slider('maximum').value).toBe('4');
    expect(slider('minimum').max).toBe(String(EDGES.length - 1));
    expect(slider('maximum').max).toBe(String(EDGES.length));
    expect(screen.getByText('₹150 to ₹1,000')).toBeTruthy();
  });

  it('applies an edge from a slider, opens an end at its extreme, and moves both past the other', () => {
    const onChange = renderPrice(['100', '1000']);

    fireEvent.change(slider('minimum'), { target: { value: '3' } });
    fireEvent.change(slider('maximum'), { target: { value: String(EDGES.length) } });
    fireEvent.change(slider('minimum'), { target: { value: '0' } });
    fireEvent.change(slider('minimum'), { target: { value: '6' } });

    expect(onChange.mock.calls.map(([next]) => next)).toEqual([
      ['500', '1000'],
      ['100', ''],
      ['', '1000'],
      ['5000', '5000'],
    ]);
  });

  it('keeps a typed end between or above the edges when the other slider moves without crossing it', () => {
    const onChange = renderPrice(['1050', '20000000']);

    fireEvent.change(slider('maximum'), { target: { value: '6' } });
    fireEvent.change(slider('minimum'), { target: { value: '2' } });

    expect(onChange.mock.calls.map(([next]) => next)).toEqual([
      ['1050', '5000'],
      ['200', '20000000'],
    ]);
  });

  it('keeps the minimum when it is slid to its last stop', () => {
    const onChange = renderPrice(['1000', '']);

    fireEvent.change(slider('minimum'), { target: { value: String(EDGES.length - 1) } });

    expect(onChange).toHaveBeenCalledWith(['5000', '']);
  });

  it('applies a typed price on blur or Enter, canonical, and swaps a crossed pair', () => {
    const onChange = renderPrice(['100', '1000']);

    fireEvent.change(box('minimum'), { target: { value: '250.50' } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(box('minimum'));
    fireEvent.change(box('maximum'), { target: { value: '50' } });
    fireEvent.keyDown(box('maximum'), { key: 'Enter' });
    fireEvent.change(box('maximum'), { target: { value: ' ' } });
    fireEvent.blur(box('maximum'));

    expect(onChange.mock.calls.map(([next]) => next)).toEqual([
      ['250.5', '1000'],
      ['50', '100'],
      ['100', ''],
    ]);
  });

  it('discards a typed text the API would refuse', () => {
    const onChange = renderPrice(['100', '']);

    fireEvent.change(box('minimum'), { target: { value: '1,000' } });
    fireEvent.blur(box('minimum'));
    fireEvent.keyDown(box('minimum'), { key: 'Enter' });

    expect(onChange).not.toHaveBeenCalled();
    expect(box('minimum').value).toBe('100');
  });

  it('shows only the text boxes before facets, and the unknown hint as the range requires', () => {
    renderPrice(['', ''], null, 1);

    expect(screen.queryByRole('slider')).toBeNull();
    expect(screen.getByText('1 bond has no price on record.')).toBeTruthy();
    cleanup();
    renderPrice(['100', ''], EDGES, 4);
    expect(
      screen.getByText('4 bonds have no price on record and are hidden while this is set.'),
    ).toBeTruthy();
    expect(slider('maximum').getAttribute('aria-valuetext')).toBe('No upper bound');
    expect(slider('minimum').getAttribute('aria-valuetext')).toBe('₹100');
    cleanup();
    renderPrice(['', '500']);
    expect(slider('minimum').getAttribute('aria-valuetext')).toBe('No lower bound');
  });

  it('summarises any, open-ended and bounded ranges', () => {
    expect(summaryText(['', ''])).toBe('Any price');
    expect(summaryText(['1000', ''])).toBe('₹1,000 and above');
    expect(summaryText(['', '200'])).toBe('Up to ₹200');
    expect(summaryText(['500', '100'])).toBe('Any price');
  });
});
