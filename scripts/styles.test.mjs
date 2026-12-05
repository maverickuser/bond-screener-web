// U-WEB-20 (themes, component styles and fonts, AC-19, AC-20): the stylesheet's light and dark
// palettes meet WCAG 2.1 AA contrast, data-theme forces either, prefers-reduced-motion turns
// transitions and animations off, the components are styled with palette tokens only, and Inter is served from public/fonts as byte-identical copies of the pinned inter-ui release with
// its SIL Open Font License. The stylesheet is read as text: jsdom evaluates no media queries.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** ROOT is the repository root. */
const ROOT = join(import.meta.dirname, '..');

/** CSS is the site stylesheet's text, without comments. */
const CSS = (await readFile(join(ROOT, 'src/app/styles.css'), 'utf8')).replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);

/** block returns the declarations of the first rule whose selector is exactly `selector`. */
function block(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(CSS);
  if (match === null) {
    throw new Error(`styles.css has no rule for ${selector}`);
  }
  return match[1];
}

/**
 * rulesFor returns the declarations of every top-level rule whose comma-separated selector list
 * names `selector`, joined; it throws when there is none.
 */
function rulesFor(selector) {
  const found = RULES.filter((rule) => rule.selectors.includes(selector)).map((rule) => rule.body);
  if (found.length === 0) {
    throw new Error(`styles.css has no rule naming ${selector}`);
  }
  return found.join('\n');
}

/** RULES are the stylesheet's plain rules (no at-rules), each with its selector list and body. */
const RULES = [...CSS.matchAll(/(?:^|\n)([^@{}\s][^{}]*)\{([^{}]*)\}/g)].map(([, head, body]) => ({
  selectors: head.split(',').map((part) => part.trim()),
  body,
}));

/** PALETTE maps each colour token of :root to its light and dark hex values. */
const PALETTE = Object.fromEntries(
  [...block(':root').matchAll(/--([\w-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/g)].map(
    ([, name, light, dark]) => [name, { light, dark }],
  ),
);

/** luminance returns the WCAG 2.1 relative luminance of a #rrggbb colour. */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** contrast returns the WCAG 2.1 contrast ratio of two #rrggbb colours. */
function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** TEXT_PAIRS are foreground and background tokens used together for text: AA needs 4.5:1. */
const TEXT_PAIRS = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text-muted', 'bg'],
  ['text-muted', 'surface'],
  ['accent', 'bg'],
  ['accent', 'surface'],
  ['accent-text', 'accent'],
  ['danger', 'bg'],
  ['danger', 'surface'],
  ['danger', 'danger-bg'],
  ['warn-text', 'warn-bg'],
];

/** UI_PAIRS are borders and focus rings against their backgrounds: AA needs 3:1 (WCAG 1.4.11). */
const UI_PAIRS = [
  ['border', 'bg'],
  ['border', 'surface'],
  ['focus', 'bg'],
  ['focus', 'surface'],
];

describe('palettes', () => {
  it('defines every token in both palettes', () => {
    const names = [...TEXT_PAIRS, ...UI_PAIRS].flat();
    for (const name of names) {
      expect(PALETTE[name], name).toBeDefined();
    }
  });

  it.each(['light', 'dark'])('meets WCAG 2.1 AA contrast in the %s palette', (theme) => {
    /** @type {(pairs: string[][], minimum: number) => void} */
    const check = (pairs, minimum) => {
      for (const [fg, bg] of pairs) {
        const ratio = contrast(PALETTE[fg][theme], PALETTE[bg][theme]);
        expect(ratio, `${fg} on ${bg}`).toBeGreaterThanOrEqual(minimum);
      }
    };
    check(TEXT_PAIRS, 4.5);
    check(UI_PAIRS, 3);
  });

  it('follows prefers-color-scheme by default and lets data-theme force light or dark', () => {
    expect(block(':root')).toMatch(/color-scheme:\s*light dark;/);
    expect(block(":root[data-theme='light']").trim()).toBe('color-scheme: light;');
    expect(block(":root[data-theme='dark']").trim()).toBe('color-scheme: dark;');
  });

  it('defines every custom property on :root as a light-dark(#hex, #hex) pair, bar the allow-list', () => {
    /** NON_PAIR_TOKENS may hold other values: the backdrop is translucent. */
    const NON_PAIR_TOKENS = ['backdrop'];
    const names = [...block(':root').matchAll(/--([\w-]+):/g)].map((match) => match[1]);
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      if (!NON_PAIR_TOKENS.includes(name)) {
        expect(PALETTE[name], `--${name}`).toBeDefined();
      }
    }
  });

  it('draws focus rings, pressed toggles and layout parts with the palette and the AC-19 rules', () => {
    expect(block(':focus-visible')).toMatch(/outline: 2px solid var\(--focus\);/);
    const pressed = block("button[aria-pressed='true']");
    expect(pressed).toContain('background: var(--accent);');
    expect(pressed).toContain('color: var(--accent-text);');
    expect(block('.results-column')).toContain('overflow-x: auto;');
    expect(block('.scroll-sentinel')).toContain('height: 1px;');
    expect(block('.drawer-backdrop')).toContain('position: fixed;');
    expect(block('.filter-drawer')).toMatch(/max-height: 85vh;\s*max-height: 85dvh;/);
    expect(block('body')).toContain('overflow-wrap: break-word;');
  });

  it('gives every rule that sets both a text colour and a background a checked text pair', () => {
    const checked = TEXT_PAIRS.map(([fg, bg]) => `${fg} on ${bg}`);
    let pairs = 0;
    for (const { selectors, body } of RULES) {
      const fg = /(?:^|[\s;])color: var\(--([\w-]+)\)/.exec(body)?.[1];
      const bg = /background: var\(--([\w-]+)\)/.exec(body)?.[1];
      if (fg !== undefined && bg !== undefined) {
        pairs += 1;
        expect(checked, selectors.join(', ')).toContain(`${fg} on ${bg}`);
      }
    }
    expect(pairs).toBeGreaterThanOrEqual(3);
  });

  it('uses colours only through the palette tokens', () => {
    const outsideRoot = CSS.replace(block(':root'), '');
    expect(outsideRoot).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(|light-dark\(/i);
  });
});

describe('component styles (W16b)', () => {
  it('draws histogram bars at --bar-height, in-range bars in the accent', () => {
    expect(rulesFor('.histogram')).toMatch(/display: flex;[\s\S]*align-items: flex-end;/);
    expect(rulesFor('.histogram')).toMatch(/height: 3rem;/);
    expect(rulesFor('.histogram-bar')).toContain('height: var(--bar-height, 0%);');
    expect(rulesFor('.histogram-bar')).toContain('background: var(--border);');
    expect(rulesFor('.histogram-bar-in')).toContain('background: var(--accent);');
    expect(rulesFor('.histogram-label')).toContain('clip-path: inset(50%);');
  });

  it('shows pressed chips in the accent with their count, and dims zero-count chips with a checked pair', () => {
    expect(rulesFor('.chips')).toContain('flex-wrap: wrap;');
    expect(rulesFor(".chip[aria-pressed='true'] .chip-count")).toContain('color: inherit;');
    expect(rulesFor('.chip-count')).toContain('color: var(--text-muted);');
    expect(rulesFor('.chip-zero')).toContain('color: var(--text-muted);');
    expect(rulesFor('.chip-zero')).not.toMatch(/opacity/);
  });

  it.each([
    '.col-rating',
    '.col-coupon',
    '.col-maturity',
    '.col-price',
    '.col-volume',
    '.col-income',
    '.col-ratedOn',
  ])('never wraps the rating and numeric cells of %s', (selector) => {
    expect(rulesFor(selector)).toContain('white-space: nowrap;');
  });

  it('lets a wide table scroll inside the results column, and keeps the 1 px sentinel', () => {
    expect(
      block('.results-column')
        .trim()
        .split(/\s*\n\s*/),
    ).toEqual(['flex: 1 1 auto;', 'min-width: 0;', 'overflow-x: auto;']);
    expect(rulesFor('.results table')).toContain('width: 100%;');
    expect(block('.scroll-sentinel').trim()).toBe('height: 1px;');
  });

  it('styles cards, the detail and the result states with palette pairs', () => {
    expect(rulesFor('.bond-card')).toContain('border: 1px solid var(--border);');
    expect(rulesFor('.bond-detail')).toContain('background: var(--surface);');
    expect(rulesFor('.detail-default')).toContain('color: var(--danger);');
    expect(rulesFor('.tag-default')).toMatch(
      /background: var\(--danger-bg\);[\s\S]*color: var\(--danger\);/,
    );
    expect(rulesFor('.stale-banner')).toMatch(
      /background: var\(--warn-bg\);[\s\S]*color: var\(--warn-text\);/,
    );
    expect(rulesFor('.list-error')).toContain('color: var(--danger);');
    expect(rulesFor('.list-busy')).toContain('color: var(--text-muted);');
  });
});

describe('reduced motion', () => {
  it('turns every transition and animation off under prefers-reduced-motion', () => {
    const match =
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\*,\s*\*::before,\s*\*::after\s*\{([^}]*)\}/.exec(
        CSS,
      );
    expect(match).not.toBeNull();
    const declarations = match?.[1] ?? '';
    expect(declarations).toContain('transition: none !important;');
    expect(declarations).toContain('animation: none !important;');
  });

  it('is the only place motion is switched off, so motion exists to switch off', () => {
    expect(CSS).toMatch(/transition:\s*\n?\s*background-color/);
    expect(CSS).toMatch(/animation: drawer-in/);
  });
});

describe('fonts', () => {
  /** FONT_URLS are the files the @font-face rules name, in order. */
  const FONT_URLS = [...CSS.matchAll(/@font-face\s*\{[^}]*url\('\/fonts\/([\w-]+\.woff2)'\)/g)].map(
    (match) => match[1],
  );

  it('declares Inter regular and semibold from this origin with font-display swap', () => {
    expect(FONT_URLS).toEqual(['Inter-Regular.woff2', 'Inter-SemiBold.woff2']);
    const faces = [...CSS.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((match) => match[1]);
    expect(faces.map((face) => /font-weight: (\d+)/.exec(face)?.[1])).toEqual(['400', '600']);
    for (const face of faces) {
      expect(face).toContain("font-family: 'Inter';");
      expect(face).toContain('font-display: swap;');
    }
    expect(block('body')).toContain("font-family: 'Inter', system-ui, sans-serif;");
  });

  it.each(['Inter-Regular.woff2', 'Inter-SemiBold.woff2'])(
    'serves %s as a byte-identical copy of the pinned inter-ui web font',
    async (name) => {
      const served = await readFile(join(ROOT, 'public/fonts', name));
      const release = await readFile(join(ROOT, 'node_modules/inter-ui/web', name));
      expect(served.subarray(0, 4).toString('latin1')).toBe('wOF2');
      expect(served.equals(release)).toBe(true);
    },
  );

  it('ships the SIL Open Font License 1.1 from the same release', async () => {
    const licence = await readFile(join(ROOT, 'public/fonts/OFL.txt'), 'utf8');
    const release = await readFile(join(ROOT, 'node_modules/inter-ui/LICENSE.txt'), 'utf8');
    expect(licence).toBe(release);
    expect(licence).toContain('SIL Open Font License, Version 1.1');
    expect(licence).toContain('The Inter Project Authors');
  });

  it('pins inter-ui at an exact version as a development dependency only', async () => {
    const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
    expect(pkg.devDependencies['inter-ui']).toBe('4.1.1');
    expect(Object.keys(pkg.dependencies)).toEqual(['react', 'react-dom']);
  });
});

describe('index.html', () => {
  it('links the stylesheet as a file, never an inline style element', async () => {
    const html = await readFile(join(ROOT, 'index.html'), 'utf8');
    expect(html).toContain('<link rel="stylesheet" href="/src/app/styles.css" />');
    expect(html).not.toMatch(/<style[\s>]/);
  });
});
