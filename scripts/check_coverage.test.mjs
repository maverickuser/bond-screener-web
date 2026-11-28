// Tests of the coverage gate in scripts/check_coverage.mjs.
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkCoverageFile, evaluateCoverage } from './check_coverage.mjs';

const run = promisify(execFile);
const SCRIPT = join(import.meta.dirname, 'check_coverage.mjs');

/** summaryOf returns a json-summary document with the given line counts. */
function summaryOf(covered, total) {
  return { total: { lines: { covered, total, pct: total === 0 ? 100 : (covered / total) * 100 } } };
}

let dir;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'coverage-check-'));
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('evaluateCoverage', () => {
  it('passes coverage just above 95%', () => {
    expect(evaluateCoverage(summaryOf(951, 1000))).toEqual({
      passed: true,
      message: 'coverage-check: 951/1000 lines covered, above 95%.',
    });
  });

  it('fails exactly 95% because the bound is strict', () => {
    const result = evaluateCoverage(summaryOf(95, 100));

    expect(result.passed).toBe(false);
    expect(result.message).toContain(
      '95/100 lines covered, which is not above 95%. Add unit tests',
    );
  });

  it('fails coverage that would round up to 95.0%', () => {
    expect(evaluateCoverage(summaryOf(18999, 20000)).passed).toBe(false);
  });

  it('fails when no authored line was measured', () => {
    const result = evaluateCoverage(summaryOf(0, 0));

    expect(result.passed).toBe(false);
    expect(result.message).toContain('no authored lines under src/ were measured');
  });

  it.each([
    ['no total', {}],
    ['fractional counts', summaryOf(9.5, 10)],
    ['more covered than total', summaryOf(11, 10)],
    ['negative counts', summaryOf(-1, 10)],
    ['null', null],
  ])('fails a summary with %s and says how to regenerate it', (_name, summary) => {
    expect(evaluateCoverage(summary)).toEqual({
      passed: false,
      message:
        'coverage-check: the summary has no valid total.lines counts. Run `make test-unit` to regenerate it.',
    });
  });
});

describe('checkCoverageFile', () => {
  it('fails a missing summary file and says to run the unit tests', async () => {
    const result = await checkCoverageFile(join(dir, 'missing.json'));

    expect(result.passed).toBe(false);
    expect(result.message).toContain('is missing. Run `make test-unit` first.');
  });

  it('fails a summary file that is not JSON', async () => {
    const path = join(dir, 'broken.json');
    await writeFile(path, '{');

    const result = await checkCoverageFile(path);

    expect(result.passed).toBe(false);
    expect(result.message).toContain('is not valid JSON');
  });
});

describe('check_coverage.mjs command', () => {
  it('exits 0 for coverage above the bound', async () => {
    const path = join(dir, 'good.json');
    await writeFile(path, JSON.stringify(summaryOf(96, 100)));

    const { stdout } = await run(process.execPath, [SCRIPT, path]);

    expect(stdout).toContain('96/100 lines covered, above 95%.');
  });

  it('exits 1 with the failure on stderr for coverage at the bound', async () => {
    const path = join(dir, 'low.json');
    await writeFile(path, JSON.stringify(summaryOf(95, 100)));

    await expect(run(process.execPath, [SCRIPT, path])).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining('which is not above 95%'),
    });
  });
});
