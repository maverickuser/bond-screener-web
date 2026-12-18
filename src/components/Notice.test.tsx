// U-WEB-27 (decision 0010): a notice is one named note with a close button; closing it calls
// onDismiss and moves focus to the next notice's close button, or else to the page's search box.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Notice } from './Notice';

afterEach(cleanup);

/** Page renders two notices that close themselves, inside a main with a search box. */
function Page({ search = true }: { readonly search?: boolean }) {
  const [shown, setShown] = useState({ first: true, second: true });
  return (
    <main>
      {shown.first && (
        <Notice
          tone="warn"
          label="Data age"
          onDismiss={() => {
            setShown((now) => ({ ...now, first: false }));
          }}
        >
          First
        </Notice>
      )}
      {shown.second && (
        <Notice
          tone="info"
          label="Tip"
          onDismiss={() => {
            setShown((now) => ({ ...now, second: false }));
          }}
        >
          Second
        </Notice>
      )}
      {search && <input type="search" aria-label="Search" />}
    </main>
  );
}

describe('U-WEB-27 Notice (decision 0010)', () => {
  it('renders a named note with its tone, its text and a named close button with a hidden icon', () => {
    const onDismiss = vi.fn();
    render(
      <Notice tone="warn" label="Data age" onDismiss={onDismiss}>
        Old prices
      </Notice>,
    );
    const note = screen.getByRole('note', { name: 'Data age' });
    expect(note.className).toBe('notice notice-warn');
    expect(note.textContent).toBe('Old prices');
    const close = screen.getByRole('button', { name: 'Dismiss data age' });
    expect(close.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');

    fireEvent.click(close);

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('moves focus to the next notice, then to the search box', () => {
    render(<Page />);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss data age' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Dismiss tip' }));

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss tip' }));
    expect(screen.queryByRole('note')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search' }));
  });

  it('leaves focus alone when the page has no search box', () => {
    render(<Page search={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss tip' }));
    expect(screen.getAllByRole('note')).toHaveLength(1);
    expect(document.activeElement).toBe(document.body);
  });
});
