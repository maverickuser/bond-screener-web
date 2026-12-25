// The info mark: an "i" button and its non-modal popover (LLD 4.2 "Keyboard and semantics", AC-17;
// decisions 0021 and 0022).
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

/** InfoMarkProps are the button's accessible name and what its popover says. */
export interface InfoMarkProps {
  readonly label: string;
  readonly title: string;
  readonly text: string;
  readonly example?: string | null;
  /**
   * placement puts the popover beside the button, or ('panel') fixed at the foot of the window,
   * where a scrolling table cannot clip it.
   */
  readonly placement?: 'anchored' | 'panel';
  readonly tone?: 'info' | 'warn';
}

/**
 * InfoMark renders an "i" button that opens a non-modal popover with the title, text and optional
 * example. It is built from phrasing content (spans), so it may sit inside a paragraph, heading or
 * table header; it sits next to a control's label, never inside it, because a button is labelable
 * and would leak into the control's name. A click, a tap, Enter or Space opens it, never a hover,
 * and opening moves focus into the popover. The button, a click outside, or Esc while focus is on
 * the button or in the popover closes it and returns focus to the button; Esc elsewhere does nothing
 * to it, and after an outside click focus stays on another control the click focused.
 */
export function InfoMark({
  label,
  title,
  text,
  example = null,
  placement = 'anchored',
  tone = 'info',
}: InfoMarkProps) {
  const panel = placement === 'panel';
  const classes = ['info', panel ? 'info-mark' : '', tone === 'warn' ? 'info-warn' : '']
    .filter((name) => name !== '')
    .join(' ');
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
    <span className={classes} ref={wrapperRef} onKeyDown={onKeyDown}>
      <button
        type="button"
        className="info-button"
        ref={buttonRef}
        aria-label={label}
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
          className={panel ? 'info-popover info-panel' : 'info-popover'}
          id={popoverId}
          ref={popoverRef}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          aria-describedby={example === null ? textId : `${textId} ${exampleId}`}
          tabIndex={-1}
        >
          <span className="info-title" id={titleId}>
            {title}
          </span>
          <span className="info-text" id={textId}>
            {text}
          </span>
          {example !== null && (
            <span className="info-example" id={exampleId}>
              <span className="info-example-label">Example: </span>
              {example}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
