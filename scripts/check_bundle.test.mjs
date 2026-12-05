// Tests of the JS budget in scripts/check_bundle.mjs (I-WEB-14, LLD 7).
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BUDGET_BYTES, checkBundle } from './check_bundle.mjs';

const run = promisify(execFile);
const SCRIPT = join(import.meta.dirname, 'check_bundle.mjs');

/**
 * incompressible returns `size` bytes that gzip cannot shrink: a deterministic xorshift sequence,
 * so a test can build a bundle of a known gzipped size without randomness.
 */
function incompressible(size) {
  const bytes = Buffer.alloc(size);
  let state = 0x9e3779b9;
  for (let index = 0; index < size; index += 1) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    bytes[index] = state & 0xff;
  }
  return bytes;
}

let root;
let count = 0;

/** distWith writes `files` (relative path to contents) into a new directory and returns it. */
async function distWith(files) {
  count += 1;
  const dir = join(root, `dist-${count}`);
  for (const [path, contents] of Object.entries(files)) {
    await mkdir(join(dir, path, '..'), { recursive: true });
    await writeFile(join(dir, path), contents);
  }
  return dir;
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'check-bundle-'));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('checkBundle', () => {
  it('has the LLD 7 budget of 200 KB', () => {
    expect(BUDGET_BYTES).toBe(200_000);
  });

  it('adds the gzipped sizes of every .js and .mjs file, nested ones included, and nothing else', async () => {
    const a = 'export const a = 1;\n'.repeat(50);
    const b = 'console.log("b");\n';
    const dir = await distWith({
      'assets/a.js': a,
      'assets/nested/b.mjs': b,
      'assets/style.css': incompressible(5000),
      'index.html': '<!doctype html>',
      'fonts/x.woff2': incompressible(5000),
    });

    const result = await checkBundle(dir);

    expect(result.files).toEqual([
      { path: join('assets', 'a.js'), gzipBytes: gzipSync(a).length },
      { path: join('assets', 'nested', 'b.mjs'), gzipBytes: gzipSync(b).length },
    ]);
    expect(result.totalBytes).toBe(gzipSync(a).length + gzipSync(b).length);
    expect(result.passed).toBe(true);
    expect(result.message).toMatch(/^check-bundle: \d+ bytes gzipped in 2 JS file\(s\), within/);
  });

  it('passes a total exactly at the budget, which is inclusive', async () => {
    const dir = await distWith({ 'assets/a.js': incompressible(1000) });
    const { totalBytes } = await checkBundle(dir);

    expect((await checkBundle(dir, totalBytes)).passed).toBe(true);
    expect((await checkBundle(dir, totalBytes - 1)).passed).toBe(false);
  });

  it('fails a build whose JS is over 200 KB gzipped, naming the largest file', async () => {
    const dir = await distWith({
      'assets/index.js': incompressible(150_000),
      'assets/chunk.js': incompressible(60_000),
    });

    const result = await checkBundle(dir);

    expect(result.totalBytes).toBeGreaterThan(BUDGET_BYTES);
    expect(result.passed).toBe(false);
    expect(result.message).toContain('over the 200000-byte budget (LLD 7)');
    expect(result.message).toContain(`The largest is ${join('assets', 'index.js')}`);
    expect(result.message).toContain('rather than raising the budget');
  });

  it('fails a build with no JS file', async () => {
    const dir = await distWith({ 'index.html': '<!doctype html>' });

    const result = await checkBundle(dir);

    expect(result.passed).toBe(false);
    expect(result.message).toContain('no .js file under');
  });

  it('fails a missing directory without throwing', async () => {
    const result = await checkBundle(join(root, 'absent'));

    expect(result.passed).toBe(false);
    expect(result.message).toContain('is missing. Run `make build`');
  });
});

describe('check_bundle.mjs command', () => {
  it('exits 0 and reports the total for a build within the budget', async () => {
    const dir = await distWith({ 'assets/a.js': 'export {};\n' });

    const { stdout } = await run(process.execPath, [SCRIPT, dir]);

    expect(stdout).toContain('within the 200000-byte budget');
  });

  it('exits 1 with the message on stderr for a build over the budget', async () => {
    const dir = await distWith({ 'assets/a.js': incompressible(210_000) });

    const failure = await run(process.execPath, [SCRIPT, dir]).then(
      () => null,
      (error) => error,
    );

    expect(failure?.code).toBe(1);
    expect(failure?.stderr).toContain('over the 200000-byte budget');
  });
});
