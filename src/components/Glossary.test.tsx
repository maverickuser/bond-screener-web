// U-WEB-22: the glossary button and dialog (decision 0003).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GLOSSARY } from '../domain/glossary';
import { GlossaryDialog } from './Glossary';

afterEach(() => {
  cleanup();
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
