// U-WEB-27: the list's chart dialog closes by Close, Esc and a click on the backdrop.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChartDialog } from './ChartDialog';

afterEach(cleanup);

describe('ChartDialog', () => {
  it('focuses Close and closes by each of its three ways only', () => {
    const onClose = vi.fn();
    render(
      <ChartDialog title="ACME · INE1" onClose={onClose}>
        <p>chart</p>
      </ChartDialog>,
    );
    const dialog = screen.getByRole('dialog', { name: 'ACME · INE1' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }));

    fireEvent.click(screen.getByText('chart'));
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.click(dialog.parentElement as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
