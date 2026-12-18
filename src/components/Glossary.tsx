// The glossary (LLD 4.2 "Glossary", decision 0003): a header link-style button, "New to bonds? Learn
// the terms", that opens a modal dialog of bond terms in plain words.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { GLOSSARY } from '../domain/glossary';
import { keepFocusInside } from './focusTrap';

/** GLOSSARY_BUTTON_LABEL is the header button's text. */
export const GLOSSARY_BUTTON_LABEL = 'New to bonds? Learn the terms';

/** GlossaryDialogProps hold the callback that closes the dialog. */
export interface GlossaryDialogProps {
  readonly onClose: () => void;
}

/**
 * GlossaryDialog renders an open modal dialog titled "Bond terms in plain words": a close button
 * and every glossary term with its meaning and note, in a list that scrolls on its own and is a Tab
 * stop. Mounting focuses the close button; Tab and Shift+Tab wrap between the two; Esc, the close
 * button and a click on the backdrop call `onClose`.
 */
export function GlossaryDialog({ onClose }: GlossaryDialogProps) {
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
        className="glossary"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
      >
        <div className="glossary-header">
          <h2 id={titleId}>Bond terms in plain words</h2>
          <button type="button" className="glossary-close" ref={closeRef} onClick={onClose}>
            Close
          </button>
        </div>
        {/* The list scrolls on its own, so it is a Tab stop: keyboard users can scroll it. */}
        <dl className="glossary-terms" tabIndex={0} aria-label="Terms">
          {GLOSSARY.map((entry) => (
            <div key={entry.term}>
              <dt>{entry.term}</dt>
              <dd>
                {entry.meaning}
                {entry.note !== undefined && <span className="glossary-note">{entry.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

/**
 * GlossaryButton renders "New to bonds? Learn the terms" and, while open, the glossary dialog.
 * Closing the dialog returns focus to the button.
 */
export function GlossaryButton() {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        type="button"
        className="glossary-button"
        ref={buttonRef}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
      >
        {GLOSSARY_BUTTON_LABEL}
      </button>
      {open && (
        <GlossaryDialog
          onClose={() => {
            setOpen(false);
            buttonRef.current?.focus();
          }}
        />
      )}
    </>
  );
}
