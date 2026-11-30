// The columns menu (LLD 4.2, AC-12): the three column sets and one checkbox per column, in a popup
// that traps focus while open.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import {
  COLUMN_IDS,
  COLUMN_SET_COLUMNS,
  COLUMN_SET_LABELS,
  COLUMN_SETS,
  COLUMNS,
  shownColumns,
  toggleColumn,
  type ColumnId,
} from '../domain/columns';

/** ColumnsMenuProps describe the selected columns and the change, which receives the new selection. */
export interface ColumnsMenuProps {
  readonly columns: readonly ColumnId[];
  readonly onChange: (columns: readonly ColumnId[]) => void;
}

/** FOCUSABLE selects the menu's enabled controls, the stops of its focus trap. */
const FOCUSABLE = 'button:not([disabled]), input:not([disabled])';

/**
 * ColumnsMenu renders a "Columns" button that opens a modal popup with the column sets (pressed
 * while the shown columns are exactly the set's) and a checkbox per column; Bond is checked and
 * disabled. Opening focuses the first control, and Tab and Shift+Tab wrap inside the popup. Esc
 * (unless a control inside already handled it), "Done" or the button closes it and returns focus to
 * the button; a click outside closes it without moving focus.
 */
export function ColumnsMenu({ columns, onChange }: ColumnsMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const shown = shownColumns(columns);

  /** close closes the popup and returns focus to the Columns button. */
  function close(): void {
    setOpen(false);
    buttonRef.current?.focus();
  }

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const doc = buttonRef.current?.ownerDocument ?? document;
    menuRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    /** onClick closes the popup on a click outside the button and the popup. */
    function onClick(event: MouseEvent): void {
      if (event.target instanceof Node && wrapperRef.current?.contains(event.target) === true) {
        return;
      }
      setOpen(false);
    }

    doc.addEventListener('click', onClick);
    return () => {
      doc.removeEventListener('click', onClick);
    };
  }, [open]);

  /** onKeyDown closes the popup on an unhandled Esc and keeps Tab and Shift+Tab inside it. */
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    const stops = Array.from(menuRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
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
    <span className="columns-menu" ref={wrapperRef}>
      <button
        type="button"
        ref={buttonRef}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => {
          setOpen(!open);
        }}
      >
        Columns
      </button>
      {open && (
        <div
          className="columns-popup"
          id={menuId}
          ref={menuRef}
          role="dialog"
          aria-modal="true"
          aria-label="Columns"
          onKeyDown={onKeyDown}
        >
          <div className="column-sets" role="group" aria-label="Column sets">
            {COLUMN_SETS.map((set) => (
              <button
                type="button"
                key={set}
                aria-pressed={COLUMN_SET_COLUMNS[set].join() === shown.join()}
                onClick={() => {
                  onChange(COLUMN_SET_COLUMNS[set]);
                }}
              >
                {COLUMN_SET_LABELS[set]}
              </button>
            ))}
          </div>
          <fieldset className="column-choices">
            <legend>Shown columns</legend>
            {COLUMN_IDS.map((id) => (
              <label key={id}>
                <input
                  type="checkbox"
                  checked={shown.includes(id)}
                  disabled={id === 'bond'}
                  onChange={() => {
                    onChange(toggleColumn(columns, id));
                  }}
                />
                {COLUMNS[id].header}
              </label>
            ))}
          </fieldset>
          <button type="button" onClick={close}>
            Done
          </button>
        </div>
      )}
    </span>
  );
}
