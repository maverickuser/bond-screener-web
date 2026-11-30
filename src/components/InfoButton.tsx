// Info button and its non-modal popover (LLD 4.2 "Keyboard and semantics", AC-17).
import { useEffect, useId, useRef, useState } from 'react';
import { EXPLANATIONS, type TopicId } from '../domain/explanations';

/** InfoButtonProps name the topic the button explains. */
export interface InfoButtonProps {
  readonly topic: TopicId;
}

/**
 * InfoButton renders an "i" button that opens a non-modal popover with the topic's title, text and
 * worked example. Opening moves focus into the popover. Esc, a click outside, or the button closes
 * it and returns focus to the button; after an outside click, focus stays on another control the
 * click focused.
 */
export function InfoButton({ topic }: InfoButtonProps) {
  const explanation = EXPLANATIONS[topic];
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const popoverId = useId();
  const titleId = useId();

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const doc = buttonRef.current?.ownerDocument ?? document;
    popoverRef.current?.focus();

    /** close hides the popover and, unless focus moved to another control, focuses the button. */
    function close(keepOtherFocus: boolean): void {
      setOpen(false);
      const active = doc.activeElement;
      const lost = active === null || active === doc.body || popoverRef.current?.contains(active);
      if (!keepOtherFocus || lost === true) {
        buttonRef.current?.focus();
      }
    }

    /** onKeyDown closes the popover on Escape. */
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        close(false);
      }
    }

    /** onClick closes the popover on a click outside the button and the popover. */
    function onClick(event: MouseEvent): void {
      if (!(event.target instanceof Node) || !wrapperRef.current?.contains(event.target)) {
        close(true);
      }
    }

    doc.addEventListener('keydown', onKeyDown);
    doc.addEventListener('click', onClick);
    return () => {
      doc.removeEventListener('keydown', onKeyDown);
      doc.removeEventListener('click', onClick);
    };
  }, [open]);

  return (
    <span className="info" ref={wrapperRef}>
      <button
        type="button"
        className="info-button"
        ref={buttonRef}
        aria-label={`About ${explanation.title}`}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={() => {
          setOpen(!open);
          buttonRef.current?.focus();
        }}
      >
        i
      </button>
      {open && (
        <div
          className="info-popover"
          id={popoverId}
          ref={popoverRef}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          tabIndex={-1}
        >
          <p className="info-title" id={titleId}>
            {explanation.title}
          </p>
          <p>{explanation.text}</p>
          <p>
            <span className="info-example-label">Example: </span>
            {explanation.example}
          </p>
        </div>
      )}
    </span>
  );
}
