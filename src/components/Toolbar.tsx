// The results toolbar (LLD 4.2, AC-10, AC-11, AC-12): the sort select, the group, compact and hide
// filters toggles, and the columns menu.
import type { ColumnId } from '../domain/columns';
import { isSortKey, SORT_KEYS, SORT_LABELS, type ScreenerSort } from '../domain/sort';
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
 * Toolbar renders the sort select with one option per sort key, the "Group by issuer", "Compact
 * rows" and "Hide filters" toggles, and the columns menu. The select shows the current sort's key;
 * choosing an option sends that key with its default order (left absent), which its label names.
 * A reversed order, set from a column header, is shown by the table header (W9).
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
}: ToolbarProps) {
  return (
    <div className="toolbar" role="group" aria-label="Results options">
      <label className="sort-select">
        Sort by{' '}
        <select
          value={sort.key}
          onChange={(event) => {
            if (isSortKey(event.target.value)) {
              onSortChange({ key: event.target.value });
            }
          }}
        >
          {SORT_KEYS.map((key) => (
            <option key={key} value={key}>
              {SORT_LABELS[key]}
            </option>
          ))}
        </select>
      </label>
      <Toggle label="Group by issuer" pressed={grouped} onChange={onGroupedChange} />
      <Toggle label="Compact rows" pressed={compact} onChange={onCompactChange} />
      <Toggle label="Hide filters" pressed={filtersHidden} onChange={onFiltersHiddenChange} />
      <ColumnsMenu columns={columns} onChange={onColumnsChange} />
    </div>
  );
}
