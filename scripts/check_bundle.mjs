// JS budget (LLD 7, I-WEB-14): fails `make build` when the gzipped total of every `.js` file the
// build emitted into dist/ is above 200 KB (200,000 bytes, as Vite reports kB). Each file is gzipped
// at zlib's default level, as a server compresses it, and the sizes are added as whole bytes.
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

/** DEFAULT_DIST_DIR is where `vite build` writes the site. */
export const DEFAULT_DIST_DIR = 'dist';

/** BUDGET_BYTES is the inclusive upper bound of the gzipped JS total: 200 KB. */
export const BUDGET_BYTES = 200_000;

/** jsFilesUnder returns the paths of every `.js` and `.mjs` file under `dir`, sorted. */
async function jsFilesUnder(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && /\.m?js$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
}

/**
 * checkBundle gzips every JS file under `dir` and returns `{ passed, message, files, totalBytes }`:
 * it passes only when there is at least one file and the gzipped total is at most `budgetBytes`.
 * A missing directory or a build with no JS is a failure with a fix-it message, never an exception.
 */
export async function checkBundle(dir = DEFAULT_DIST_DIR, budgetBytes = BUDGET_BYTES) {
  let paths;
  try {
    paths = await jsFilesUnder(dir);
  } catch {
    return {
      passed: false,
      message: `check-bundle: ${dir} is missing. Run \`make build\`, which builds the site first.`,
      files: [],
      totalBytes: 0,
    };
  }
  if (paths.length === 0) {
    return {
      passed: false,
      message: `check-bundle: no .js file under ${dir}. Check the build output directory in vite.config.ts.`,
      files: [],
      totalBytes: 0,
    };
  }
  const files = [];
  for (const path of paths) {
    files.push({ path: relative(dir, path), gzipBytes: gzipSync(await readFile(path)).length });
  }
  const totalBytes = files.reduce((sum, file) => sum + file.gzipBytes, 0);
  const sizes = `${totalBytes} bytes gzipped in ${files.length} JS file(s)`;
  if (totalBytes <= budgetBytes) {
    return {
      passed: true,
      message: `check-bundle: ${sizes}, within the ${budgetBytes}-byte budget.`,
      files,
      totalBytes,
    };
  }
  const largest = [...files].sort((a, b) => b.gzipBytes - a.gzipBytes)[0];
  return {
    passed: false,
    message: `check-bundle: ${sizes}, over the ${budgetBytes}-byte budget (LLD 7). The largest is ${largest.path} (${largest.gzipBytes} bytes); remove a dependency or split code rather than raising the budget.`,
    files,
    totalBytes,
  };
}

/** main checks the directory named by the first argument (or dist/) and sets the exit code. */
async function main() {
  const result = await checkBundle(process.argv[2] ?? DEFAULT_DIST_DIR);
  (result.passed ? console.log : console.error)(result.message);
  process.exitCode = result.passed ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}
