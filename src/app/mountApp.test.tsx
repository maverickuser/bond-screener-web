import { act } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountApp, ROOT_ELEMENT_ID } from './mountApp';

afterEach(() => {
  document.body.replaceChildren();
  vi.resetModules();
});

/** addRootElement adds the element index.html provides and returns it. */
function addRootElement(): HTMLElement {
  const container = document.createElement('div');
  container.id = ROOT_ELEMENT_ID;
  document.body.append(container);
  return container;
}

describe('mountApp', () => {
  it('renders the app into the root element and returns a root that unmounts it', () => {
    const container = addRootElement();

    let root: Root | undefined;
    act(() => {
      root = mountApp(document);
    });

    expect(container.querySelector('h1')?.textContent).toBe('Bond Screener');
    act(() => root?.unmount());
    expect(container.childElementCount).toBe(0);
  });

  it('throws a message naming the missing element when the page has no root element', () => {
    expect(() => mountApp(document)).toThrow('index.html has no element with id "root"');
  });
});

describe('main', () => {
  it('mounts the app into the page when the entry module loads', async () => {
    const container = addRootElement();

    await act(async () => {
      await import('./main');
    });

    expect(container.querySelector('h1')?.textContent).toBe('Bond Screener');
  });
});
