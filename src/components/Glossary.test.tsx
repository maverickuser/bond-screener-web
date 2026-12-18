// U-WEB-22: the glossary button and dialog (decision 0003).
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GLOSSARY } from '../domain/glossary';
import { GLOSSARY_BUTTON_LABEL, GlossaryButton, GlossaryDialog } from './Glossary';

afterEach(() => {
  cleanup();
});

describe('U-WEB-22 GlossaryButton', () => {
  it('opens the modal glossary, focused on Close, and returns focus to the button on close', () => {
    render(<GlossaryButton />);
    const button = screen.getByRole('button', { name: GLOSSARY_BUTTON_LABEL });

    fireEvent.click(button);
    const dialog = screen.getByRole('dialog', { name: 'Bond terms in plain words' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Close' }));

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
  });
});

describe('U-WEB-22 GlossaryDialog', () => {
  it('lists every term with its meaning and note', () => {
    render(<GlossaryDialog onClose={() => {}} />);

    const terms = Array.from(document.querySelectorAll('.glossary-terms dt')).map(
      (term) => term.textContent,
    );
    expect(terms).toEqual(GLOSSARY.map((entry) => entry.term));
    expect(screen.getByText(/You need a demat account and a broker/).className).toBe(
      'glossary-note',
    );
  });

  it('closes on Esc and on a click on the backdrop, but not on a click inside', () => {
    const onClose = vi.fn();
    render(<GlossaryDialog onClose={onClose} />);
    const dialog = screen.getByRole('dialog');

    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(document.querySelector('.glossary-backdrop') as Element);
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('leaves an Esc that a control inside already handled', () => {
    const onClose = vi.fn();
    render(<GlossaryDialog onClose={onClose} />);
    const close = screen.getByRole('button', { name: 'Close' });
    close.addEventListener('keydown', (event) => {
      event.preventDefault();
    });

    fireEvent.keyDown(close, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('wraps Tab and Shift+Tab between Close and the scrolling list of terms', () => {
    render(<GlossaryDialog onClose={() => {}} />);
    const dialog = screen.getByRole('dialog');
    const close = screen.getByRole('button', { name: 'Close' });
    const list = document.querySelector('.glossary-terms') as HTMLElement;
    expect(list.getAttribute('aria-label')).toBe('Terms');

    expect(fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(document.activeElement).toBe(list);
    expect(fireEvent.keyDown(dialog, { key: 'Tab' })).toBe(false);
    expect(document.activeElement).toBe(close);
    expect(fireEvent.keyDown(dialog, { key: 'Tab' })).toBe(true);
    expect(fireEvent.keyDown(dialog, { key: 'a' })).toBe(true);
  });
});
