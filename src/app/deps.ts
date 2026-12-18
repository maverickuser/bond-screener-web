// The app's dependencies (LLD 2, 3.3): every global the screen needs (the API client, timers, the
// random source, the URL, storage, the clock, media queries, Back and Forward, and the sentinel's
// observer) is injected, so unit tests pass fakes and only browserDeps reaches the browser.
import { HttpScreenerClient, type ScreenerClient } from '../api/client';
import { browserObserver, type ObserverFactory } from '../components/ResultsTable';
import { browserStore, type StoreSource } from '../state/preferences';
import { systemRandom, type RandomSource } from '../state/random';
import { browserHistory, type HistoryPort, type Timers } from '../state/url';

/** MediaQuery is the part of MediaQueryList the app reads: whether it matches, and its changes. */
export interface MediaQuery {
  readonly matches: boolean;
  addEventListener(type: 'change', listener: () => void): void;
  removeEventListener(type: 'change', listener: () => void): void;
}

/** AppDeps are the app's dependencies; browserDeps returns the browser's. */
export interface AppDeps {
  readonly client: ScreenerClient;
  readonly timers: Timers;
  readonly random: RandomSource;
  readonly history: HistoryPort;
  readonly store: StoreSource;
  /** now returns the current time; the stale banner compares the data's date with it. */
  readonly now: () => Date;
  readonly matchMedia: (query: string) => MediaQuery;
  /** onPopState calls `listener` after Back or Forward and returns the unsubscribe function. */
  readonly onPopState: (listener: () => void) => () => void;
  readonly createObserver: ObserverFactory;
  /** copyText writes text to the clipboard (the detail's Copy ISIN button); it rejects on failure. */
  readonly copyText: (text: string) => Promise<void>;
}

/** browserTimers are the page's timers. */
const browserTimers: Timers = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => {
    clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
};

/** browserDeps returns the page's dependencies: fetch through HttpScreenerClient, the page's URL and storage. */
export function browserDeps(): AppDeps {
  return {
    client: new HttpScreenerClient(),
    timers: browserTimers,
    random: systemRandom,
    history: browserHistory(),
    store: browserStore,
    now: () => new Date(),
    matchMedia: (query) => window.matchMedia(query),
    onPopState: (listener) => {
      window.addEventListener('popstate', listener);
      return () => {
        window.removeEventListener('popstate', listener);
      };
    },
    createObserver: browserObserver,
    copyText: async (text) => {
      await navigator.clipboard.writeText(text);
    },
  };
}
