// U-WEB-20 (themes, component styles and fonts, AC-19, AC-20): the stylesheet's light and dark
// palettes meet WCAG 2.1 AA contrast, data-theme forces either, prefers-reduced-motion turns
// transitions and animations off, the components are styled with palette tokens only, and Inter
// is served from public/fonts as byte-identical copies of the pinned inter-ui release with its SIL
// Open Font License. The stylesheet is read as text: jsdom evaluates no media queries.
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
  ['text', 'info-bg'],
  ['text', 'grade-aaa'],
  ['text', 'grade-aa'],
  ['text', 'grade-a'],
  ['text', 'grade-bbb'],
  ['text', 'grade-low'],
  ['bg', 'text'],
];

/**
 * BACKGROUNDS lists every rule (by its first selector) that paints a background token, with the
 * text token read on it, or null for a graphic with no text. Text inherits --text unless the rule
 * sets its own colour.
 */
const BACKGROUNDS = {
  body: ['text', 'bg'],
  button: ['text', 'bg'],
  "button[aria-pressed='true']": ['accent-text', 'accent'],
  '.columns-popup': ['text', 'surface'],
  '.drawer-backdrop': [null, 'backdrop'],
  '.filter-drawer': ['text', 'bg'],
  '.histogram-bar-in': [null, 'accent'],
  '.rail-column': ['text', 'surface'],
  '.bond-row:hover': ['text', 'surface'],
  '.bond-detail': ['text', 'surface'],
  '.tag-default': ['danger', 'danger-bg'],
  '.notice-warn': ['warn-text', 'warn-bg'],
  '.info-warn .info-button': ['warn-text', 'warn-bg'],
  '.info-popover': ['text', 'bg'],
  '.notice-info': ['text', 'info-bg'],
  '.glossary-backdrop': [null, 'backdrop'],
  '.glossary': ['text', 'bg'],
  '.rating-pill-aaa': ['text', 'grade-aaa'],
  '.rating-pill-aa': ['text', 'grade-aa'],
  '.rating-pill-a': ['text', 'grade-a'],
  '.rating-pill-bbb': ['text', 'grade-bbb'],
  '.rating-pill-low': ['text', 'grade-low'],
  '.rating-pill-none': ['text', 'surface'],
  '.how-to-buy-note': ['warn-text', 'warn-bg'],
  '.bond-key small.key-figure-stale': ['warn-text', 'warn-bg'],
  '.full-details': ['accent-text', 'accent'],
  '.row-cash-flow': ['text', 'bg'],
  '.bond-bar': ['text', 'bg'],
  '.bond-card-panel': ['text', 'surface'],
  '.bond-main .plain-words': ['text', 'info-bg'],
  '.liquidity-bar': [null, 'accent'],
  '.chart-bar': [null, 'border'],
  '.chart-bar-above': [null, 'accent'],
  '.chart-tooltip': ['bg', 'text'],
  '.bond-lead': ['text', 'surface'],
  '.bond-lead .bond-lead-stale': ['warn-text', 'warn-bg'],
};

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
    /** TYPE_TOKENS are the type scale's font stack, sizes and line heights (decision 0009). */
    const isTypeToken = (name) => /^(font-sans|text-(xs|sm|md|lg|xl)|leading-[a-z]+)$/.test(name);
    const names = [...block(':root').matchAll(/--([\w-]+):/g)].map((match) => match[1]);
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      if (!NON_PAIR_TOKENS.includes(name) && !isTypeToken(name)) {
        expect(PALETTE[name], `--${name}`).toBeDefined();
      }
    }
  });

  it('draws focus rings, pressed toggles and layout parts with the palette and the AC-19 rules', () => {
    expect(block(':focus-visible')).toMatch(/outline: 2px solid var\(--focus\);/);
    expect(rulesFor("button[aria-disabled='true']")).toBe(rulesFor('button:disabled'));
    expect(rulesFor('button:disabled')).toMatch(
      /cursor: not-allowed;[\s\S]*color: var\(--text-muted\);/,
    );
    const pressed = block("button[aria-pressed='true']");
    expect(pressed).toContain('background: var(--accent);');
    expect(pressed).toContain('color: var(--accent-text);');
    expect(block('.results-column')).toContain('overflow-x: auto;');
    expect(block('.scroll-sentinel')).toContain('height: 1px;');
    expect(block('.drawer-backdrop')).toContain('position: fixed;');
    expect(block('.filter-drawer')).toMatch(/max-height: 85vh;\s*max-height: 85dvh;/);
    expect(block('body')).toContain('overflow-wrap: break-word;');
  });

  it('paints every background token under a checked text pair or as a listed graphic', () => {
    const checked = TEXT_PAIRS.map(([fg, bg]) => `${fg} on ${bg}`);
    const painted = [];
    for (const { selectors, body } of RULES) {
      const bg = /background: var\(--([\w-]+)\)/.exec(body)?.[1];
      if (bg === undefined) {
        continue;
      }
      const name = selectors[0] ?? '';
      painted.push(name);
      const listed = BACKGROUNDS[name];
      expect(listed, `${name} paints --${bg} but is not in BACKGROUNDS`).toBeDefined();
      const [fg, want] = listed ?? [];
      expect(bg, name).toBe(want);
      const declared = /(?:^|[\s;])color: var\(--([\w-]+)\)/.exec(body)?.[1];
      if (fg === null) {
        expect(declared, `${name} is a graphic and sets no text colour`).toBeUndefined();
      } else {
        expect(declared ?? fg, name).toBe(fg);
        expect(checked, name).toContain(`${fg} on ${bg}`);
      }
    }
    expect(painted.sort()).toEqual(Object.keys(BACKGROUNDS).sort());
  });

  it('sets text colours only from checked foregrounds that read on both page backgrounds', () => {
    const foregrounds = new Set(TEXT_PAIRS.map(([fg]) => fg));
    // --border paints the trading chart's bars only, which hold no text (see BACKGROUNDS)
    const backgrounds = new Set([...TEXT_PAIRS.map(([, bg]) => bg), 'backdrop', 'border']);
    const checked = TEXT_PAIRS.map(([fg, bg]) => `${fg} on ${bg}`);
    for (const { selectors, body } of RULES) {
      const name = selectors.join(', ');
      for (const [, token] of body.matchAll(/(?:^|[\s;])color: var\(--([\w-]+)\)/g)) {
        expect(foregrounds.has(token), `${name}: --${token} is no text colour`).toBe(true);
        if (!/background: var\(/.test(body)) {
          expect(checked, name).toContain(`${token} on bg`);
          expect(checked, name).toContain(`${token} on surface`);
        }
      }
      for (const [, token] of body.matchAll(/background: var\(--([\w-]+)\)/g)) {
        expect(backgrounds.has(token), `${name}: --${token} is no background`).toBe(true);
      }
    }
  });

  it('uses colours only through the palette tokens', () => {
    const outsideRoot = CSS.replace(block(':root'), '');
    expect(outsideRoot).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(|light-dark\(/i);
  });
});

describe('component styles (W16b)', () => {
  it('draws histogram bars at --bar-height, hollow outside the range and filled inside it', () => {
    expect(rulesFor('.histogram')).toMatch(/display: flex;[\s\S]*align-items: flex-end;/);
    expect(rulesFor('.histogram')).toMatch(/height: 3rem;/);
    expect(rulesFor('.histogram-bar')).toContain('height: var(--bar-height, 0%);');
    expect(rulesFor('.histogram-bar')).toContain('background: transparent;');
    expect(rulesFor('.histogram-bar')).toContain('box-shadow: inset 0 0 0 1px var(--border);');
    expect(rulesFor('.histogram-bar-in')).toContain('background: var(--accent);');
    expect(rulesFor('.histogram-bar-in')).toContain('box-shadow: none;');
    expect(rulesFor('.histogram-label')).toContain('position: absolute;');
    expect(rulesFor('.histogram-label')).toContain('clip-path: inset(50%);');
  });

  it("keeps a range's boxes, and the price filter's text boxes, at a fixed width beside the slider", () => {
    expect(rulesFor(".range-end input[type='range']")).toContain('flex: 1 1 auto;');
    expect(rulesFor(".range-end input[type='number']")).toContain('width: 4.5rem;');
    expect(rulesFor(".range-end input[type='text']")).toContain('width: 6.25rem;');
  });

  it('shows pressed chips in the accent with their count, and dims zero-count chips with a checked pair', () => {
    expect(rulesFor('.chips')).toContain('flex-wrap: wrap;');
    expect(rulesFor(".chip[aria-pressed='true'] .chip-count")).toContain('color: inherit;');
    expect(rulesFor('.chip-count')).toContain('color: var(--text-muted);');
    expect(rulesFor('.chip-zero')).toContain('color: var(--text-muted);');
    expect(rulesFor('.chip-zero')).toContain('border-style: dashed;');
    expect(rulesFor('.chip-zero')).not.toMatch(/opacity/);
  });

  it.each(['.chip-group > legend', '.range-filter > legend'])(
    'floats %s so the info button sits beside it, and clears the content after it',
    (legend) => {
      expect(rulesFor(legend)).toMatch(/float: left;\s*margin-right: 0\.375rem;/);
      expect(rulesFor(`${legend} ~ :not(.info)`)).toContain('clear: both;');
    },
  );

  it.each(['.match-summary', '.presets', '.active-tags ul', '.toolbar'])(
    'lays %s out as a wrapping, centred row with a gap',
    (selector) => {
      const rule = rulesFor(selector);
      expect(rule).toContain('display: flex;');
      expect(rule).toContain('flex-wrap: wrap;');
      expect(rule).toContain('align-items: center;');
      expect(rule).toMatch(/gap: [\d.]+rem;/);
    },
  );

  it('styles active tags as chips, the search box and its suggestions, and the info buttons', () => {
    expect(rulesFor('.tag')).toMatch(/border: 1px solid var\(--border\);\s*border-radius: 999px;/);
    expect(rulesFor('.search-box input')).toContain('width: 100%;');
    expect(rulesFor('.results-find .search-box')).toContain('max-width: 26rem;');
    expect(rulesFor('.search-suggestions')).toContain('list-style: none;');
    expect(rulesFor('.search-suggestions')).toMatch(/gap: 0\.25rem;/);
    expect(rulesFor('.info-button')).toContain('border-radius: 999px;');
  });

  it('keeps the info mark in its line, with a 28 px target (44 px on touch) and a bottom sheet', () => {
    expect(rulesFor('.info-button')).toMatch(
      /width: 1\.75rem;\s*height: 1\.75rem;\s*margin: -0\.375rem 0;/,
    );
    expect(CSS).toMatch(
      /@media \(pointer: coarse\) \{\s*\.info-button \{\s*width: 2\.75rem;\s*height: 2\.75rem;/,
    );
    expect(rulesFor('.info-popover')).toContain('position: fixed;');
    expect(CSS).toMatch(
      /@media \(max-width: 40rem\) \{\s*\.info-popover \{\s*top: auto;[\s\S]*?bottom: 0;/,
    );
    expect(rulesFor('.info-title')).toContain('display: block;');
  });

  it.each(['td.col-maturity', 'td.col-price', 'td.col-volume', 'td.col-income', 'td.col-ratedOn'])(
    'never wraps the numeric cells %s',
    (selector) => {
      expect(rulesFor(selector)).toContain('white-space: nowrap;');
    },
  );

  it('lets headers and the rating and coupon text wrap, stacking the volume header', () => {
    for (const { selectors, body } of RULES) {
      if (body.includes('white-space: nowrap;')) {
        for (const selector of selectors) {
          expect(selector, 'nowrap on a header or a text column').not.toMatch(
            /^(?!\.detail-ratings).*\bth\b|col-rating|col-coupon/,
          );
        }
      }
    }
    expect(rulesFor('th.col-volume select')).toContain('display: block;');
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
    expect(rulesFor('.bond-card')).toContain('border-bottom: 1px solid var(--line);');
    expect(rulesFor('.bond-detail')).toContain('background: var(--surface);');
    expect(rulesFor('.detail-default')).toContain('color: var(--danger);');
    expect(rulesFor('.tag-default')).toMatch(
      /background: var\(--danger-bg\);[\s\S]*color: var\(--danger\);/,
    );
    expect(rulesFor('.notice-warn')).toMatch(
      /background: var\(--warn-bg\);[\s\S]*color: var\(--warn-text\);/,
    );
    expect(rulesFor('.list-error')).toContain('color: var(--danger);');
    expect(rulesFor('.list-busy')).toContain('color: var(--text-muted);');
  });
});

describe('the filter rail is a dense panel (decision 0011)', () => {
  it('keeps 14 px for section headings only, and 12 px for options, inputs, legends and notes', () => {
    expect(rulesFor('.rail-heading h2')).toContain('font-size: var(--text-sm);');
    expect(rulesFor('.chip')).toContain('font-size: var(--text-xs);');
    expect(rulesFor('.chip')).toContain('min-height: 1.75rem;');
    expect(rulesFor('.chip-note')).toContain('font-size: var(--text-xs);');
    expect(rulesFor('.flag-field')).toContain('font-size: var(--text-xs);');
    expect(rulesFor('.issuer-filter > legend')).toContain('font-size: var(--text-xs);');
    expect(rulesFor(".filter-rail input:not([type='range']):not([type='checkbox'])")).toContain(
      'font-size: var(--text-xs);',
    );
  });

  it('lists issuers as left-aligned rows and keeps touch screens at 14 and 16 px', () => {
    expect(rulesFor('.issuer-list')).toContain('flex-direction: column;');
    expect(rulesFor('.issuer-list .chip')).toMatch(
      /justify-content: space-between;[\s\S]*text-align: left;/,
    );
    expect(CSS).toMatch(
      /@media \(pointer: coarse\) \{\s*\.filter-rail \.chip \{\s*font-size: var\(--text-sm\);[\s\S]*?font-size: max\(var\(--text-md\), 1em\);/,
    );
  });
});

describe('notices and the results header (decision 0010)', () => {
  it('sets each notice on one compact line with a close button of at least 24 px that paints nothing', () => {
    const notice = rulesFor('.notice');
    expect(notice).toContain('display: flex;');
    expect(notice).toContain('font-size: var(--text-sm);');
    const close = rulesFor('.notice-close');
    expect(close).toContain('width: 1.75rem;');
    expect(close).toContain('height: 1.75rem;');
    expect(close).toContain('background: transparent;');
    expect(close).toContain('color: inherit;');
  });

  it('lays the results header out as two wrapping rows, the summary and toolbar spread apart', () => {
    for (const row of ['.results-find', '.results-bar']) {
      expect(rulesFor(row)).toContain('flex-wrap: wrap;');
    }
    expect(rulesFor('.results-bar')).toContain('justify-content: space-between;');
    expect(rulesFor('.toolbar')).toContain('font-size: var(--text-sm);');
  });
});

describe('liquidity chart (decision 0007)', () => {
  it('draws the band lines in --text on a --bg halo, at 3:1 or more for a graphic in both themes', () => {
    const body = block('.liquidity-band');
    expect(body).toMatch(/border-top: 2px dashed var\(--text\)/);
    expect(body).toMatch(/box-shadow: 0 0 0 2px var\(--bg\)/);
    for (const theme of ['light', 'dark']) {
      expect(contrast(PALETTE.text[theme], PALETTE.bg[theme])).toBeGreaterThanOrEqual(3);
    }
  });

  it('lets the bars shrink below a pixel with no gap, so a year of days fits a phone', () => {
    expect(block('.liquidity-bars')).not.toMatch(/gap:/);
    expect(block('.liquidity-bar')).toMatch(/min-width: 0;/);
    // The separator is no part of the bar's own rule: on a phone it would cover a bar thinner than it
    expect(block('.liquidity-bar')).not.toMatch(/box-shadow/);
    // Nothing clips a band line at 100%, which is drawn just above the plot
    expect(block('.liquidity-plot')).not.toMatch(/overflow/);
  });

  it('keeps the --bg halo at 3:1 or more against the bars in both themes', () => {
    for (const theme of ['light', 'dark']) {
      expect(contrast(PALETTE.bg[theme], PALETTE.accent[theme])).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('trading chart panes (decision 0045)', () => {
  it('lets nothing drawn over the day columns take the pointer (critique C21)', () => {
    for (const over of ['line', 'tick', 'tick-label', 'typical', 'top', 'cursor', 'tooltip']) {
      expect(rulesFor(`.chart-${over}`), over).toContain('pointer-events: none;');
    }
    expect(rulesFor('.chart-day')).not.toContain('pointer-events');
  });

  it('keeps the page scrolling and text unselected while a drag over the day columns selects days', () => {
    for (const column of ['.chart-day', '.chart-strip']) {
      expect(rulesFor(column)).toContain('touch-action: pan-y;');
      expect(rulesFor(column)).toContain('-webkit-user-select: none;');
    }
  });

  it('draws lines and bars at 3:1 or more on the page and on a panel, in both themes', () => {
    expect(rulesFor('.chart-line path')).toContain('stroke: var(--accent);');
    expect(rulesFor('.chart-plot-yield path')).toContain('stroke: var(--chart-yield);');
    for (const theme of ['light', 'dark']) {
      for (const graphic of ['accent', 'chart-yield', 'border']) {
        for (const behind of ['bg', 'surface']) {
          const ratio = contrast(PALETTE[graphic][theme], PALETTE[behind][theme]);
          expect(ratio, `${graphic} on ${behind}, ${theme}`).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it("keeps the yield line's colour to that line, so no warning or text shares it", () => {
    expect(PALETTE['chart-yield']).toEqual({ light: '#e96634', dark: '#d95926' });
    const users = RULES.filter(({ body }) => body.includes('var(--chart-yield)'));
    expect(users.map(({ selectors }) => selectors)).toEqual([['.chart-plot-yield path']]);
  });

  it('marks each traded day under its bar with a decoration that takes no pointer and has no text', () => {
    const mark = rulesFor('.chart-bar::after');
    expect(mark).toContain("content: '';");
    expect(mark).toContain('top: 100%;');
    expect(mark).toContain('border-left: 1px solid var(--text-muted);');
    expect(mark).toContain('pointer-events: none;');
  });

  it('dashes the typical line on a --bg halo that is 3:1 or more on both bar colours', () => {
    const line = rulesFor('.chart-typical');
    expect(line).toContain('border-top: 1px dashed var(--text);');
    expect(line).toContain('box-shadow: 0 0 0 1px var(--bg);');
    for (const theme of ['light', 'dark']) {
      for (const bar of ['accent', 'border']) {
        expect(contrast(PALETTE.bg[theme], PALETTE[bar][theme]), bar).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('keeps a tick label readable where the line runs behind it, on a --bg halo on every side', () => {
    const label = rulesFor('.chart-tick-label');
    expect(label).toContain('z-index: 1;');
    for (const corner of ['1px 1px', '-1px 1px', '1px -1px', '-1px -1px']) {
      expect(label).toContain(` ${corner} 1px var(--bg)`);
    }
  });

  it('keeps strokes from stretching and every traded day visible', () => {
    expect(rulesFor('.chart-line path')).toContain('vector-effect: non-scaling-stroke;');
    expect(rulesFor('.chart-line path')).toContain('stroke-linecap: round;');
    expect(rulesFor('.chart-bar')).toContain('min-height: 2px;');
  });

  it('draws a lone day and the end marker as dots larger than the line, the marker on a halo', () => {
    expect(rulesFor('.chart-line path')).toContain('stroke-width: 2px;');
    expect(rulesFor('.chart-line .chart-dot')).toContain('stroke-width: 5px;');
    expect(rulesFor('.chart-line .chart-end')).toContain('stroke-width: 8px;');
    expect(rulesFor('.chart-line .chart-end-halo')).toContain('stroke-width: 12px;');
  });

  it('centres columns, dates and middle labels on their day, and ends an END label at it', () => {
    for (const centred of ['.chart-day', '.chart-date', '.chart-align-middle']) {
      expect(rulesFor(centred), centred).toContain('transform: translateX(-50%);');
    }
    expect(rulesFor('.chart-align-end')).toContain('transform: translateX(-100%);');
  });

  it('gives every pane the full width of the shared box, so a day has one x position', () => {
    expect(rulesFor('.chart-line')).toMatch(/(?:^|\s)width: 100%;/);
    // Any other property could move or narrow one pane; rules inside media queries count too
    const allowed = ['position', 'height', 'margin', 'margin-top', 'border-bottom'];
    const panes = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, head]) =>
      /\.chart-(?:pane|plot(?:-\w+)?)\s*(?:,|$)/.test(head.trim()),
    );
    expect(panes.length).toBeGreaterThanOrEqual(4);
    for (const [, head, body] of panes) {
      for (const [, property, value] of body.matchAll(/([\w-]+):\s*([^;]+);/g)) {
        expect(allowed, `${head.trim()} sets ${property}`).toContain(property);
        if (property === 'margin') {
          expect(value, `${head.trim()} has no side margin`).toMatch(/^0(?: 0 \S+)?$/);
        }
      }
    }
  });

  it('outlines bars outside the range without changing their fill', () => {
    expect(rulesFor('.chart-bar-outside').trim()).toBe('outline: 1px dashed var(--text);');
  });

  it('puts each rank on its own line of the three above the cap', () => {
    expect(rulesFor('.chart-panes')).toContain('line-height: 1rem;');
    expect(rulesFor('.chart-plot-volume')).toContain('margin-top: 3rem;');
    expect(rulesFor('.chart-top-1')).toContain('bottom: calc(100% + 2rem);');
    expect(rulesFor('.chart-top-2')).toContain('bottom: calc(100% + 1rem);');
    expect(rulesFor('.chart-top-3')).toContain('bottom: 100%;');
  });

  it('pads the box by 0.5rem at most, and swaps the date labels where two rows no longer fit', () => {
    expect(rulesFor('.chart-panes')).toContain('padding-inline: 0.5rem;');
    expect(rulesFor('.chart-panes')).toContain('font-size: var(--text-xs);');
    expect(rulesFor('.chart-date-bottom')).toContain('top: 1rem;');
    expect(rulesFor('.chart-dates-phone')).toContain('display: none;');
    expect(CSS).toMatch(
      /@media \(max-width: 790px\) \{\s*\.chart-dates-wide \{\s*display: none;\s*\}\s*\.chart-dates-phone \{\s*display: block;/,
    );
  });
});

describe('trading chart figures and table (decision 0045)', () => {
  it('lays the tiles out two in a row, all in one from 901 px, each in a rounded --line box', () => {
    const tiles = rulesFor('.chart-tiles');
    expect(tiles).toContain('grid-template-columns: repeat(2, minmax(0, 1fr));');
    expect(CSS).toMatch(
      /@media \(min-width: 901px\) \{\s*\.chart-tiles \{\s*grid-template-columns: repeat\(auto-fit, minmax\(11rem, 1fr\)\);/,
    );
    expect(rulesFor('.chart-tile')).toContain('border: 1px solid var(--line);');
    expect(rulesFor('.chart-tile dd')).toContain('font-size: var(--text-lg);');
    for (const quiet of ['.chart-tile dt', '.chart-tile small', '.chart-basis']) {
      expect(rulesFor(quiet), quiet).toContain('color: var(--text-muted);');
    }
  });

  it('scrolls the table in its own box, with the summary staying in view', () => {
    expect(rulesFor('.chart-table')).toContain('overflow-x: auto;');
    expect(rulesFor('.chart-table-date')).toContain('white-space: nowrap;');
    expect(rulesFor('.chart-table > summary')).toContain('position: sticky;');
    expect(rulesFor('.chart-table > summary')).toContain('left: 0;');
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

  it('declares Inter regular, medium and semibold from this origin with font-display swap', () => {
    expect(FONT_URLS).toEqual([
      'Inter-Regular.woff2',
      'Inter-Medium.woff2',
      'Inter-SemiBold.woff2',
    ]);
    const faces = [...CSS.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((match) => match[1]);
    const inter = faces.filter((face) => face.includes("font-family: 'Inter';"));
    expect(inter.map((face) => /font-weight: (\d+)/.exec(face)?.[1])).toEqual([
      '400',
      '500',
      '600',
    ]);
    for (const face of inter) {
      expect(face).toContain('font-display: swap;');
    }
    // The only other face is the metric-matched local fallback, which downloads nothing
    const others = faces.filter((face) => !inter.includes(face));
    expect(others).toHaveLength(1);
    expect(others[0]).toContain("font-family: 'Inter Fallback';");
    expect(others[0]).toMatch(/src: local\('Arial'\)/);
    expect(others[0]).not.toMatch(/url\(/);
    expect(block(':root')).toMatch(/--font-sans:\s*'Inter', 'Inter Fallback', system-ui,/);
    expect(block('body')).toContain('font-family: var(--font-sans);');
  });

  it('sets every font size from the steps of the scale, and never a text field below 16 px on touch screens', () => {
    const sizes = [...CSS.matchAll(/font-size: ([^;]+);/g)].map((match) => match[1]);
    expect(sizes.length).toBeGreaterThan(20);
    for (const size of sizes) {
      expect(size).toMatch(/^(var\(--text-(xs|sm|md|lg|xl)\)|max\(var\(--text-md\), 1em\))$/);
    }
    expect(rulesFor('input')).toContain('font-size: var(--text-sm);');
    // On touch screens text fields are 16 px or more, so iOS Safari does not zoom on focus
    expect(CSS).toMatch(
      /@media \(pointer: coarse\) \{\s*input,\s*select,\s*textarea \{\s*font-size: max\(var\(--text-md\), 1em\);/,
    );
    expect(block('body')).toContain('font-size: var(--text-md);');
    expect(block('body')).toContain('line-height: var(--leading-normal);');
  });

  it('gives headings a semibold weight, tight leading and size-matched tracking', () => {
    const headings = rulesFor('h1');
    expect(headings).toContain('font-weight: 600;');
    expect(headings).toContain('line-height: var(--leading-tight);');
    expect(block('h1')).toContain('letter-spacing: -0.019em;');
    const weights = [...CSS.matchAll(/font-weight: (\d+);/g)].map((match) => match[1]);
    expect(new Set(weights)).toEqual(new Set(['400', '500', '600']));
  });

  it.each(['Inter-Regular.woff2', 'Inter-Medium.woff2', 'Inter-SemiBold.woff2'])(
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
