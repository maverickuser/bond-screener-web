// C-WEB-01, copy half: scripts/sync_dps_openapi.sh copies the read OpenAPI from a checkout's merged
// origin/main with provenance, and --check fails on drift of the copy, its record or the generated
// types (LLD 5). Each test runs the real script in a temporary repository layout against a
// temporary data-processing-service git repository.
import { execFile } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const run = promisify(execFile);
const ROOT = join(import.meta.dirname, '..');
const SCRIPT = join(import.meta.dirname, 'sync_dps_openapi.sh');
const SOURCE_PATH = 'docs/specs/data-processing-service-read-openapi.yaml';
const RECORD_PATH = 'docs/specs/data-processing-service-copies.md';
const TYPES_PATH = 'src/api/generated/readApi.ts';
const OPENAPI_TS = join(ROOT, 'node_modules/.bin/openapi-typescript');
const GIT_ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: 'test',
  GIT_AUTHOR_EMAIL: 'test@example.invalid',
  GIT_COMMITTER_NAME: 'test',
  GIT_COMMITTER_EMAIL: 'test@example.invalid',
};

/** openapi returns a minimal valid OpenAPI 3.1 document whose title is `title`. */
function openapi(title) {
  return `openapi: 3.1.0\ninfo: { title: ${title}, version: 1.1.0 }\npaths: {}\n`;
}

let root;
let count = 0;

/** git runs git in `dir` and returns its trimmed stdout. */
async function git(dir, ...args) {
  const { stdout } = await run('git', ['-C', dir, ...args], { env: GIT_ENV });
  return stdout.trim();
}

/**
 * dpsWith creates a data-processing-service repository whose commits hold `versions` of the
 * OpenAPI file in turn, with origin/main at the last; it returns the directory and the commits.
 */
async function dpsWith(...versions) {
  count += 1;
  const dir = join(root, `dps-${count}`);
  await mkdir(join(dir, 'docs/specs'), { recursive: true });
  await git(dir, 'init', '-q');
  const commits = [];
  for (const version of versions) {
    await writeFile(join(dir, SOURCE_PATH), version);
    await git(dir, 'add', '.');
    await git(dir, 'commit', '-q', '-m', 'openapi');
    commits.push(await git(dir, 'rev-parse', 'HEAD'));
  }
  await git(dir, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  return { dir, commits };
}

/** web creates a repository layout with the script and a provenance file recording nothing yet. */
async function web() {
  count += 1;
  const dir = join(root, `web-${count}`);
  await mkdir(join(dir, 'scripts'), { recursive: true });
  await mkdir(join(dir, 'docs/specs'), { recursive: true });
  await mkdir(join(dir, 'src/api/generated'), { recursive: true });
  await copyFile(SCRIPT, join(dir, 'scripts/sync_dps_openapi.sh'));
  await writeFile(
    join(dir, RECORD_PATH),
    '# Copies\n\nSource commit: none\n\nSHA-256 of the copy: none\n\nRe-sync after a change.\n',
  );
  return dir;
}

/** sync runs the copied script in `dir` with `args`; it resolves to { code, stdout, stderr }. */
async function sync(dir, ...args) {
  const options = { env: { ...process.env, OPENAPI_TS } };
  try {
    const { stdout, stderr } = await run(join(dir, 'scripts/sync_dps_openapi.sh'), args, options);
    return { code: 0, stdout, stderr };
  } catch (caught) {
    const error = /** @type {{ code: number, stdout: string, stderr: string }} */ (caught);
    return { code: error.code, stdout: error.stdout, stderr: error.stderr };
  }
}

/** synced returns a layout synced from a checkout holding `versions`, with that checkout. */
async function synced(...versions) {
  const dps = await dpsWith(...versions);
  const dir = await web();
  expect((await sync(dir, dps.dir)).code).toBe(0);
  return { dir, dps };
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'sync-dps-openapi-'));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('C-WEB-01: sync_dps_openapi.sh', () => {
  it('passes --check on the committed copy, record and generated types, offline', async () => {
    const result = await sync(ROOT, '--check');
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('The read OpenAPI copy matches');
  });

  it("copies origin/main's file, not the working tree, and records its commit and SHA-256", async () => {
    const dps = await dpsWith(openapi('One'), openapi('Two'));
    await writeFile(join(dps.dir, SOURCE_PATH), openapi('Uncommitted'));
    const dir = await web();

    const result = await sync(dir, dps.dir);

    expect(result.code).toBe(0);
    expect(await readFile(join(dir, SOURCE_PATH), 'utf8')).toBe(openapi('Two'));
    const record = await readFile(join(dir, RECORD_PATH), 'utf8');
    expect(record).toMatch(
      new RegExp(
        `^Source commit: \`${dps.commits[1]}\` \\(origin/main, committed \\d{4}-\\d{2}-\\d{2}\\)\\.$`,
        'm',
      ),
    );
    expect(record).toMatch(/^SHA-256 of the copy: `[0-9a-f]{64}`\.$/m);
    expect(record).toContain('Re-sync after a change.');
    expect(await readFile(join(dir, TYPES_PATH), 'utf8')).toContain(
      'auto-generated by openapi-typescript',
    );
    expect((await sync(dir, '--check')).code).toBe(0);
    expect((await sync(dir, '--check', dps.dir)).code).toBe(0);
  });

  it('fails --check when the copy drifts from the recorded SHA-256', async () => {
    const { dir } = await synced(openapi('One'));
    await writeFile(join(dir, SOURCE_PATH), openapi('Edited here'));
    const result = await sync(dir, '--check');
    expect(result.code).toBe(1);
    expect(result.stderr).toContain(`${SOURCE_PATH} differs from the copy recorded at`);
  });

  it('fails --check when the recorded SHA-256 or commit is changed or missing', async () => {
    const { dir } = await synced(openapi('One'));
    const record = await readFile(join(dir, RECORD_PATH), 'utf8');
    await writeFile(join(dir, RECORD_PATH), record.replace(/`([0-9a-f]{63})[0-9a-f]`\./, '`$10`.'));
    expect((await sync(dir, '--check')).stderr).toContain('differs from the copy recorded at');
    await writeFile(
      join(dir, RECORD_PATH),
      record.replace(/^Source commit: .*$/m, 'Source commit: `abc`'),
    );
    expect((await sync(dir, '--check')).stderr).toContain(
      'records no full source commit and SHA-256',
    );
  });

  it('fails --check when the copy is missing', async () => {
    const { dir } = await synced(openapi('One'));
    await rm(join(dir, SOURCE_PATH));
    const result = await sync(dir, '--check');
    expect(result.code).toBe(1);
    expect(result.stderr).toContain(`${SOURCE_PATH} is missing`);
  });

  it('fails --check when the generated types drift from the copy', async () => {
    const { dir } = await synced(openapi('One'));
    const types = await readFile(join(dir, TYPES_PATH), 'utf8');
    await writeFile(join(dir, TYPES_PATH), `${types}export type Extra = string;\n`);
    const result = await sync(dir, '--check');
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('src/api/generated is not generated from the copy');
  });

  it("with a checkout, fails --check when the copy differs from the recorded commit's file", async () => {
    const { dir, dps } = await synced(openapi('One'));
    const other = await dpsWith(openapi('Other'));
    const record = await readFile(join(dir, RECORD_PATH), 'utf8');
    await git(dps.dir, 'fetch', '-q', other.dir, 'HEAD');
    await git(dps.dir, 'update-ref', 'refs/remotes/origin/main', 'FETCH_HEAD');
    await writeFile(join(dir, RECORD_PATH), record.replace(dps.commits[0], other.commits[0]));
    const result = await sync(dir, '--check', dps.dir);
    expect(result.code).toBe(1);
    // The SHA-256 still matches the copy, so only the checkout comparison catches the wrong commit.
    expect(result.stderr).toContain(`${SOURCE_PATH} differs from its file at ${other.commits[0]}`);
  });

  it('with a checkout, fails --check when the recorded commit is not on origin/main', async () => {
    const { dir, dps } = await synced(openapi('One'));
    await git(dps.dir, 'checkout', '-q', '--orphan', 'unmerged');
    await git(dps.dir, 'commit', '-q', '-m', 'unmerged');
    await git(dps.dir, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    const result = await sync(dir, '--check', dps.dir);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain(`the recorded commit ${dps.commits[0]} is not on`);
  });

  it('with a checkout, notes a newer file on origin/main without failing', async () => {
    const { dir, dps } = await synced(openapi('One'));
    await writeFile(join(dps.dir, SOURCE_PATH), openapi('Two'));
    await git(dps.dir, 'commit', '-q', '-am', 'newer');
    await git(dps.dir, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    const result = await sync(dir, '--check', dps.dir);
    expect(result.code).toBe(0);
    expect(result.stderr).toContain('origin/main has a newer read OpenAPI; re-sync');
  });

  it('refuses a sync without a checkout and more than one argument', async () => {
    const dir = await web();
    expect((await sync(dir)).stderr).toContain('a sync needs a data-processing-service checkout');
    expect((await sync(dir, '--check', 'a', 'b')).stderr).toContain('usage:');
  });
});
