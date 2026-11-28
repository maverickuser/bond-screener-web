// ESLint configuration: general rules plus the module and global-owner rules of LLD section 2.1.
// Every module-rule message says what to do instead, because it is the next author's instruction.
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import importPlugin from 'eslint-plugin-import';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** SOURCE_FILES matches authored TypeScript under src/. */
const SOURCE_FILES = ['src/**/*.{ts,tsx}'];

/** TEST_FILES matches unit tests, which may set up globals that only owners touch in production. */
const TEST_FILES = ['src/**/*.test.{ts,tsx}'];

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

/** DOMAIN_WINDOW_MESSAGE explains why domain code never reads window. */
const DOMAIN_WINDOW_MESSAGE =
  'domain is pure TypeScript and never reads window. Pass the value in as an argument from state or app instead.';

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
 * restrictedProperties returns the `no-restricted-properties` options for a file owning `ownedBy`
 * (a file path, or null for none): owned globals reached through a global object, and Math.random.
 * @returns {import('eslint').Linter.RuleEntry}
 */
function restrictedProperties(ownedBy) {
  const owned = OWNED_GLOBALS.filter((global) => global.owner !== ownedBy).flatMap(
    ({ name, message }) => GLOBAL_OBJECTS.map((object) => ({ object, property: name, message })),
  );
  const random =
    ownedBy === RANDOM_OWNER
      ? []
      : [{ object: 'Math', property: 'random', message: RANDOM_MESSAGE }];
  return ['error', ...owned, ...random];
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
    { ignores: ['node_modules/', 'dist/', 'coverage/'] },
    js.configs.recommended,
    {
      files: ['**/*.{js,mjs}'],
      languageOptions: { globals: globals.node },
    },
    {
      files: SOURCE_FILES,
      extends: [tseslint.configs.strict],
      languageOptions: { globals: globals.browser },
      plugins: { import: importPlugin },
      settings: {
        'import/resolver': { node: { extensions: ['.ts', '.tsx', '.js', '.mjs'] } },
      },
      rules: {
        'import/no-restricted-paths': ['error', { basePath: rootDir, zones: MODULE_ZONES }],
        'no-restricted-globals': restrictedGlobals(null),
        'no-restricted-properties': restrictedProperties(null),
      },
    },
    {
      files: ['src/domain/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': noReact(
          'domain',
          'Keep domain pure TypeScript and render in components instead.',
        ),
        'no-restricted-globals': restrictedGlobals(null, [
          { name: 'window', message: DOMAIN_WINDOW_MESSAGE },
        ]),
      },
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
      rules: { 'no-restricted-globals': 'off', 'no-restricted-properties': 'off' },
    },
  );
}

/** ownerRules returns the global restrictions for `owner`, which may use the API it owns. */
function ownerRules(owner) {
  return {
    'no-restricted-globals': restrictedGlobals(owner),
    'no-restricted-properties': restrictedProperties(owner),
  };
}

export default createConfig(import.meta.dirname);
