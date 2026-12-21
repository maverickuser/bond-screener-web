// U-WEB-15: the info button opens a non-modal popover with the topic's title, text and example;
// Esc on the button or in the popover, an outside click or the button closes it and returns focus
// (LLD 4.2, AC-17).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXPLANATIONS, TOPIC_IDS } from '../domain/explanations';
import { InfoButton } from './InfoButton';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** openCoupon renders the coupon info button, clicks it and returns the button and the popover. */
function openCoupon(): { button: HTMLElement; popover: HTMLElement } {
  render(
    <div>
      <InfoButton topic="coupon" />
      <input aria-label="Other control" />
      <p>Outside text</p>
    </div>,
  );
  const button = screen.getByRole('button', { name: 'About Coupon' });
  fireEvent.click(button);
  return { button, popover: screen.getByRole('dialog', { name: 'Coupon' }) };
}

describe('U-WEB-15 InfoButton', () => {
  it('starts closed, with the topic in its accessible name', () => {
    render(<InfoButton topic="rating" />);

    const button = screen.getByRole('button', { name: 'About Credit rating' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.hasAttribute('aria-controls')).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens a non-modal popover with the title, text and example and moves focus into it', () => {
    const { button, popover } = openCoupon();

    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.getAttribute('aria-controls')).toBe(popover.id);
    expect(popover.getAttribute('aria-modal')).toBe('false');
    const described = (popover.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent);
    expect(described).toEqual([
      EXPLANATIONS.coupon.text,
      `Example: ${EXPLANATIONS.coupon.example}`,
    ]);
    expect(popover.textContent).toContain(EXPLANATIONS.coupon.title);
    expect(popover.textContent).toContain(EXPLANATIONS.coupon.text);
    expect(popover.textContent).toContain(`Example: ${EXPLANATIONS.coupon.example}`);
    expect(document.activeElement).toBe(popover);
  });

  it('renders every topic', () => {
    for (const id of TOPIC_IDS) {
      const { unmount } = render(<InfoButton topic={id} />);
      fireEvent.click(screen.getByRole('button'));
      expect(screen.getByRole('dialog', { name: EXPLANATIONS[id].title }).textContent).toContain(
        EXPLANATIONS[id].example,
      );
      unmount();
    }
  });

  it('closes on Esc and returns focus to the button', () => {
    const { button, popover } = openCoupon();

    fireEvent.keyDown(popover, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
  });

  it('ignores other keys', () => {
    const { popover } = openCoupon();

    fireEvent.keyDown(popover, { key: 'Enter' });

    expect(screen.getByRole('dialog')).toBe(popover);
  });

  it('closes when the button is clicked again and keeps focus on it', () => {
    const { button } = openCoupon();

    fireEvent.click(button);

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('stays open on a click inside the popover', () => {
    const { popover } = openCoupon();

    fireEvent.click(popover.firstElementChild as Element);

    expect(screen.getByRole('dialog')).toBe(popover);
  });

  it('closes on an outside click and returns focus to the button', () => {
    const { button } = openCoupon();

    fireEvent.click(screen.getByText('Outside text'));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('closes on an outside click on another control and leaves focus there', () => {
    const { button } = openCoupon();
    const other = screen.getByRole('textbox', { name: 'Other control' });

    other.focus();
    fireEvent.click(other);

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(other);
  });

  it('closes on an outside click from the document itself and returns focus', () => {
    const { button } = openCoupon();

    fireEvent.click(document);

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('closes on Esc on the button too', () => {
    const { button } = openCoupon();
    button.focus();

    fireEvent.keyDown(button, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('ignores Esc pressed in another control and leaves focus there', () => {
    const { popover } = openCoupon();
    const other = screen.getByRole('textbox', { name: 'Other control' });
    other.focus();

    fireEvent.keyDown(other, { key: 'Escape' });

    expect(screen.getByRole('dialog')).toBe(popover);
    expect(document.activeElement).toBe(other);
  });

  it('stops and prevents a handled Esc at the wrapper, so an enclosing drawer stays open', () => {
    const outer = vi.fn();
    const onDocument = vi.fn();
    document.addEventListener('keydown', onDocument);
    render(
      <div onKeyDown={outer}>
        <InfoButton topic="coupon" />
      </div>,
    );
    const button = screen.getByRole('button', { name: 'About Coupon' });
    fireEvent.click(button);

    const handled = fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(handled, 'a handled Esc is marked defaultPrevented').toBe(false);
    expect(outer).not.toHaveBeenCalled();
    expect(onDocument).not.toHaveBeenCalled();

    expect(fireEvent.keyDown(button, { key: 'Escape' })).toBe(true);
    expect(outer).toHaveBeenCalledTimes(1);
    expect(onDocument).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', onDocument);
  });

  it('stops listening for outside clicks once closed', () => {
    const { button, popover } = openCoupon();
    fireEvent.keyDown(popover, { key: 'Escape' });
    button.blur();

    fireEvent.click(screen.getByText('Outside text'));

    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(document.body);
  });

  it('is phrasing content, valid inside a paragraph and a table header', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = render(
      <div>
        <p>
          Coupon <InfoButton topic="coupon" />
        </p>
        <table>
          <thead>
            <tr>
              <th>
                Rating <InfoButton topic="rating" />
              </th>
            </tr>
          </thead>
        </table>
      </div>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'About Coupon' }));
    fireEvent.click(screen.getByRole('button', { name: 'About Credit rating' }));

    expect(container.querySelectorAll('p p, p div, th div, th p')).toHaveLength(0);
    expect(errors).not.toHaveBeenCalled();
  });

  it('shows given text in place of the topic’s, with no example, keeping the topic’s title', () => {
    render(<InfoButton topic="ytm" text="No trade price on record for this day, so no yield." />);

    fireEvent.click(screen.getByRole('button', { name: 'About Yield to maturity (YTM)' }));

    const popover = screen.getByRole('dialog', { name: 'Yield to maturity (YTM)' });
    expect(popover.textContent).toBe(
      'Yield to maturity (YTM)No trade price on record for this day, so no yield.',
    );
    expect(popover.querySelector('.info-example')).toBeNull();
  });
});
