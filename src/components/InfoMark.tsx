// The info mark: an "i" glyph button and its non-modal popover (LLD 4.2 "Keyboard and semantics", AC-17;
// decisions 0021 and 0022).
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { isOutOfView, popoverPosition, type Box } from './popoverPosition';

/** shownBounds are the boxes that clip the button: the viewport and each scrolling or clipping ancestor. */
function shownBounds(button: HTMLElement, view: Window): readonly Box[] {
  const root = button.ownerDocument.documentElement;
  const bounds: Box[] = [{ top: 0, left: 0, bottom: root.clientHeight, right: root.clientWidth }];
  for (let node = button.parentElement; node && node !== root; node = node.parentElement) {
    const { overflowX, overflowY } = view.getComputedStyle(node);
    if (/auto|scroll|hidden|clip/.test(`${overflowX} ${overflowY}`) && node.tagName !== 'BODY') {
      bounds.push(node.getBoundingClientRect());
    }
  }
  return bounds;
}

/** InfoMarkProps are the button's accessible name and what its popover says. */
export interface InfoMarkProps {
  readonly label: string;
  readonly title: string;
  readonly text: string;
  readonly example?: string | null;
  readonly tone?: 'info' | 'warn';
}

/**
 * InfoMark renders an "i" button that opens a non-modal popover with the title, text and optional
 * example, placed beside the button (a bottom sheet on narrow screens, by the stylesheet). It is built from phrasing content (spans), so it may sit inside a paragraph, heading or
 * table header; it sits next to a control's label, never inside it, because a button is labelable
 * and would leak into the control's name. A click, a tap, Enter or Space opens it, never a hover,
 * and opening moves focus into the popover. The button, a click outside, or Esc while focus is on
 * the button or in the popover closes it and returns focus to the button; Esc elsewhere does nothing
 * to it, scrolling the button out of view closes it, and after an outside click focus stays on another control the click focused.
 */
export function InfoMark({ label, title, text, example = null, tone = 'info' }: InfoMarkProps) {
  const classes = tone === 'warn' ? 'info info-mark info-warn' : 'info info-mark';
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLSpanElement>(null);
  const popoverId = useId();
  const titleId = useId();
  const textId = useId();
  const exampleId = useId();

  // The popover is position: fixed, so no scrolling table clips it, and follows its button
  useLayoutEffect(() => {
    const button = buttonRef.current;
    const popover = popoverRef.current;
    const view = button?.ownerDocument.defaultView;
    if (!open || button === null || popover === null || view == null) {
      return undefined;
    }
    /** place writes the popover's corner as custom properties, which the bottom sheet ignores. */
    const place = (): void => {
      const root = button.ownerDocument.documentElement;
      const { top, left } = popoverPosition(
        button.getBoundingClientRect(),
        { width: popover.offsetWidth, height: popover.offsetHeight },
        { width: root.clientWidth, height: root.clientHeight },
      );
      popover.style.setProperty('--popover-top', `${top}px`);
      popover.style.setProperty('--popover-left', `${left}px`);
    };
    /** follow moves the popover with its button, and closes it once the button is out of view. */
    const follow = (): void => {
      if (!isOutOfView(button.getBoundingClientRect(), shownBounds(button, view))) {
        place();
        return;
      }
      // Focus returns without scrolling the button back into view
      if (popover.contains(button.ownerDocument.activeElement)) {
        button.focus({ preventScroll: true });
      }
      setOpen(false);
    };
    place();
    view.addEventListener('resize', place);
    view.addEventListener('scroll', follow, true);
    return () => {
      view.removeEventListener('resize', place);
      view.removeEventListener('scroll', follow, true);
    };
  }, [open]);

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
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
          <circle className="info-ring" cx="8" cy="8" r="6.75" />
          <circle cx="8" cy="5" r="0.95" />
          <path className="info-stem" d="M8 7.4v4.1" />
        </svg>
      </button>
      {open && (
        <span
          className="info-popover"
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
