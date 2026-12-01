// The filter drawer (LLD 4.2, AC-19): at 900 px or less the rail opens in a modal bottom drawer that
// traps focus and closes by Esc, its close button or "Show N bonds".
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { formatNumber } from '../domain/format';

/** FOCUSABLE selects the drawer's enabled controls, the stops of its focus trap. */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]';

/**
 * FilterDrawerProps hold the match count (`totals.matching`, null before facets load), the close
 * callback and the rail it shows.
 */
export interface FilterDrawerProps {
  readonly matching: number | null;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/** showLabel returns "Show 1,234 bonds", "Show 1 bond", or "Show bonds" before facets load. */
export function showLabel(matching: number | null): string {
  if (matching === null) {
    return 'Show bonds';
  }
  return `Show ${formatNumber(matching)} ${matching === 1 ? 'bond' : 'bonds'}`;
}

/**
 * FilterDrawer renders an open modal dialog labelled "Filters" with a close button, the rail and
 * "Show N bonds". Mounting focuses its first control; Tab and Shift+Tab wrap inside it. Esc (unless
 * a control inside already handled it, as an info popover does), the close button and "Show N
 * bonds" call `onClose`; the opener returns focus to its own button.
 */
export function FilterDrawer({ matching, onClose, children }: FilterDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    drawerRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
  }, []);

  /** onKeyDown closes the drawer on an unhandled Esc and keeps Tab and Shift+Tab inside it. */
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault();
      onClose();
      return;
    }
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

  return (
    <div className="drawer-backdrop">
      <div
        className="filter-drawer"
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
      >
        <div className="drawer-header">
          <h2 id={titleId}>Filters</h2>
          <button type="button" className="drawer-close" onClick={onClose}>
            Close filters
          </button>
        </div>
        <div className="drawer-body">{children}</div>
        <div className="drawer-footer">
          <button type="button" className="drawer-show" onClick={onClose}>
            {showLabel(matching)}
          </button>
        </div>
      </div>
    </div>
  );
}
