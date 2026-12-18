// The page's notices (decision 0010): one compact line in a tinted box with a close button, as
// inline notifications are built in Carbon, Polaris and Atlassian's design systems. The close button
// is at least 24 px square (WCAG 2.2, 2.5.8) and is named for screen readers; after a dismissal,
// focus moves to the next notice's close button, or else to the page's search box, so it is not lost.
import { useRef, type ReactNode } from 'react';

/** NoticeProps hold the tone, the notice's accessible name, its text and the dismissal. */
export interface NoticeProps {
  readonly tone: 'info' | 'warn';
  /** label names the note for assistive technology and its close button ("Dismiss <label>"). */
  readonly label: string;
  readonly onDismiss: () => void;
  readonly children: ReactNode;
}

/** nextFocus returns where focus goes after a notice closes: the next notice, else the search box. */
function nextFocus(notice: HTMLElement): HTMLElement | null {
  const next = notice.nextElementSibling;
  if (next instanceof HTMLElement && next.classList.contains('notice')) {
    return next.querySelector<HTMLElement>('.notice-close');
  }
  return notice.closest('main')?.querySelector<HTMLElement>('input[type="search"]') ?? null;
}

/** Notice renders a note with its text and a close button that calls onDismiss. */
export function Notice({ tone, label, onDismiss, children }: NoticeProps) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} className={`notice notice-${tone}`} role="note" aria-label={label}>
      <p className="notice-text">{children}</p>
      <button
        type="button"
        className="notice-close"
        aria-label={`Dismiss ${label.toLowerCase()}`}
        onClick={() => {
          const target = ref.current === null ? null : nextFocus(ref.current);
          onDismiss();
          target?.focus();
        }}
      >
        <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width="16" height="16">
          <path
            d="M4 4l8 8M12 4l-8 8"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}
