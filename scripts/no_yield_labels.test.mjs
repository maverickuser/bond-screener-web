// U-WEB-12 guard (AC-7, AC-8): no yield or XIRR label exists anywhere in src/. Every file under src/
// is read as text, comments and tests included, so the words cannot slip into the UI.
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** SRC is the source tree the guard reads. */
const SRC = join(import.meta.dirname, '..', 'src');

/** FORBIDDEN matches the two words v1 never shows, as whole words in any letter case. */
const FORBIDDEN = /\b(yield|xirr)\b/i;

/** findLabels returns "path:line: word" for every forbidden word in the files under dir. */
async function findLabels(dir) {
  const findings = [];
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) {
      continue;
    }
    const path = join(entry.parentPath, entry.name);
    const lines = (await readFile(path, 'utf8')).split('\n');
    lines.forEach((line, index) => {
      const match = FORBIDDEN.exec(line);
      if (match) {
        findings.push(`${relative(dir, path)}:${index + 1}: ${match[1]}`);
      }
    });
  }
  return findings;
}

let planted;

beforeAll(async () => {
  planted = await mkdtemp(join(tmpdir(), 'no-labels-'));
  await mkdir(join(planted, 'components'));
  await writeFile(join(planted, 'components', 'Column.tsx'), 'export const a = "Price";\n');
  await writeFile(
    join(planted, 'components', 'Bad.tsx'),
    'const x = 1;\nexport const t = "YTM Yield";\n',
  );
  await writeFile(join(planted, 'xirr.ts'), '// XIRR helper\n');
});

afterAll(async () => {
  await rm(planted, { recursive: true, force: true });
});

describe('no yield or XIRR label', () => {
  it('finds none under src/', async () => {
    expect(await findLabels(SRC), 'v1 shows no yield or XIRR (AC-7). Remove the word.').toEqual([]);
  });

  it('reports planted labels with their file and line, ignoring other words', async () => {
    expect((await findLabels(planted)).sort()).toEqual([
      'components/Bad.tsx:2: Yield',
      'xirr.ts:1: XIRR',
    ]);
  });
});
