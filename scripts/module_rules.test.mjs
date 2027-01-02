// U-WEB-16: the module and global-owner rules of LLD section 2.1 report planted bad files with
// their fix-it messages, and leave the owner files and tests alone.
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ESLint } from 'eslint';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createConfig } from '../eslint.config.js';

const MODULES = ['domain', 'api', 'state', 'components', 'app'];

/** IMPORT_CASES plants one file per forbidden dependency edge and names the message it must get. */
const IMPORT_CASES = [
  ['domain', 'api', 'domain imports nothing outside domain. Move the shared type into domain'],
  ['domain', 'state', 'domain imports nothing outside domain. Pass the value in'],
  ['domain', 'components', 'domain imports nothing outside domain. Keep rendering in components'],
  ['domain', 'app', 'domain imports nothing outside domain. Do the wiring in app instead.'],
  ['api', 'state', 'api may import only domain and api/generated. Let state call api instead.'],
  ['api', 'components', 'api may import only domain and api/generated. Let components receive'],
  ['api', 'app', 'api may import only domain and api/generated. Do the wiring in app instead.'],
  ['state', 'components', 'state never imports React components. Expose state through a hook'],
  ['state', 'app', 'state may import only domain and api. Do the wiring in app instead.'],
  ['components', 'api', 'components never import api. Receive data as props and let app call'],
  ['components', 'state', 'components never import state. Receive values and callbacks'],
  ['components', 'app', 'components never import app. Receive values and callbacks'],
].map(([from, to, message]) => ({
  name: `${from} importing ${to}`,
  file: `src/${from}/imports-${to}.ts`,
  code: `import { target } from '../${to}/target';\nexport const value = target;\n`,
  message,
}));

const FETCH = 'Only src/api/client.ts calls fetch. Call the ScreenerClient interface instead';
const STORAGE = 'Only src/state/preferences.ts touches browser storage. Use loadPreferences()';
const LOCATION = 'Only src/state/url.ts reads location or changes history. Use readFilters()';
const RANDOM = 'Only src/state/random.ts calls Math.random. Take the random source as a parameter';
const DOMAIN_GLOBALS =
  'domain is pure TypeScript and never uses browser globals. Pass the value in';
const CLOCK = 'domain never reads the clock. Take the current time as a parameter';

/** GLOBAL_CASES plants one file per forbidden use of a global API. */
const GLOBAL_CASES = [
  {
    name: 'fetch outside api/client.ts',
    file: 'src/state/load.ts',
    code: "export const r = fetch('/x');\n",
    message: FETCH,
  },
  {
    name: 'fetch in domain',
    file: 'src/domain/load.ts',
    code: "export const r = fetch('/x');\n",
    message: FETCH,
  },
  {
    name: 'window.fetch in components',
    file: 'src/components/Load.ts',
    code: "export const r = window.fetch('/x');\n",
    message: FETCH,
  },
  {
    name: 'globalThis.fetch in another api file',
    file: 'src/api/retry.ts',
    code: "export const r = globalThis.fetch('/x');\n",
    message: FETCH,
  },
  {
    name: 'localStorage in components',
    file: 'src/components/Columns.ts',
    code: "export const v = localStorage.getItem('k');\n",
    message: STORAGE,
  },
  {
    name: 'window.localStorage in app',
    file: 'src/app/prefs.ts',
    code: "export const v = window.localStorage.getItem('k');\n",
    message: STORAGE,
  },
  {
    name: 'sessionStorage in api',
    file: 'src/api/cache.ts',
    code: "export const v = sessionStorage.getItem('k');\n",
    message: STORAGE,
  },
  {
    name: 'location outside state/url.ts',
    file: 'src/app/route.ts',
    code: 'export const v = location.search;\n',
    message: LOCATION,
  },
  {
    name: 'history.pushState outside state/url.ts',
    file: 'src/state/nav.ts',
    code: "history.pushState(null, '', '/');\n",
    message: LOCATION,
  },
  {
    name: 'window.location in components',
    file: 'src/components/Link.ts',
    code: 'export const v = window.location.href;\n',
    message: LOCATION,
  },
  {
    name: 'Math.random outside state/random.ts',
    file: 'src/state/jitter.ts',
    code: 'export const v = Math.random();\n',
    message: RANDOM,
  },
  {
    name: 'Math.random in domain',
    file: 'src/domain/pick.ts',
    code: 'export const v = Math.random();\n',
    message: RANDOM,
  },
  {
    name: 'window in domain',
    file: 'src/domain/size.ts',
    code: 'export const v = window.innerWidth;\n',
    message: DOMAIN_GLOBALS,
  },
  {
    name: 'document in domain',
    file: 'src/domain/title.ts',
    code: 'export const v = document.title;\n',
    message: DOMAIN_GLOBALS,
  },
  {
    name: 'navigator in domain',
    file: 'src/domain/lang.ts',
    code: 'export const v = navigator.language;\n',
    message: DOMAIN_GLOBALS,
  },
  {
    name: 'the DOM URL in domain',
    file: 'src/domain/link.ts',
    code: "export const v = new URL('https://x');\n",
    message: DOMAIN_GLOBALS,
  },
  {
    name: 'Date.now in domain',
    file: 'src/domain/now.ts',
    code: 'export const v = Date.now();\n',
    message: CLOCK,
  },
  {
    name: 'new Date() in domain',
    file: 'src/domain/today.ts',
    code: 'export const v = new Date();\n',
    message: CLOCK,
  },
  {
    name: 'document.location outside state/url.ts',
    file: 'src/app/here.ts',
    code: 'export const v = document.location.href;\n',
    message: LOCATION,
  },
  {
    name: 'document.cookie outside state/preferences.ts',
    file: 'src/components/Cookie.ts',
    code: 'export const v = document.cookie;\n',
    message: STORAGE,
  },
  {
    name: 'Math.random in a unit test',
    file: 'src/state/jitter.test.ts',
    code: 'export const v = Math.random();\n',
    message: RANDOM,
  },
  {
    name: 'Date() called without new in domain',
    file: 'src/domain/stamp.ts',
    code: 'export const v = Date();\n',
    message: CLOCK,
  },
  {
    name: 'globalThis.Date.now() in domain',
    file: 'src/domain/nowThis.ts',
    code: 'export const v = globalThis.Date.now();\n',
    message: CLOCK,
  },
  {
    name: "globalThis['Date']['now']() in domain",
    file: 'src/domain/nowComputed.ts',
    code: "export const v = globalThis['Date']['now']();\n",
    message: CLOCK,
  },
  {
    name: 'new globalThis.Date() in domain',
    file: 'src/domain/todayThis.ts',
    code: 'export const v = new globalThis.Date();\n',
    message: CLOCK,
  },
  {
    name: 'globalThis.Date() in domain',
    file: 'src/domain/stampThis.ts',
    code: 'export const v = globalThis.Date();\n',
    message: CLOCK,
  },
  {
    name: 'window.document.cookie outside state/preferences.ts',
    file: 'src/components/CookieWindow.ts',
    code: 'export const v = window.document.cookie;\n',
    message: STORAGE,
  },
  {
    name: 'globalThis.document.location outside state/url.ts',
    file: 'src/app/hereThis.ts',
    code: 'export const v = globalThis.document.location.href;\n',
    message: LOCATION,
  },
  {
    name: 'window.Math.random() outside state/random.ts',
    file: 'src/state/jitterWindow.ts',
    code: 'export const v = window.Math.random();\n',
    message: RANDOM,
  },
  {
    name: 'self.Math.random() in a unit test',
    file: 'src/state/jitterSelf.test.ts',
    code: 'export const v = self.Math.random();\n',
    message: RANDOM,
  },
  {
    name: "window['Math']['random']() in a unit test",
    file: 'src/state/jitterComputed.test.ts',
    code: "export const v = window['Math']['random']();\n",
    message: RANDOM,
  },
  ...[
    ['reading value', 'yieldValue', 'export const v = (f) => f.value;\n'],
    ['reading value by index', 'yieldIndex', "export const v = (f) => f['value'];\n"],
    ['destructuring value', 'yieldPattern', 'export const v = ({ value }) => value;\n'],
    ['Math.round', 'yieldMath', 'export const v = (p) => Math.round(p);\n'],
    ['multiplying a percent', 'yieldTimes', 'export const v = (p) => p * 100;\n'],
    ['adding to a percent', 'yieldPlus', 'export const v = (p) => p + 1;\n'],
    ['dividing a percent', 'yieldDivide', 'export const v = (p) => p / 100;\n'],
    ['the remainder of a percent', 'yieldRemainder', 'export const v = (p) => p % 2;\n'],
    [
      'an assignment form',
      'yieldAssign',
      'export const v = (p) => { let x = p; x -= 1; return x; };\n',
    ],
    ['negating a percent', 'yieldNegate', 'export const v = (p) => -p;\n'],
    ['parseFloat', 'yieldFloat', "export const v = parseFloat('7.7');\n"],
    ['parseInt', 'yieldInt', "export const v = parseInt('7', 10);\n"],
    ['Number()', 'yieldNumber', "export const v = Number('7.7');\n"],
    [
      'globalThis.Math.floor',
      'yieldGlobalMath',
      'export const v = (p) => globalThis.Math.floor(p);\n',
    ],
    ['window.Math.round', 'yieldWindowMath', 'export const v = (p) => window.Math.round(p);\n'],
    [
      'self["Math"]["ceil"]',
      'yieldIndexMath',
      "export const v = (p) => self['Math']['ceil'](p);\n",
    ],
    ['globalThis.Number()', 'yieldGlobalNumber', "export const v = globalThis.Number('7.7');\n"],
    ['window.parseFloat()', 'yieldWindowFloat', "export const v = window.parseFloat('7.7');\n"],
  ].map(([name, file, code]) => ({
    name: `${name} in the yield module`,
    file: `src/domain/${file}.ts`,
    code,
    message: 'The yield module does no arithmetic and never reads `value`',
  })),
  ...[
    ...['+', '-', '*', '/', '%', '**'].flatMap((operator) => [
      [`the operator ${operator}`, `export const v = (p) => p ${operator} 2;\n`],
      [
        `the assignment ${operator}=`,
        `export const v = (p) => { let x = p; x ${operator}= 2; return x; };\n`,
      ],
    ]),
    ['a negation', 'export const v = (p) => -p;\n'],
    ['a unary plus', 'export const v = (p) => +p;\n'],
    ['an increment', 'export const v = (p) => { let x = p; x++; return x; };\n'],
    ['Math.round', 'export const v = (p) => Math.round(p);\n'],
    ['globalThis.Math.floor', 'export const v = (p) => globalThis.Math.floor(p);\n'],
    ['parseFloat', "export const v = parseFloat('7.7');\n"],
    ['parseInt', "export const v = parseInt('7', 10);\n"],
    ['Number()', "export const v = Number('7.7');\n"],
    ['window.Number()', "export const v = window.Number('7.7');\n"],
  ].map(([name, code], index) => ({
    name: `${name} in the trading chart text (U-WEB-74)`,
    file: `src/domain/tradingChart${index}.ts`,
    code,
    message: "The trading chart's text does no arithmetic",
  })),
  {
    name: 'the clock in the trading chart text (U-WEB-74)',
    file: 'src/domain/tradingChartClock.ts',
    code: 'export const v = Date.now();\n',
    message: 'domain never reads the clock.',
  },
  {
    name: 'React in domain',
    file: 'src/domain/view.ts',
    code: "import { useState } from 'react';\nexport const v = useState;\n",
    message: 'domain never imports React. Keep domain pure TypeScript',
  },
  {
    name: 'React DOM in api',
    file: 'src/api/render.ts',
    code: "import { createRoot } from 'react-dom/client';\nexport const v = createRoot;\n",
    message: 'api never imports React. Return plain data',
  },
];

/** ALLOWED_CASES are files the rules must accept: owners using what they own, and tests. */
const ALLOWED_CASES = [
  {
    name: 'api/client.ts calling fetch',
    file: 'src/api/client.ts',
    code: "export const r = fetch('/x');\n",
  },
  {
    name: 'state/url.ts using location, document.location and history',
    file: 'src/state/url.ts',
    code: "export const v = location.search + document.location.hash;\nhistory.replaceState(null, '', v);\n",
  },
  {
    name: 'state/random.ts calling Math.random',
    file: 'src/state/random.ts',
    code: 'export const v = Math.random();\n',
  },
  {
    name: 'api importing domain',
    file: 'src/api/query.ts',
    code: "import { target } from '../domain/target';\nexport const v = target;\n",
  },
  {
    name: 'components importing domain and React',
    file: 'src/components/Chip.ts',
    code: "import { useState } from 'react';\nimport { target } from '../domain/target';\nexport const v = [useState, target];\n",
  },
  {
    name: 'app importing every module',
    file: 'src/app/wiring.ts',
    code: MODULES.filter((m) => m !== 'app')
      .map((m) => `export { target as ${m} } from '../${m}/target';\n`)
      .join(''),
  },
  {
    name: 'a unit test stubbing fetch and storage',
    file: 'src/components/Chip.test.ts',
    code: 'export const v = [fetch, localStorage, location, history, document.cookie];\n',
  },
  {
    name: 'domain parsing a given date with Intl',
    file: 'src/domain/dates.ts',
    code: "export const v = new Intl.DateTimeFormat('en-IN').format(new Date('2026-11-28'));\n",
  },
  {
    name: 'state/preferences.ts using localStorage, document.cookie and window.document.cookie',
    file: 'src/state/preferences.ts',
    code: "export const v = [window.localStorage.getItem('k'), document.cookie, window.document.cookie];\n",
  },
  {
    name: 'a domain unit test reading the clock under fake timers',
    file: 'src/domain/stale.test.ts',
    code: 'export const v = [Date.now(), new Date(), Date(), globalThis.Date.now()];\n',
  },
  {
    name: 'a unit test stubbing window.document.cookie and globalThis.document.location',
    file: 'src/app/stub.test.ts',
    code: 'export const v = [window.document.cookie, globalThis.document.location];\n',
  },
  {
    name: 'domain building a date from given parts',
    file: 'src/domain/build.ts',
    code: 'export const v = [new Date(2026, 10, 28), new globalThis.Date(0), Date.UTC(2026, 10, 28)];\n',
  },
  {
    name: 'the yield module formatting the percent as sent, with Intl and toFixed',
    file: 'src/domain/yield.ts',
    code: "export const v = (p) => [new Intl.NumberFormat('en-IN').format(`${p}`), p.toFixed(2)];\n",
  },
  {
    name: 'the trading chart text reading value and joining numbers into text (U-WEB-74)',
    file: 'src/domain/tradingChart.ts',
    code: 'export const v = (p) => { const { value } = p; return `${value} ${p.value}`; };\n',
  },
  {
    name: 'a trading chart unit test doing arithmetic',
    file: 'src/domain/tradingChart.test.ts',
    code: 'export const v = (p) => Math.round(p.value * 100);\n',
  },
  {
    name: 'a yield unit test reading value and doing arithmetic',
    file: 'src/domain/yield.test.ts',
    code: 'export const v = (f) => Math.round(f.value * 100);\n',
  },
  {
    name: 'components using document',
    file: 'src/components/Focus.ts',
    code: 'export const v = document.activeElement;\n',
  },
];

let root;
let results;

/** messagesFor returns the messages ESLint reported for a planted file. */
function messagesFor(file) {
  const result = results.get(join(root, file));
  if (result === undefined) {
    throw new Error(`messagesFor: ${file} was not linted`);
  }
  return result.messages.map((message) => message.message);
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'module-rules-'));
  const files = [
    ...MODULES.map((m) => ({ file: `src/${m}/target.ts`, code: 'export const target = 1;\n' })),
    ...IMPORT_CASES,
    ...GLOBAL_CASES,
    ...ALLOWED_CASES,
  ];
  for (const { file, code } of files) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await writeFile(join(root, file), code);
  }
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: createConfig(root),
  });
  const linted = await eslint.lintFiles(['src/**/*.ts']);
  results = new Map(linted.map((result) => [result.filePath, result]));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('module rules (U-WEB-16)', () => {
  it.each(IMPORT_CASES)('reports $name with its fix-it message', ({ file, message }) => {
    expect(messagesFor(file)).toEqual([expect.stringContaining(message)]);
  });

  it.each(GLOBAL_CASES)('reports $name with its fix-it message', ({ file, message }) => {
    expect(messagesFor(file)).toContainEqual(expect.stringContaining(message));
  });

  it.each(ALLOWED_CASES)('accepts $name', ({ file }) => {
    expect(messagesFor(file)).toEqual([]);
  });

  it('gives every reported message an instruction saying what to do instead', () => {
    const reported = [...IMPORT_CASES, ...GLOBAL_CASES].flatMap(({ file }) => messagesFor(file));

    expect(reported.length).toBeGreaterThan(0);
    for (const message of reported) {
      expect(message).toMatch(/ instead\b/);
    }
  });
});
