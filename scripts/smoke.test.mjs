// S-WEB-01: the verdicts of scripts/smoke.sh against a fake curl, without network access (LLD 9.3).
// The smoke itself runs only in deploy.yml after an active deploy; these tests prove its checks.
import { execFile } from 'node:child_process';
import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const run = promisify(execFile);
const SCRIPT = join(import.meta.dirname, 'smoke.sh');
const HEADERS = JSON.parse(
  await readFile(join(import.meta.dirname, '../infra/application/site-headers.json'), 'utf8'),
);
const CSP = HEADERS['Content-Security-Policy'];

// A fake curl: answers from the SCENARIO environment variable (JSON), writes the headers and body
// where the script asks, prints the status like --write-out '%{http_code}' and logs every URL.
const FAKE_CURL = `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
const url = new URL(args[args.length - 1]);
const scenario = JSON.parse(process.env.SCENARIO);
fs.appendFileSync(process.env.CURL_CALLS, url.href + '\\n');
const countFile = process.env.CURL_CALLS + '.facets';
let answer;
if (url.pathname === '/v1/screener/facets') {
  const count = fs.existsSync(countFile) ? Number(fs.readFileSync(countFile, 'utf8')) : 0;
  fs.writeFileSync(countFile, String(count + 1));
  answer = scenario.facets[Math.min(count, scenario.facets.length - 1)];
} else {
  answer = scenario[url.pathname] ?? scenario.other;
}
if (answer.unreachable) {
  process.stdout.write('000');
  process.exit(7);
}
const headers = Object.entries(answer.headers ?? {}).map(([name, value]) => name + ': ' + value + '\\r\\n');
fs.writeFileSync(args[args.indexOf('--dump-header') + 1], 'HTTP/2 ' + answer.status + '\\r\\n' + headers.join('') + '\\r\\n');
fs.writeFileSync(args[args.indexOf('--output') + 1], answer.body ?? '');
process.stdout.write(String(answer.status));
`;

/** @typedef {{ status: number, headers: Record<string, string> }} Answer */

/** @type {Answer} */
const MISS = {
  status: 200,
  headers: { 'content-type': 'application/json', 'x-cache': 'Miss from cloudfront' },
};
/** @type {Answer} */
const HIT = {
  status: 200,
  headers: { 'content-type': 'application/json', 'x-cache': 'Hit from cloudfront' },
};

/** healthy returns the answers of a correctly deployed site. */
function healthy() {
  return {
    '/': {
      status: 200,
      headers: { 'content-security-policy': CSP, 'cache-control': 'no-cache' },
      body: '<script type="module" crossorigin src="/assets/index-AbC123.js"></script>',
    },
    '/assets/index-AbC123.js': {
      status: 200,
      headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
    },
    '/no-such-page': { status: 404 },
    other: { status: 500 },
    facets: [MISS, HIT],
  };
}

let root;
let count = 0;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'smoke-'));
  await writeFile(join(root, 'curl'), FAKE_CURL);
  await chmod(join(root, 'curl'), 0o755);
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

/** smoke runs the script against `scenario`; it resolves to { code, stdout, stderr, calls }. */
async function smoke(scenario) {
  count += 1;
  const calls = join(root, `calls-${count}`);
  await writeFile(calls, '');
  const env = {
    ...process.env,
    PATH: `${root}:${process.env.PATH}`,
    SCENARIO: JSON.stringify(scenario),
    CURL_CALLS: calls,
  };
  let result;
  try {
    result = { code: 0, ...(await run('bash', [SCRIPT, 'https://bonds.example/'], { env })) };
  } catch (caught) {
    const error = /** @type {{ code: number, stdout: string, stderr: string }} */ (caught);
    result = { code: error.code, stdout: error.stdout, stderr: error.stderr };
  }
  return { ...result, calls: (await readFile(calls, 'utf8')).trim().split('\n') };
}

describe('scripts/smoke.sh (S-WEB-01)', () => {
  it('passes a healthy deploy, checking the page, an asset, a 404 and a cached facets pair', async () => {
    const result = await smoke(healthy());
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toContain('S-WEB-01 passed.');
    expect(result.calls.slice(0, 3)).toEqual([
      'https://bonds.example/',
      'https://bonds.example/assets/index-AbC123.js',
      'https://bonds.example/no-such-page',
    ]);
    const [first, second] = result.calls.slice(3);
    expect(first).toMatch(/^https:\/\/bonds\.example\/v1\/screener\/facets\?q=smoke[0-9a-f]{16}$/);
    expect(second).toBe(first);
  });

  it('accepts a RefreshHit as the cached answer', async () => {
    const scenario = healthy();
    scenario.facets = [
      MISS,
      { ...HIT, headers: { ...HIT.headers, 'x-cache': 'RefreshHit from cloudfront' } },
    ];
    expect((await smoke(scenario)).code).toBe(0);
  });

  it.each([
    ['a non-200 page', (s) => (s['/'].status = 503)],
    ['a different CSP', (s) => (s['/'].headers['content-security-policy'] = "default-src 'self'")],
    ['a missing CSP', (s) => delete s['/'].headers['content-security-policy']],
    ['a cached index.html', (s) => (s['/'].headers['cache-control'] = 'public, max-age=60')],
    ['a missing Cache-Control on the page', (s) => delete s['/'].headers['cache-control']],
    ['a page naming no hashed asset', (s) => (s['/'].body = '<p>maintenance</p>')],
    [
      'an asset that is not immutable',
      (s) => (s['/assets/index-AbC123.js'].headers['Cache-Control'] = 'no-cache'),
    ],
    ['a missing asset', (s) => (s['/assets/index-AbC123.js'].status = 404)],
    ['a missing page that answers 200', (s) => (s['/no-such-page'].status = 200)],
    ['a missing page that answers 403', (s) => (s['/no-such-page'].status = 403)],
  ])('fails on %s', async (_name, change) => {
    const scenario = healthy();
    change(scenario);
    const result = await smoke(scenario);
    expect(result.code).toBe(1);
    expect(result.stdout).toContain('::error::S-WEB-01 failed');
    expect(result.stdout).not.toContain('S-WEB-01 passed.');
  });

  it('retries the facets pair once with a new query, and passes when the retry is good', async () => {
    const scenario = healthy();
    scenario.facets = [MISS, MISS, MISS, HIT];
    const result = await smoke(scenario);
    expect(result.code, result.stdout + result.stderr).toBe(0);
    const facets = result.calls.slice(3);
    expect(facets).toHaveLength(4);
    expect(facets[0]).toBe(facets[1]);
    expect(facets[2]).toBe(facets[3]);
    expect(facets[2]).not.toBe(facets[0]);
    expect(result.stderr).toContain('Attempt 1/2');
  });

  it.each([
    [
      'a refused origin secret (403)',
      { status: 403, headers: { 'content-type': 'application/problem+json' } },
      HIT,
    ],
    [
      'an API error (503)',
      { status: 503, headers: { 'content-type': 'application/problem+json' } },
      HIT,
    ],
    ['a non-JSON answer', { status: 200, headers: { 'content-type': 'text/html' } }, HIT],
    ['a second call that misses the cache', MISS, MISS],
    [
      'a second call without X-Cache',
      MISS,
      { status: 200, headers: { 'content-type': 'application/json' } },
    ],
  ])('fails after the retry on %s', async (_name, first, second) => {
    const scenario = healthy();
    scenario.facets = [first, second, first, second];
    const result = await smoke(scenario);
    expect(result.code).toBe(1);
    expect(result.calls.slice(3)).toHaveLength(4);
    expect(result.stdout).toContain('::error::S-WEB-01 failed: /v1/screener/facets');
  });

  it('fails every check when the site is unreachable, without hanging', async () => {
    const down = { unreachable: true };
    const result = await smoke({ '/': down, '/no-such-page': down, other: down, facets: [down] });
    expect(result.code).toBe(1);
    expect(result.stdout).toContain('/ answered 000');
    expect(result.stdout).toContain('index.html names no hashed asset');
    expect(result.stdout).toContain('/no-such-page answered 000');
    expect(result.stdout).toContain('S-WEB-01 failed: /v1/screener/facets');
  });

  it('sends no credentials or cookies', async () => {
    const script = await readFile(SCRIPT, 'utf8');
    expect(script).not.toMatch(/--user|Authorization|--cookie|aws /);
  });
});
