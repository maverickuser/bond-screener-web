// U-WEB-06: preferences under bs-prefs (LLD 3.3, AC-18) with a fake store.
import { afterEach, describe, expect, it } from 'vitest';
import {
  MAX_STORED_LENGTH,
  PREFERENCES_KEY,
  PREFERENCES_VERSION,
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

    expect(JSON.parse(store.getItem(PREFERENCES_KEY) ?? '')).toEqual({
      v: PREFERENCES_VERSION,
      ...DEFAULTS,
    });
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
      v: PREFERENCES_VERSION,
      columns: ['rating'],
      compact: 'yes',
      grouped: 1,
      volumePeriod: '13M',
    });

    expect(loadPreferences(storing(text))).toEqual({ ...DEFAULTS, columns: ['bond', 'rating'] });
  });

  it('always shows Bond and restores columns once each in table order', () => {
    const text = JSON.stringify({
      v: PREFERENCES_VERSION,
      columns: ['volume', 'rating', 'volume'],
    });

    expect(loadPreferences(storing(text)).columns).toEqual(['bond', 'rating', 'volume']);
  });

  describe('YTM column offered once (v2)', () => {
    const OLD = ['bond', 'rating', 'price', 'volume', 'income'];

    it('inserts ytm right after price and keeps the other choices when no version is stored', () => {
      const text = JSON.stringify({ columns: OLD, compact: true, volumePeriod: '3M' });

      expect(loadPreferences(storing(text))).toEqual({
        ...DEFAULTS,
        columns: ['bond', 'rating', 'price', 'ytm', 'volume', 'income'],
        compact: true,
        volumePeriod: '3M',
      });
    });

    it('puts ytm in table order when price is not shown, and after a last column', () => {
      const noPrice = JSON.stringify({ columns: ['bond', 'maturity', 'issuerType'] });
      const last = JSON.stringify({ columns: ['bond', 'issuerType'] });

      expect(loadPreferences(storing(noPrice)).columns).toEqual([
        'bond',
        'maturity',
        'ytm',
        'issuerType',
      ]);
      expect(loadPreferences(storing(last)).columns).toEqual(['bond', 'ytm', 'issuerType']);
    });

    it('treats an older version number like none, and leaves a stored list that has ytm alone', () => {
      const v1 = JSON.stringify({ v: 1, columns: ['bond', 'price'] });
      const has = JSON.stringify({ columns: ['bond', 'ytm', 'price'] });

      expect(loadPreferences(storing(v1)).columns).toEqual(['bond', 'price', 'ytm']);
      expect(loadPreferences(storing(has)).columns).toEqual(['bond', 'price', 'ytm']);
    });

    it('is idempotent: loading, saving and loading again inserts ytm once', () => {
      const store = new MemoryStore();
      store.setItem(PREFERENCES_KEY, JSON.stringify({ columns: OLD }));
      const first = loadPreferences(() => store);
      savePreferences(first, () => store);
      const second = loadPreferences(() => store);

      expect(second).toEqual(first);
      expect(second.columns.filter((id) => id === 'ytm')).toHaveLength(1);
      expect(JSON.parse(store.items.get(PREFERENCES_KEY) ?? '{}')).toMatchObject({
        v: PREFERENCES_VERSION,
      });
    });

    it('keeps an unticked ytm unticked once saved at the current version', () => {
      const store = new MemoryStore();
      store.setItem(PREFERENCES_KEY, JSON.stringify({ columns: OLD }));
      const migrated = loadPreferences(() => store);
      savePreferences(
        { ...migrated, columns: migrated.columns.filter((id) => id !== 'ytm') },
        () => store,
      );

      expect(loadPreferences(() => store).columns).toEqual([
        'bond',
        'rating',
        'price',
        'volume',
        'income',
      ]);
    });

    it('does not insert ytm into a list that is invalid, and gives the defaults for corrupt text', () => {
      const unknown = JSON.stringify({ columns: ['bond', 'duration'] });

      expect(loadPreferences(storing(unknown)).columns).toEqual(DEFAULTS.columns);
      expect(loadPreferences(storing('{"columns": ['))).toEqual(DEFAULTS);
    });
  });

  it('uses localStorage by default', () => {
    expect(browserStore()).toBe(window.localStorage);
    savePreferences({ ...DEFAULTS, grouped: true });

    expect(window.localStorage.getItem('bs-prefs')).toBe(
      JSON.stringify({ v: PREFERENCES_VERSION, ...DEFAULTS, grouped: true }),
    );
    expect(loadPreferences().grouped).toBe(true);
  });
});
