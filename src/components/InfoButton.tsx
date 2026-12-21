// Info button and its non-modal popover (LLD 4.2 "Keyboard and semantics", AC-17).
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { EXPLANATIONS, type TopicId } from '../domain/explanations';

/** InfoButtonProps name the topic the button explains. */
export interface InfoButtonProps {
  readonly topic: TopicId;
  /**
   * text replaces the topic's text and drops its example: the bond page's YTM figure gives the long
   * text of the reason there is no yield (decision 0017). The title stays the topic's.
   */
  readonly text?: string | null;
}

/**
 * InfoButton renders an "i" button that opens a non-modal popover with the topic's title, text and
 * worked example. It is built from phrasing content (spans), so it may sit inside a paragraph,
 * heading or table header; it sits next to a control's label, never inside it, because a button
 * is labelable and would leak into the control's name. Opening moves focus into the popover. The
 * button, a click outside, or Esc while focus is on the button or in the popover closes it and
 * returns focus to the button; Esc elsewhere does nothing to it, and after an outside click focus
 * stays on another control the click focused.
 */
export function InfoButton({ topic, text = null }: InfoButtonProps) {
  const explanation = EXPLANATIONS[topic];
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLSpanElement>(null);
  const popoverId = useId();
  const titleId = useId();
  const textId = useId();
  const exampleId = useId();

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const doc = buttonRef.current?.ownerDocument ?? document;
    popoverRef.current?.focus();

    /**
     * onClick closes the popover on a click outside the button and the popover, and focuses the
     * button unless the click moved focus to another control.
     */
    function onClick(event: MouseEvent): void {
      if (event.target instanceof Node && wrapperRef.current?.contains(event.target) === true) {
        return;
      }
      setOpen(false);
      const active = doc.activeElement;
      if (active === null || active === doc.body || popoverRef.current?.contains(active) === true) {
        buttonRef.current?.focus();
      }
    }

    doc.addEventListener('click', onClick);
    return () => {
      doc.removeEventListener('click', onClick);
    };
  }, [open]);

  /**
   * onKeyDown closes the open popover on Esc pressed on the button or in the popover, returns focus
   * to the button, and stops and marks the event (defaultPrevented), so an enclosing drawer or menu
   * does not close too.
   */
  function onKeyDown(event: KeyboardEvent<HTMLSpanElement>): void {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus();
    }
  }

  return (
    <span className="info" ref={wrapperRef} onKeyDown={onKeyDown}>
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
        <span
          className="info-popover"
          id={popoverId}
          ref={popoverRef}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          aria-describedby={text === null ? `${textId} ${exampleId}` : textId}
          tabIndex={-1}
        >
          <span className="info-title" id={titleId}>
            {explanation.title}
          </span>
          <span className="info-text" id={textId}>
            {text ?? explanation.text}
          </span>
          {text === null && (
            <span className="info-example" id={exampleId}>
              <span className="info-example-label">Example: </span>
              {explanation.example}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
