import { act } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ScreenerClient } from '../api/client';
import type { AppDeps } from './deps';
import { mountApp, ROOT_ELEMENT_ID } from './mountApp';

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.resetModules();
});

/** addRootElement adds the element index.html provides and returns it. */
function addRootElement(): HTMLElement {
  const container = document.createElement('div');
  container.id = ROOT_ELEMENT_ID;
  document.body.append(container);
  return container;
}

/** media is a media query that never matches. */
const media = () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} });

/** quietDeps are dependencies whose calls never answer, so the page stays loading. */
function quietDeps(): AppDeps {
  const pending = () => new Promise<never>(() => {});
  const client: ScreenerClient = {
    listBonds: pending,
    getFacets: pending,
    getBondDetail: pending,
    getVolumes: pending,
  };
  return {
    client,
    timers: { setTimeout: () => 0, clearTimeout: () => {} },
    random: () => 0,
    history: { query: () => '', replace: () => {}, push: () => {} },
    store: () => ({ getItem: () => null, setItem: () => {} }),
    now: () => new Date('2026-11-28T00:00:00Z'),
    matchMedia: media,
    onPopState: () => () => {},
    createObserver: () => ({ observe: () => {}, disconnect: () => {} }),
    copyText: () => Promise.resolve(),
  };
}

describe('mountApp', () => {
  it('renders the app into the root element and returns a root that unmounts it', () => {
    const container = addRootElement();

    let root: Root | undefined;
    act(() => {
      root = mountApp(document, quietDeps());
    });

    expect(container.querySelector('h1')?.textContent).toBe('Bond Screener');
    act(() => root?.unmount());
    expect(container.childElementCount).toBe(0);
  });

  it('throws a message naming the missing element when the page has no root element', () => {
    expect(() => mountApp(document, quietDeps())).toThrow(
      'index.html has no element with id "root"',
    );
  });
});

describe('main', () => {
  it('mounts the app with the browser dependencies when the entry module loads', async () => {
    const container = addRootElement();
    const fetch = vi.fn<(url: string) => Promise<never>>(() => new Promise<never>(() => {}));
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('matchMedia', media);

    await act(async () => {
      await import('./main');
    });

    expect(container.querySelector('h1')?.textContent).toBe('Bond Screener');
    expect(fetch.mock.calls.map(([url]) => url)).toContain('/v1/screener/bonds');
    expect(fetch.mock.calls.map(([url]) => url)).toContain('/v1/screener/facets');
  });
});
