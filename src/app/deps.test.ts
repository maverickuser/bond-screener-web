// The browser dependencies (LLD 2): each one adapts the page's own API.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpScreenerClient } from '../api/client';
import { browserObserver } from '../components/ResultsTable';
import { browserStore } from '../state/preferences';
import { systemRandom } from '../state/random';
import { browserDeps } from './deps';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('browserDeps', () => {
  it('uses the HTTP client, the system random source, local storage and the browser observer', () => {
    const deps = browserDeps();

    expect(deps.client).toBeInstanceOf(HttpScreenerClient);
    expect(deps.random).toBe(systemRandom);
    expect(deps.store).toBe(browserStore);
    expect(deps.createObserver).toBe(browserObserver);
    expect(deps.history.query()).toBe(location.search.replace(/^\?/, ''));
  });

  it('copies text through the clipboard, and rejects when the clipboard is missing or refuses', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await expect(browserDeps().copyText('INE001A07AB1')).resolves.toBeUndefined();
    expect(writeText).toHaveBeenCalledWith('INE001A07AB1');

    vi.stubGlobal('navigator', {
      clipboard: { writeText: () => Promise.reject(new Error('denied')) },
    });
    await expect(browserDeps().copyText('INE001A07AB1')).rejects.toThrow('denied');

    vi.stubGlobal('navigator', {});
    await expect(browserDeps().copyText('INE001A07AB1')).rejects.toBeInstanceOf(TypeError);
  });

  it('reads the clock and the page media queries', () => {
    vi.useFakeTimers({ now: new Date('2026-11-28T06:00:00Z') });
    const matchMedia = vi.fn(() => ({ matches: true }));
    vi.stubGlobal('matchMedia', matchMedia);
    const deps = browserDeps();

    expect(deps.now().toISOString()).toBe('2026-11-28T06:00:00.000Z');
    expect(deps.matchMedia('(max-width: 900px)').matches).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith('(max-width: 900px)');
  });

  it('schedules and cancels with the page timers', () => {
    vi.useFakeTimers();
    const { timers } = browserDeps();
    const fired = vi.fn();
    timers.setTimeout(fired, 10);
    timers.clearTimeout(timers.setTimeout(fired, 10));
    vi.advanceTimersByTime(10);

    expect(fired).toHaveBeenCalledTimes(1);
  });

  it('reports Back and Forward until unsubscribed', () => {
    const listener = vi.fn();
    const unsubscribe = browserDeps().onPopState(listener);
    window.dispatchEvent(new PopStateEvent('popstate'));
    unsubscribe();
    window.dispatchEvent(new PopStateEvent('popstate'));

    expect(listener).toHaveBeenCalledTimes(1);
  });
});
