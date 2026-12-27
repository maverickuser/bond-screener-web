// The results toolbar (LLD 4.2, AC-10, AC-11, AC-12): the sort select, the group, compact and hide
// filters toggles, and the columns menu.
import { useRef, useState, type ReactNode } from 'react';
import type { ColumnId } from '../domain/columns';
import {
  isReversed,
  isSortKey,
  REVERSED_SORT_LABELS,
  SORT_KEYS,
  SORT_LABELS,
  type ScreenerSort,
} from '../domain/sort';
import { ColumnsMenu } from './ColumnsMenu';

/** ToolbarProps describe the current sort and preferences, each with its change callback. */
export interface ToolbarProps {
  readonly sort: ScreenerSort;
  readonly onSortChange: (sort: ScreenerSort) => void;
  readonly grouped: boolean;
  readonly onGroupedChange: (grouped: boolean) => void;
  readonly compact: boolean;
  readonly onCompactChange: (compact: boolean) => void;
  readonly filtersHidden: boolean;
  readonly onFiltersHiddenChange: (hidden: boolean) => void;
  readonly columns: readonly ColumnId[];
  readonly onColumnsChange: (columns: readonly ColumnId[]) => void;
  /** compactView folds the secondary controls behind one "View" button (phones, decision 0043). */
  readonly compactView?: boolean;
  /** viewExtras are further controls shown in the View panel: the traded-volume period. */
  readonly viewExtras?: ReactNode;
}

/** ToggleProps describe one toolbar toggle button. */
interface ToggleProps {
  readonly label: string;
  readonly pressed: boolean;
  readonly onChange: (pressed: boolean) => void;
}

/** Toggle renders an aria-pressed button that reports the opposite of its state when clicked. */
function Toggle({ label, pressed, onChange }: ToggleProps) {
  return (
    <button
      type="button"
      className="toolbar-toggle"
      aria-pressed={pressed}
      onClick={() => {
        onChange(!pressed);
      }}
    >
      {label}
    </button>
  );
}

/**
 * ViewPanel renders the "View" button, which shows and hides the secondary controls below it. Esc
 * inside the panel, unless a control there handled it, closes it and returns focus to the button.
 */
function ViewPanel({ children }: { readonly children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  return (
    <div
      className="view-control"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape' && !event.defaultPrevented) {
          event.preventDefault();
          setOpen(false);
          buttonRef.current?.focus();
        }
      }}
    >
      <button
        type="button"
        ref={buttonRef}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        View
      </button>
      {open && <div className="view-panel">{children}</div>}
    </div>
  );
}

/**
 * Toolbar renders the sort select with one option per sort key, the "Group by issuer", "Compact
 * rows" and "Hide filters" toggles, and the columns menu. Choosing an option sends that key with
 * its default order (left absent), which its label names. While a column header has reversed the
 * order, the select shows an extra selected option naming it ("Coupon low to high"), so it never
 * claims the default and re-choosing the default option sends a change. With `compactView` the
 * toggles, the columns menu and `viewExtras` sit behind "View"; "Hide filters" is left out there,
 * because phones have no filter rail to hide.
 */
export function Toolbar({
  sort,
  onSortChange,
  grouped,
  onGroupedChange,
  compact,
  onCompactChange,
  filtersHidden,
  onFiltersHiddenChange,
  columns,
  onColumnsChange,
  compactView = false,
  viewExtras,
}: ToolbarProps) {
  const groupToggle = (
    <Toggle label="Group by issuer" pressed={grouped} onChange={onGroupedChange} />
  );
  const compactToggle = (
    <Toggle label="Compact rows" pressed={compact} onChange={onCompactChange} />
  );
  const columnsMenu = <ColumnsMenu columns={columns} onChange={onColumnsChange} />;
  const reversed = isReversed(sort);
  const reversedValue = `${sort.key}-reversed`;
  return (
    <div className="toolbar" role="group" aria-label="Results options">
      <label className="sort-select">
        Sort by{' '}
        <select
          value={reversed ? reversedValue : sort.key}
          onChange={(event) => {
            if (isSortKey(event.target.value)) {
              onSortChange({ key: event.target.value });
            }
          }}
        >
          {SORT_KEYS.map((key) => [
            <option key={key} value={key}>
              {SORT_LABELS[key]}
            </option>,
            reversed && key === sort.key && (
              <option key={reversedValue} value={reversedValue}>
                {REVERSED_SORT_LABELS[key]}
              </option>
            ),
          ])}
        </select>
      </label>
      {compactView ? (
        <ViewPanel>
          {groupToggle}
          {compactToggle}
          {columnsMenu}
          {viewExtras}
        </ViewPanel>
      ) : (
        <>
          {groupToggle}
          {compactToggle}
          <Toggle label="Hide filters" pressed={filtersHidden} onChange={onFiltersHiddenChange} />
          {columnsMenu}
        </>
      )}
    </div>
  );
}
