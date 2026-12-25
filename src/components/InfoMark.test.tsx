// U-WEB-54: the info mark's placements and tones; its open, close and focus behaviour is covered
// through InfoButton (U-WEB-15), which renders it (decision 0022).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { InfoMark } from './InfoMark';

afterEach(cleanup);

describe('U-WEB-54 InfoMark', () => {
  it('opens a warning panel named and described by its props, with no example', () => {
    render(<InfoMark label="Why: X" title="Why" text="Because." placement="panel" tone="warn" />);
    const button = screen.getByRole('button', { name: 'Why: X' });
    fireEvent.click(button);

    const popover = screen.getByRole('dialog', { name: 'Why' });
    expect(popover.className).toBe('info-popover info-panel');
    expect(button.parentElement?.className).toBe('info info-mark info-warn');
    const described = popover.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(described)?.textContent).toBe('Because.');
    expect(document.activeElement).toBe(popover);
  });

  it('is anchored by default, and opening a second mark closes the first', () => {
    render(
      <>
        <InfoMark label="One" title="First" text="1" />
        <InfoMark label="Two" title="Second" text="2" />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'One' }));
    expect(screen.getByRole('dialog').className).toBe('info-popover');
    fireEvent.click(screen.getByRole('button', { name: 'Two' }));

    expect(screen.getByRole('dialog').textContent).toBe('Second2');
  });
});
