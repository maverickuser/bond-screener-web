// U-WEB-12 guard (AC-7, AC-8): no yield or XIRR label exists anywhere in src/ or index.html. Every
// file is read as text, comments and tests included, and the words match inside longer words too
// ("Yields", currentYield), so they cannot slip into the UI.
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** ROOT is the repository root. */
const ROOT = join(import.meta.dirname, '..');

/** FORBIDDEN matches the two words v1 never shows, anywhere in a line and in any letter case. */
const FORBIDDEN = /yield|xirr/i;

/** labelsIn returns "name:line: match" for every line of text that holds a forbidden word. */
function labelsIn(name, text) {
  return text.split('\n').flatMap((line, index) => {
    const match = FORBIDDEN.exec(line);
    return match ? [`${name}:${index + 1}: ${match[0]}`] : [];
  });
}

/** findLabels returns the forbidden words in every file under dir, and in each of `files`, below root. */
async function findLabels(root, dir, files = []) {
  const entries = await readdir(join(root, dir), { recursive: true, withFileTypes: true });
  const paths = entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .concat(files.map((file) => join(root, file)));
  const findings = [];
  for (const path of paths) {
    findings.push(...labelsIn(relative(root, path), await readFile(path, 'utf8')));
  }
  return findings;
}

let planted;

beforeAll(async () => {
  planted = await mkdtemp(join(tmpdir(), 'no-labels-'));
  await mkdir(join(planted, 'src', 'components'), { recursive: true });
  await writeFile(join(planted, 'src', 'components', 'Column.tsx'), 'export const a = "Price";\n');
  await writeFile(
    join(planted, 'src', 'components', 'Bad.tsx'),
    'const x = 1;\nexport const t = "Yields";\nconst currentYield = 0;\n',
  );
  await writeFile(join(planted, 'src', 'xirr.ts'), '// XIRR helper\n');
  await writeFile(join(planted, 'index.html'), '<title>Bond yield screener</title>\n');
});

afterAll(async () => {
  await rm(planted, { recursive: true, force: true });
});

describe('no yield or XIRR label', () => {
  it('finds none under src/ or in index.html', async () => {
    expect(
      await findLabels(ROOT, 'src', ['index.html']),
      'v1 shows no yield or XIRR (AC-7). Remove the word.',
    ).toEqual([]);
  });

  it('reports planted labels, inside longer words too, with their file and line', async () => {
    expect((await findLabels(planted, 'src', ['index.html'])).sort()).toEqual([
      'index.html:1: yield',
      'src/components/Bad.tsx:2: Yield',
      'src/components/Bad.tsx:3: Yield',
      'src/xirr.ts:1: XIRR',
    ]);
  });
});
