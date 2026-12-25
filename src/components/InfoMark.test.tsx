// U-WEB-54: the info mark's placements and tones; its open, close and focus behaviour is covered
// through InfoButton (U-WEB-15), which renders it (decision 0022).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

describe('U-WEB-51 InfoMark behaviour (decision 0021)', () => {
  /** renderMark renders a panel mark inside a parent that records the Esc keys reaching it. */
  function renderMark() {
    const onKeyDown = vi.fn();
    render(
      <div onKeyDown={onKeyDown}>
        <InfoMark label="Why: X" title="Why" text="Because." placement="panel" />
        <p>outside</p>
      </div>,
    );
    return { onKeyDown, button: screen.getByRole('button', { name: 'Why: X' }) };
  }

  it('opens a non-modal dialog with focus moved in, and closes by its button', () => {
    const { button } = renderMark();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    const popover = screen.getByRole('dialog', { name: 'Why' });
    expect(popover.getAttribute('aria-modal')).toBe('false');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(popover);

    fireEvent.click(button);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('handles Esc itself: default prevented, not propagated, focus back on the button', () => {
    const { button, onKeyDown } = renderMark();
    fireEvent.click(button);

    const notPrevented = fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(notPrevented).toBe(false);
    expect(onKeyDown).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
    // Closed, the mark leaves Esc to whatever encloses it
    expect(fireEvent.keyDown(button, { key: 'Escape' })).toBe(true);
    expect(onKeyDown).toHaveBeenCalledOnce();
  });

  it('closes on an outside click and returns focus', () => {
    const { button } = renderMark();
    fireEvent.click(button);
    fireEvent.click(screen.getByText('outside'));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
  });
});
