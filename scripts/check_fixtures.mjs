// Validate every Playwright mock fixture against the OpenAPI copy (LLD 5, C-WEB-02): each JSON file
// in tests/e2e/fixtures must match the copy's response schema for its operation and status, so the
// mocked API cannot drift from data-processing-service. A fixture whose name maps to no operation fails.
// Usage: node scripts/check_fixtures.mjs [OPENAPI_FILE FIXTURES_DIR]
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';

/** OPENAPI_COPY is the byte-for-byte copy of data-processing-service's read OpenAPI. */
export const OPENAPI_COPY = 'docs/specs/data-processing-service-read-openapi.yaml';

/** FIXTURES_DIR holds the Playwright mock fixtures. */
export const FIXTURES_DIR = 'tests/e2e/fixtures';

/**
 * FIXTURE_OPERATIONS map a fixture's file-name prefix to the operation and status it answers:
 * bonds, issuer groups and a group's expansion are listScreenerBonds bodies, facets are
 * getScreenerFacets bodies, and one bond's details (decision 0006) getScreenerBondDetail bodies,
 * and a bond's place in the list (decision 0018) getScreenerBondPosition bodies, all with status 200.
 */
export const FIXTURE_OPERATIONS = [
  { prefix: 'bonds-', operationId: 'listScreenerBonds', status: '200' },
  { prefix: 'groups-', operationId: 'listScreenerBonds', status: '200' },
  { prefix: 'group-', operationId: 'listScreenerBonds', status: '200' },
  { prefix: 'facets', operationId: 'getScreenerFacets', status: '200' },
  { prefix: 'bond-detail', operationId: 'getScreenerBondDetail', status: '200' },
  { prefix: 'volumes', operationId: 'getScreenerVolumes', status: '200' },
  { prefix: 'position-', operationId: 'getScreenerBondPosition', status: '200' },
];

/** SCHEMA_ID is the id under which the OpenAPI document is added to Ajv. */
const SCHEMA_ID = 'openapi.json';

/**
 * OPENAPI_FIELDS are the fixed fields of an OpenAPI 3.1 document. Ajv (strict) is told they are
 * not schema keywords, so the whole document can be added and its schemas referenced by pointer.
 */
const OPENAPI_FIELDS = [
  'openapi',
  'info',
  'jsonSchemaDialect',
  'servers',
  'paths',
  'webhooks',
  'components',
  'security',
  'tags',
  'externalDocs',
];

/** pointerPart escapes one JSON-pointer token (RFC 6901). */
function pointerPart(token) {
  return token.replaceAll('~', '~0').replaceAll('/', '~1');
}

/**
 * responsePointer returns the JSON pointer, within `document`, of the JSON body schema of
 * `operationId`'s `status` response, following one `$ref` to components/responses; it throws when
 * the copy defines no such operation, status or JSON body.
 */
export function responsePointer(document, operationId, status) {
  for (const [path, item] of Object.entries(document.paths ?? {})) {
    for (const [method, operation] of Object.entries(item)) {
      if (operation?.operationId !== operationId) {
        continue;
      }
      let pointer = `#/paths/${pointerPart(path)}/${method}/responses/${status}`;
      let response = operation.responses?.[status];
      if (typeof response?.$ref === 'string') {
        pointer = response.$ref;
        const name = pointer.replace('#/components/responses/', '');
        response = document.components?.responses?.[name];
      }
      const media = Object.keys(response?.content ?? {}).find((type) => type.endsWith('json'));
      if (media === undefined) {
        throw new Error(`${operationId} has no JSON body for status ${status} in the copy`);
      }
      return `${pointer}/content/${pointerPart(media)}/schema`;
    }
  }
  throw new Error(`the copy has no operation ${operationId}`);
}

/** FIXTURE_NAME is the only entry name allowed in the fixtures directory: a lowercase .json file. */
const FIXTURE_NAME = /^[a-z0-9][a-z0-9.-]*\.json$/;

/**
 * checkFixtures validates every file in `fixturesDir` against the OpenAPI document in `openapiFile`
 * and returns one message per problem; an empty list means every fixture is valid. Any entry that
 * is not a lowercase *.json file is a problem, so no fixture escapes the check by its name.
 */
export function checkFixtures(openapiFile, fixturesDir) {
  const document = parse(readFileSync(openapiFile, 'utf8'));
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  ajv.addVocabulary(OPENAPI_FIELDS);
  addFormats(ajv);
  ajv.addSchema(document, SCHEMA_ID);
  const problems = [];
  const entries = readdirSync(fixturesDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !FIXTURE_NAME.test(entry.name)) {
      problems.push(
        `${entry.name}: not a lowercase .json file; rename it or move it out of ${fixturesDir}`,
      );
    }
  }
  const files = entries
    .filter((entry) => entry.isFile() && FIXTURE_NAME.test(entry.name))
    .map((entry) => entry.name);
  if (files.length === 0) {
    problems.push(`${fixturesDir} has no fixtures to validate`);
  }
  for (const name of files.sort()) {
    const mapping = FIXTURE_OPERATIONS.find(({ prefix }) => name.startsWith(prefix));
    if (mapping === undefined) {
      problems.push(`${name}: no operation for this name; add its prefix to FIXTURE_OPERATIONS`);
      continue;
    }
    const pointer = responsePointer(document, mapping.operationId, mapping.status);
    const validate = ajv.getSchema(`${SCHEMA_ID}${pointer}`);
    const body = JSON.parse(readFileSync(join(fixturesDir, name), 'utf8'));
    if (validate === undefined || !validate(body)) {
      for (const error of validate?.errors ?? [{ instancePath: '', message: 'no schema' }]) {
        problems.push(
          `${name} (${mapping.operationId} ${mapping.status}): ${error.instancePath || '/'} ${error.message}`,
        );
      }
    }
  }
  return problems;
}

/** main validates the fixtures named by `argv` (or the defaults) and returns the exit status. */
export function main(argv) {
  const [openapiFile = OPENAPI_COPY, fixturesDir = FIXTURES_DIR] = argv;
  const problems = checkFixtures(openapiFile, fixturesDir);
  if (problems.length > 0) {
    console.error(`Fixtures that do not match ${openapiFile}:`, ...problems.map((p) => `\n  ${p}`));
    return 1;
  }
  console.log(`Every fixture in ${fixturesDir} matches its response schema in ${openapiFile}.`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = main(process.argv.slice(2));
}
