// Display preferences (LLD 3.3, AC-18): the only file that touches browser storage. Every read and
// write is wrapped in try/catch, so a throwing store or a corrupt value gives the defaults.
import { COLUMN_SET_COLUMNS, isColumnId, shownColumns, type ColumnId } from '../domain/columns';
import { DEFAULT_VOLUME_PERIOD, isVolumePeriod, type VolumePeriod } from '../domain/volumePeriod';

/** PREFERENCES_KEY is the storage key of the preferences. */
export const PREFERENCES_KEY = 'bs-prefs';

/** MAX_STORED_LENGTH bounds the stored text read back; anything longer is corrupt. */
export const MAX_STORED_LENGTH = 4096;

/** Preferences are the display choices kept across visits. */
export interface Preferences {
  readonly columns: readonly ColumnId[];
  readonly compact: boolean;
  readonly grouped: boolean;
  readonly volumePeriod: VolumePeriod;
}

/** KeyValueStore is the part of the Web Storage API used here; tests pass a fake. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** StoreSource returns the store; reaching localStorage itself can throw when storage is blocked. */
export type StoreSource = () => KeyValueStore;

/** browserStore returns the page's localStorage. */
export const browserStore: StoreSource = () => localStorage;

/** defaultPreferences returns the defaults: Essentials columns, not compact, not grouped, 1M. */
export function defaultPreferences(): Preferences {
  return {
    columns: COLUMN_SET_COLUMNS.essentials,
    compact: false,
    grouped: false,
    volumePeriod: DEFAULT_VOLUME_PERIOD,
  };
}

/**
 * columnsOf returns stored columns in table order with Bond always shown, or null when the value
 * is not an array of known column ids.
 */
function columnsOf(value: unknown): readonly ColumnId[] | null {
  if (!Array.isArray(value) || !value.every((id) => typeof id === 'string' && isColumnId(id))) {
    return null;
  }
  return shownColumns(value as string[]);
}

/** parsePreferences returns stored text as preferences; each missing or invalid field is its default. */
function parsePreferences(text: string): Preferences {
  const defaults = defaultPreferences();
  const value: unknown = JSON.parse(text);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return defaults;
  }
  const stored = value as Record<string, unknown>;
  const period = stored['volumePeriod'];
  return {
    columns: columnsOf(stored['columns']) ?? defaults.columns,
    compact: typeof stored['compact'] === 'boolean' ? stored['compact'] : defaults.compact,
    grouped: typeof stored['grouped'] === 'boolean' ? stored['grouped'] : defaults.grouped,
    volumePeriod:
      typeof period === 'string' && isVolumePeriod(period) ? period : defaults.volumePeriod,
  };
}

/**
 * loadPreferences returns the stored preferences under PREFERENCES_KEY. Nothing stored, a throwing
 * store, text over MAX_STORED_LENGTH or corrupt JSON give the defaults.
 */
export function loadPreferences(source: StoreSource = browserStore): Preferences {
  try {
    const text = source().getItem(PREFERENCES_KEY);
    if (text === null || text.length > MAX_STORED_LENGTH) {
      return defaultPreferences();
    }
    return parsePreferences(text);
  } catch {
    return defaultPreferences();
  }
}

/** savePreferences stores the preferences and reports whether the store accepted them. */
export function savePreferences(
  preferences: Preferences,
  source: StoreSource = browserStore,
): boolean {
  try {
    const { columns, compact, grouped, volumePeriod } = preferences;
    source().setItem(PREFERENCES_KEY, JSON.stringify({ columns, compact, grouped, volumePeriod }));
    return true;
  } catch {
    return false;
  }
}
