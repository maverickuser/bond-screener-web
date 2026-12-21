// U-WEB-06: preferences under bs-prefs (LLD 3.3, AC-18) with a fake store.
import { afterEach, describe, expect, it } from 'vitest';
import {
  MAX_STORED_LENGTH,
  PREFERENCES_KEY,
  browserStore,
  defaultPreferences,
  loadPreferences,
  savePreferences,
  type KeyValueStore,
  type Preferences,
} from './preferences';

/** MemoryStore is a fake Web Storage. */
class MemoryStore implements KeyValueStore {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

/** ThrowingStore throws on every call, as blocked or full storage does. */
const throwingStore: KeyValueStore = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
};

/** storing returns a source over a store holding text under bs-prefs. */
function storing(text: string): () => KeyValueStore {
  const store = new MemoryStore();
  store.setItem(PREFERENCES_KEY, text);
  return () => store;
}

const DEFAULTS: Preferences = {
  columns: ['bond', 'rating', 'coupon', 'maturity', 'price', 'ytm', 'volume'],
  compact: false,
  grouped: false,
  volumePeriod: '1M',
  startNoteDismissed: false,
  staleDismissedFor: null,
};

describe('preferences', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('defaults to Essentials columns, not compact, not grouped and 1M', () => {
    expect(defaultPreferences()).toEqual(DEFAULTS);
    expect(loadPreferences(() => new MemoryStore())).toEqual(DEFAULTS);
  });

  it('saves and restores columns, compact, grouped and volume period under bs-prefs', () => {
    const store = new MemoryStore();
    const preferences: Preferences = {
      columns: ['bond', 'rating', 'income', 'issuerType'],
      compact: true,
      grouped: true,
      volumePeriod: '6M',
      startNoteDismissed: true,
      staleDismissedFor: '2026-10-12',
    };

    expect(savePreferences(preferences, () => store)).toBe(true);

    expect([...store.items.keys()]).toEqual(['bs-prefs']);
    expect(loadPreferences(() => store)).toEqual(preferences);
  });

  it('keeps a dismissed stale date only in YYYY-MM-DD form and the start note only when true', () => {
    for (const [stored, expected] of [
      [{ staleDismissedFor: '2026-10-12', startNoteDismissed: true }, ['2026-10-12', true]],
      [{ staleDismissedFor: '12 Oct 2026', startNoteDismissed: 'yes' }, [null, false]],
      [{ staleDismissedFor: 20261012, startNoteDismissed: 1 }, [null, false]],
    ] as const) {
      const loaded = loadPreferences(storing(JSON.stringify(stored)));
      expect([loaded.staleDismissedFor, loaded.startNoteDismissed]).toEqual(expected);
    }
  });

  it('stores only the preference fields', () => {
    const store = new MemoryStore();
    const extra = { ...DEFAULTS, secret: 'x' } as Preferences;

    savePreferences(extra, () => store);

    expect(JSON.parse(store.getItem(PREFERENCES_KEY) ?? '')).toEqual(DEFAULTS);
  });

  it('gives defaults when the store throws on read, and reports a failed save', () => {
    expect(loadPreferences(() => throwingStore)).toEqual(DEFAULTS);
    expect(savePreferences(DEFAULTS, () => throwingStore)).toBe(false);
  });

  it('gives defaults when reaching the store itself throws', () => {
    const blocked = (): KeyValueStore => {
      throw new Error('SecurityError');
    };

    expect(loadPreferences(blocked)).toEqual(DEFAULTS);
    expect(savePreferences(DEFAULTS, blocked)).toBe(false);
  });

  it('gives defaults for corrupt JSON, a non-object value and over-long text', () => {
    expect(loadPreferences(storing('{"compact":tru'))).toEqual(DEFAULTS);
    expect(loadPreferences(storing('null'))).toEqual(DEFAULTS);
    expect(loadPreferences(storing('[true]'))).toEqual(DEFAULTS);
    expect(loadPreferences(storing('"compact"'))).toEqual(DEFAULTS);
    const long = JSON.stringify({ compact: true, pad: 'x'.repeat(MAX_STORED_LENGTH) });
    expect(loadPreferences(storing(long))).toEqual(DEFAULTS);
  });

  it('gives default columns when any stored column is unknown, keeping the other fields', () => {
    const text = JSON.stringify({ columns: ['bond', 'duration'], compact: true });

    expect(loadPreferences(storing(text))).toEqual({ ...DEFAULTS, compact: true });
    expect(loadPreferences(storing(JSON.stringify({ columns: 'bond' })))).toEqual(DEFAULTS);
    expect(loadPreferences(storing(JSON.stringify({ columns: ['bond', 7] })))).toEqual(DEFAULTS);
  });

  it('gives each invalid field its default', () => {
    const text = JSON.stringify({
      columns: ['rating'],
      compact: 'yes',
      grouped: 1,
      volumePeriod: '13M',
    });

    expect(loadPreferences(storing(text))).toEqual({ ...DEFAULTS, columns: ['bond', 'rating'] });
  });

  it('always shows Bond and restores columns once each in table order', () => {
    const text = JSON.stringify({ columns: ['volume', 'rating', 'volume'] });

    expect(loadPreferences(storing(text)).columns).toEqual(['bond', 'rating', 'volume']);
  });

  it('uses localStorage by default', () => {
    expect(browserStore()).toBe(window.localStorage);
    savePreferences({ ...DEFAULTS, grouped: true });

    expect(window.localStorage.getItem('bs-prefs')).toBe(
      JSON.stringify({ ...DEFAULTS, grouped: true }),
    );
    expect(loadPreferences().grouped).toBe(true);
  });
});
