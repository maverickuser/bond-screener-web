// Coverage gate (LLD 9.1): fails unless unit line coverage of authored code under src/ is strictly
// greater than 95%. Reads the json-summary report that `make test-unit` writes. Integer arithmetic
// only, so 95.00% never rounds up to a pass.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/** DEFAULT_SUMMARY_PATH is where Vitest's json-summary reporter writes the unit coverage summary. */
export const DEFAULT_SUMMARY_PATH = 'coverage/coverage-summary.json';

/** THRESHOLD_PERCENT is the exclusive lower bound of line coverage. */
export const THRESHOLD_PERCENT = 95;

/**
 * evaluateCoverage returns `{ passed, message }` for a parsed coverage summary. It passes only when
 * `total.lines` has whole, non-negative `covered` and positive `total` counts and
 * covered * 100 > THRESHOLD_PERCENT * total. Every failure message says how to fix it.
 */
export function evaluateCoverage(summary) {
  const lines = summary?.total?.lines;
  const { covered, total } = lines ?? {};
  if (
    !Number.isSafeInteger(covered) ||
    !Number.isSafeInteger(total) ||
    covered < 0 ||
    covered > total
  ) {
    return {
      passed: false,
      message:
        'coverage-check: the summary has no valid total.lines counts. Run `make test-unit` to regenerate it.',
    };
  }
  if (total === 0) {
    return {
      passed: false,
      message:
        'coverage-check: no authored lines under src/ were measured. Check the coverage include list in vite.config.ts.',
    };
  }
  const ratio = `${covered}/${total} lines`;
  if (covered * 100 > THRESHOLD_PERCENT * total) {
    return {
      passed: true,
      message: `coverage-check: ${ratio} covered, above ${THRESHOLD_PERCENT}%.`,
    };
  }
  return {
    passed: false,
    message: `coverage-check: ${ratio} covered, which is not above ${THRESHOLD_PERCENT}%. Add unit tests for the uncovered lines listed by \`make test-unit\`; never add a coverage exclusion.`,
  };
}

/**
 * checkCoverageFile reads and evaluates the summary at `path`. A missing or unparsable file is a
 * failure with a fix-it message, never an exception.
 */
export async function checkCoverageFile(path) {
  let text;
  try {
    text = await readFile(path, 'utf8');
  } catch {
    return {
      passed: false,
      message: `coverage-check: ${path} is missing. Run \`make test-unit\` first.`,
    };
  }
  try {
    return evaluateCoverage(JSON.parse(text));
  } catch {
    return {
      passed: false,
      message: `coverage-check: ${path} is not valid JSON. Run \`make test-unit\` to regenerate it.`,
    };
  }
}

/** main checks the summary named by the first argument (or the default) and sets the exit code. */
async function main() {
  const result = await checkCoverageFile(process.argv[2] ?? DEFAULT_SUMMARY_PATH);
  (result.passed ? console.log : console.error)(result.message);
  process.exitCode = result.passed ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}
