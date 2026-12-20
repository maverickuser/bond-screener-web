// The focus trap of the page's modal dialogs (LLD 4.2): the filter drawer and the glossary.
import type { KeyboardEvent } from 'react';

/** FOCUSABLE selects a dialog's enabled controls, the stops of its focus trap. */
export const FOCUSABLE =
  'summary, a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]';

/**
 * keepFocusInside handles Tab and Shift+Tab on a modal dialog: from its last control Tab wraps to
 * the first, and from its first control Shift+Tab wraps to the last. Other keys pass untouched.
 */
export function keepFocusInside(event: KeyboardEvent<HTMLElement>): void {
  if (event.key !== 'Tab') {
    return;
  }
  const stops = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE));
  const first = stops[0];
  const last = stops[stops.length - 1];
  const active = event.currentTarget.ownerDocument.activeElement;
  if (event.shiftKey && active === first) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first?.focus();
  }
}
