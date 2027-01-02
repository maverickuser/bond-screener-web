// ESLint configuration: general rules plus the module and global-owner rules of LLD section 2.1.
// Every module-rule message says what to do instead, because it is the next author's instruction.
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import importPlugin from 'eslint-plugin-import';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** SOURCE_FILES matches authored TypeScript under src/. */
const SOURCE_FILES = ['src/**/*.{ts,tsx}'];

/**
 * TEST_FILES matches unit tests. They may set up and stub the globals that only owners touch in
 * production, so the global-owner rules are off for them, except Math.random: tests use the
 * injected random source too. Domain tests may read the clock (Date.now(), new Date()) under fake
 * timers (LLD 2.1).
 */
const TEST_FILES = ['src/**/*.test.{ts,tsx}'];

/** DOMAIN_FILES matches the pure domain module. */
const DOMAIN_FILES = ['src/domain/**/*.{ts,tsx}'];

/** FETCH_OWNER is the only file that calls fetch. */
const FETCH_OWNER = 'src/api/client.ts';
/** STORAGE_OWNER is the only file that touches browser storage. */
const STORAGE_OWNER = 'src/state/preferences.ts';
/** LOCATION_OWNER is the only file that reads location or changes history. */
const LOCATION_OWNER = 'src/state/url.ts';
/** RANDOM_OWNER is the only file that calls Math.random. */
const RANDOM_OWNER = 'src/state/random.ts';

const FETCH_MESSAGE = `Only ${FETCH_OWNER} calls fetch. Call the ScreenerClient interface instead (the app injects HttpScreenerClient).`;
const STORAGE_MESSAGE = `Only ${STORAGE_OWNER} touches browser storage. Use loadPreferences() and savePreferences() instead.`;
const LOCATION_MESSAGE = `Only ${LOCATION_OWNER} reads location or changes history. Use readFilters() and writeFilters() instead.`;
const RANDOM_MESSAGE = `Only ${RANDOM_OWNER} calls Math.random. Take the random source as a parameter, injected by app, instead.`;

/**
 * OWNED_GLOBALS lists each global API with its single owner file. A global is reachable bare
 * (`fetch`) or through `window`, `globalThis` or `self`, so both forms are restricted.
 */
const OWNED_GLOBALS = [
  { name: 'fetch', owner: FETCH_OWNER, message: FETCH_MESSAGE },
  { name: 'localStorage', owner: STORAGE_OWNER, message: STORAGE_MESSAGE },
  { name: 'sessionStorage', owner: STORAGE_OWNER, message: STORAGE_MESSAGE },
  { name: 'location', owner: LOCATION_OWNER, message: LOCATION_MESSAGE },
  { name: 'history', owner: LOCATION_OWNER, message: LOCATION_MESSAGE },
];

/** GLOBAL_OBJECTS are the names through which a browser global can be reached as a property. */
const GLOBAL_OBJECTS = ['window', 'globalThis', 'self'];

/** GLOBAL_OBJECT matches, as an esquery attribute value, any of GLOBAL_OBJECTS. */
const GLOBAL_OBJECT = `/^(${GLOBAL_OBJECTS.join('|')})$/`;

/** named returns an esquery test that the node at `path` is named `name` (`a.name` or `a['name']`). */
function named(path, name) {
  return `:matches([${path}.name='${name}'], [${path}.value='${name}'])`;
}

/** viaGlobalObject returns an esquery test that `path` is `<global object>.<name>`, as in window.Math. */
function viaGlobalObject(path, name) {
  return `[${path}.type='MemberExpression']${named(`${path}.property`, name)}[${path}.object.name=${GLOBAL_OBJECT}]`;
}

/**
 * OWNED_PROPERTIES lists each owned API reached as a property: owned globals through a global
 * object, `document.location`, `document.cookie` and `Math.random`.
 */
const OWNED_PROPERTIES = [
  ...OWNED_GLOBALS.flatMap(({ name, owner, message }) =>
    GLOBAL_OBJECTS.map((object) => ({ object, property: name, owner, message })),
  ),
  { object: 'document', property: 'location', owner: LOCATION_OWNER, message: LOCATION_MESSAGE },
  { object: 'document', property: 'cookie', owner: STORAGE_OWNER, message: STORAGE_MESSAGE },
  { object: 'Math', property: 'random', owner: RANDOM_OWNER, message: RANDOM_MESSAGE },
];

/**
 * NESTED_PROPERTIES are the owned properties of `document` and `Math` reached through a global
 * object (window.document.cookie, globalThis.Math.random()), which `no-restricted-properties`
 * cannot see, as `no-restricted-syntax` selectors.
 */
const NESTED_PROPERTIES = OWNED_PROPERTIES.filter(
  ({ object }) => !GLOBAL_OBJECTS.includes(object),
).map(({ object, property, owner, message }) => ({
  selector: `MemberExpression${named('property', property)}${viaGlobalObject('object', object)}`,
  owner,
  message,
}));

/** DOMAIN_GLOBALS_MESSAGE explains why domain code never uses a browser global. */
const DOMAIN_GLOBALS_MESSAGE =
  'domain is pure TypeScript and never uses browser globals. Pass the value in as an argument from state or app instead.';

/** DOMAIN_CLOCK_MESSAGE explains why domain code never reads the clock. */
const DOMAIN_CLOCK_MESSAGE =
  'domain never reads the clock. Take the current time as a parameter instead; every age the page shows comes from the API (decision 0012).';

/**
 * BROWSER_ONLY_GLOBALS are the browser globals that are not ECMAScript built-ins (document,
 * navigator, URL, setTimeout and the like), less the owned ones, which keep their owner message.
 */
const BROWSER_ONLY_GLOBALS = Object.keys(globals.browser).filter(
  (name) => !OWNED_GLOBALS.some((owned) => owned.name === name),
);

/**
 * DOMAIN_CLOCK_SELECTORS are the clock reads that `no-restricted-properties` cannot see: new Date()
 * with no arguments, Date() called without new with any arguments (it ignores them and returns the
 * current time), both also through a global object, and Date.now() through a global object
 * (globalThis.Date.now()). Bare Date.now() is a restricted property.
 */
const DOMAIN_CLOCK_SELECTORS = [
  "NewExpression[callee.name='Date'][arguments.length=0]",
  "CallExpression[callee.name='Date']",
  `NewExpression[arguments.length=0]${viaGlobalObject('callee', 'Date')}`,
  `CallExpression${viaGlobalObject('callee', 'Date')}`,
  `MemberExpression${named('property', 'now')}${viaGlobalObject('object', 'Date')}`,
].map((selector) => ({ selector, message: DOMAIN_CLOCK_MESSAGE }));

/** YIELD_FILES are the yield text modules (src/domain/yield.ts), where no yield is ever worked out (decision 0017, U-WEB-38). */
const YIELD_FILES = 'src/domain/yield*.ts';

/** YIELD_MESSAGE tells the next author where a yield's number comes from. */
const YIELD_MESSAGE =
  "The yield module does no arithmetic and never reads `value`: show the API's `percent` as sent through Intl formatting instead (decision 0017).";

/** TRADING_CHART_FILES are the trading chart's text modules, which show the API's `chart` as sent (decision 0045, U-WEB-74). */
const TRADING_CHART_FILES = 'src/domain/tradingChart*.ts';

/** TRADING_CHART_MESSAGE tells the next author where the chart's numbers come from. */
const TRADING_CHART_MESSAGE =
  "The trading chart's text does no arithmetic: show the API's `chart` values and positions as sent through Intl formatting instead (decision 0045).";

/** ARITHMETIC lists the binary operators banned in the yield and trading chart modules. */
const ARITHMETIC = ['+', '-', '*', '/', '%', '**'];

/**
 * ARITHMETIC_SELECTORS are the syntax a module without arithmetic may not use: binary arithmetic,
 * its assignment forms, unary plus and minus, and increment and decrement.
 */
const ARITHMETIC_SELECTORS = [
  `BinaryExpression:matches(${ARITHMETIC.map((operator) => `[operator='${operator}']`).join(', ')})`,
  `AssignmentExpression:matches(${ARITHMETIC.map((operator) => `[operator='${operator}=']`).join(', ')})`,
  "UnaryExpression:matches([operator='-'], [operator='+'])",
  'UpdateExpression',
  // The same globals reached through a global object: globalThis.Math.floor(x), window.Number(x)
  `MemberExpression${viaGlobalObject('object', 'Math')}`,
  ...['Number', 'parseFloat', 'parseInt'].map(
    (name) => `CallExpression${viaGlobalObject('callee', name)}`,
  ),
];

/** VALUE_SELECTORS are reads of a property named `value`, also by destructuring (yield module only). */
const VALUE_SELECTORS = [
  `MemberExpression${named('property', 'value')}`,
  "ObjectPattern > Property[key.name='value']",
];

/** ARITHMETIC_GLOBALS are the globals a module without arithmetic may not call. */
const ARITHMETIC_GLOBALS = ['Math', 'parseFloat', 'parseInt', 'Number'];

/** REACT_IMPORTS matches React and React DOM, including their subpaths. */
const REACT_IMPORTS = ['react', 'react/*', 'react-dom', 'react-dom/*'];

/**
 * restrictedGlobals returns the `no-restricted-globals` options for a file owning `ownedBy`
 * (a file path, or null for none), plus any `extra` entries.
 * @returns {import('eslint').Linter.RuleEntry}
 */
function restrictedGlobals(ownedBy, extra = []) {
  const owned = OWNED_GLOBALS.filter((global) => global.owner !== ownedBy).map(
    ({ name, message }) => ({ name, message }),
  );
  return ['error', ...owned, ...extra];
}

/**
 * restrictedProperties returns the `no-restricted-properties` options for the entries of
 * OWNED_PROPERTIES that `keep` accepts, plus any `extra` entries.
 * @returns {import('eslint').Linter.RuleEntry}
 */
function restrictedProperties(keep, extra = []) {
  const owned = OWNED_PROPERTIES.filter(keep).map(({ object, property, message }) => ({
    object,
    property,
    message,
  }));
  return ['error', ...owned, ...extra];
}

/**
 * restrictedSyntax returns the `no-restricted-syntax` options for the entries of NESTED_PROPERTIES
 * that `keep` accepts, plus any `extra` entries.
 * @returns {import('eslint').Linter.RuleEntry}
 */
function restrictedSyntax(keep, extra = []) {
  const owned = NESTED_PROPERTIES.filter(keep).map(({ selector, message }) => ({
    selector,
    message,
  }));
  return ['error', ...owned, ...extra];
}

/** notOwnedBy returns a filter keeping the OWNED_PROPERTIES entries that `owner` does not own. */
function notOwnedBy(owner) {
  return (entry) => entry.owner !== owner;
}

/**
 * zone returns one `import/no-restricted-paths` zone: files under `target` may not import from
 * `from`, with a message saying what to do instead.
 */
function zone(target, from, message) {
  return { target: `./src/${target}`, from: `./src/${from}`, message };
}

/** MODULE_ZONES are the dependency rules of LLD section 2.1: dependencies point inward. */
const MODULE_ZONES = [
  zone(
    'domain',
    'api',
    'domain imports nothing outside domain. Move the shared type into domain and import it from api instead.',
  ),
  zone(
    'domain',
    'state',
    'domain imports nothing outside domain. Pass the value in as an argument from state instead.',
  ),
  zone(
    'domain',
    'components',
    'domain imports nothing outside domain. Keep rendering in components and import domain from there instead.',
  ),
  zone('domain', 'app', 'domain imports nothing outside domain. Do the wiring in app instead.'),
  zone('api', 'state', 'api may import only domain and api/generated. Let state call api instead.'),
  zone(
    'api',
    'components',
    'api may import only domain and api/generated. Let components receive data as props instead.',
  ),
  zone('api', 'app', 'api may import only domain and api/generated. Do the wiring in app instead.'),
  zone(
    'state',
    'components',
    'state never imports React components. Expose state through a hook in app instead.',
  ),
  zone('state', 'app', 'state may import only domain and api. Do the wiring in app instead.'),
  zone(
    'components',
    'api',
    'components never import api. Receive data as props and let app call the ScreenerClient instead.',
  ),
  zone(
    'components',
    'state',
    'components never import state. Receive values and callbacks as props from app instead.',
  ),
  zone(
    'components',
    'app',
    'components never import app. Receive values and callbacks as props from app instead.',
  ),
];

/**
 * noReact returns the `no-restricted-imports` options banning React from `module`.
 * @returns {import('eslint').Linter.RuleEntry}
 */
function noReact(module, instead) {
  return [
    'error',
    { patterns: [{ group: REACT_IMPORTS, message: `${module} never imports React. ${instead}` }] },
  ];
}

/**
 * createConfig returns the flat ESLint configuration for a repository rooted at `rootDir`. The
 * module zones resolve against `rootDir`, so the self-test can lint planted files in a temporary
 * repository with exactly these rules.
 */
export function createConfig(rootDir) {
  return defineConfig(
    { ignores: ['node_modules/', 'dist/', 'coverage/', 'test-results/'] },
    js.configs.recommended,
    {
      files: ['**/*.{js,mjs}'],
      languageOptions: { globals: globals.node },
    },
    {
      // Config files and the Playwright tests run in Node, outside the module rules of src/.
      files: ['vite.config.ts', 'playwright.config.ts', 'tests/**/*.ts'],
      extends: [tseslint.configs.strict],
      languageOptions: { globals: globals.node },
    },
    {
      files: SOURCE_FILES,
      extends: [tseslint.configs.strict],
      plugins: { import: importPlugin },
      settings: {
        'import/resolver': { node: { extensions: ['.ts', '.tsx', '.js', '.mjs'] } },
      },
      rules: {
        'import/no-restricted-paths': ['error', { basePath: rootDir, zones: MODULE_ZONES }],
        'no-restricted-globals': restrictedGlobals(null),
        'no-restricted-properties': restrictedProperties(notOwnedBy(null)),
        'no-restricted-syntax': restrictedSyntax(notOwnedBy(null)),
      },
    },
    // Browser globals everywhere in src/ except domain, which has ECMAScript globals only.
    { files: SOURCE_FILES, ignores: DOMAIN_FILES, languageOptions: { globals: globals.browser } },
    {
      files: DOMAIN_FILES,
      rules: {
        'no-restricted-imports': noReact(
          'domain',
          'Keep domain pure TypeScript and render in components instead.',
        ),
        'no-restricted-globals': restrictedGlobals(
          null,
          BROWSER_ONLY_GLOBALS.map((name) => ({ name, message: DOMAIN_GLOBALS_MESSAGE })),
        ),
        'no-restricted-properties': restrictedProperties(notOwnedBy(null), [
          { object: 'Date', property: 'now', message: DOMAIN_CLOCK_MESSAGE },
        ]),
        'no-restricted-syntax': restrictedSyntax(notOwnedBy(null), DOMAIN_CLOCK_SELECTORS),
      },
    },
    {
      files: [YIELD_FILES],
      rules: noArithmeticRules(YIELD_MESSAGE, [...VALUE_SELECTORS, ...ARITHMETIC_SELECTORS]),
    },
    {
      files: [TRADING_CHART_FILES],
      rules: noArithmeticRules(TRADING_CHART_MESSAGE, ARITHMETIC_SELECTORS),
    },
    {
      files: ['src/api/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': noReact(
          'api',
          'Return plain data and let app pass it to components instead.',
        ),
      },
    },
    { files: [FETCH_OWNER], rules: ownerRules(FETCH_OWNER) },
    { files: [STORAGE_OWNER], rules: ownerRules(STORAGE_OWNER) },
    { files: [LOCATION_OWNER], rules: ownerRules(LOCATION_OWNER) },
    { files: [RANDOM_OWNER], rules: ownerRules(RANDOM_OWNER) },
    {
      files: TEST_FILES,
      rules: {
        'no-restricted-globals': 'off',
        'no-restricted-properties': restrictedProperties(onlyRandom),
        'no-restricted-syntax': restrictedSyntax(onlyRandom),
      },
    },
  );
}

/**
 * noArithmeticRules returns the domain restrictions plus the ban on arithmetic: ARITHMETIC_GLOBALS,
 * `Math` and `selectors`, each reported with `message`.
 */
function noArithmeticRules(message, selectors) {
  return {
    'no-restricted-globals': restrictedGlobals(null, [
      ...BROWSER_ONLY_GLOBALS.map((name) => ({ name, message: DOMAIN_GLOBALS_MESSAGE })),
      ...ARITHMETIC_GLOBALS.map((name) => ({ name, message })),
    ]),
    'no-restricted-properties': restrictedProperties(notOwnedBy(null), [
      { object: 'Date', property: 'now', message: DOMAIN_CLOCK_MESSAGE },
      { object: 'Math', message },
    ]),
    'no-restricted-syntax': restrictedSyntax(notOwnedBy(null), [
      ...DOMAIN_CLOCK_SELECTORS,
      ...selectors.map((selector) => ({ selector, message })),
    ]),
  };
}

/** ownerRules returns the global restrictions for `owner`, which may use the API it owns. */
function ownerRules(owner) {
  return {
    'no-restricted-globals': restrictedGlobals(owner),
    'no-restricted-properties': restrictedProperties(notOwnedBy(owner)),
    'no-restricted-syntax': restrictedSyntax(notOwnedBy(owner)),
  };
}

/** onlyRandom keeps the Math.random entries: tests use the injected random source too. */
function onlyRandom(entry) {
  return entry.owner === RANDOM_OWNER;
}

export default createConfig(import.meta.dirname);
