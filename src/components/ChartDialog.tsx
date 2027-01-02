// The list's trading chart: a modal dialog opened from a volume figure, holding the price, yield
// and trading chart of that bond. It closes on Close, Esc or a click on the backdrop.
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { keepFocusInside } from './focusTrap';

/** ChartDialogProps are the bond named in the title, the chart and the close handler. */
export interface ChartDialogProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/** ChartDialog renders the modal dialog; opening it focuses Close. */
export function ChartDialog({ title, onClose, children }: ChartDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  /** onKeyDown closes the dialog on an unhandled Esc and keeps Tab and Shift+Tab inside it. */
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault();
      onClose();
      return;
    }
    keepFocusInside(event);
  }

  return (
    <div
      className="glossary-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="glossary chart-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
      >
        <div className="glossary-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="glossary-close" ref={closeRef} onClick={onClose}>
            Close
          </button>
        </div>
        <div className="chart-dialog-body" tabIndex={0} role="region" aria-label="Chart">
          {children}
        </div>
      </div>
    </div>
  );
}
