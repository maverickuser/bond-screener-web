// The output guard of `make check-infra` (LLD 8): scripts/check_infra_outputs.sh fails when a
// Terraform output references the origin secret, and passes the real infra/application.
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const run = promisify(execFile);
const SCRIPT = join(import.meta.dirname, 'check_infra_outputs.sh');
const ROOT = join(import.meta.dirname, '..');

const SAFE_OUTPUT = `output "distribution_id" {
  description = "Distribution."
  value       = aws_cloudfront_distribution.site.id
}
`;
const DATA_SOURCE = `data "aws_ssm_parameter" "screener_origin_secret" {
  name = var.screener_origin_secret_parameter
}

locals {
  screener_origin_secret = sensitive(data.aws_ssm_parameter.screener_origin_secret.value)
}
`;

let root;
let count = 0;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'infra-outputs-'));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

/** guard writes `files` into a new Terraform root and runs the guard; it resolves to the exit code and stderr. */
async function guard(files) {
  count += 1;
  const dir = join(root, `root-${count}`);
  for (const [path, contents] of Object.entries(files)) {
    await mkdir(join(dir, path, '..'), { recursive: true });
    await writeFile(join(dir, path), contents);
  }
  try {
    await run('bash', [SCRIPT, dir]);
    return { code: 0, stderr: '' };
  } catch (caught) {
    const error = /** @type {{ code: number, stdout: string, stderr: string }} */ (caught);
    return { code: error.code, stderr: error.stderr };
  }
}

describe('scripts/check_infra_outputs.sh', () => {
  it('passes the real infra/application', async () => {
    await expect(run('bash', [SCRIPT, join(ROOT, 'infra/application')])).resolves.toBeDefined();
  });

  it('passes outputs that do not reference the secret, with the secret used outside them', async () => {
    expect((await guard({ 'outputs.tf': SAFE_OUTPUT, 'screener.tf': DATA_SOURCE })).code).toBe(0);
  });

  it.each([
    ['the local', 'local.screener_origin_secret'],
    ['the data source', 'data.aws_ssm_parameter.screener_origin_secret.value'],
    [
      'nonsensitive() of the data source',
      'nonsensitive(data.aws_ssm_parameter.screener_origin_secret.value)',
    ],
  ])('fails an output whose value is %s', async (_name, value) => {
    const bad = `output "leak" {\n  value = ${value}\n}\n`;
    const result = await guard({ 'outputs.tf': SAFE_OUTPUT + bad, 'screener.tf': DATA_SOURCE });
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('no output may be derived from it');
  });

  it('fails a reference on a later line of a multi-line output in another file', async () => {
    const bad = `output "origins" {\n  value = {\n    header = {\n      v = local.screener_origin_secret\n    }\n  }\n  sensitive = true\n}\n`;
    expect((await guard({ 'outputs.tf': SAFE_OUTPUT, 'other.tf': DATA_SOURCE + bad })).code).toBe(
      1,
    );
  });

  it('checks only output blocks: a reference after an output has closed passes', async () => {
    expect((await guard({ 'main.tf': SAFE_OUTPUT + DATA_SOURCE })).code).toBe(0);
  });

  it('fails a JSON configuration that declares an output naming the secret', async () => {
    const json = JSON.stringify({ output: { leak: { value: '${local.screener_origin_secret}' } } });
    expect((await guard({ 'leak.tf.json': json })).code).toBe(1);
  });

  it('ignores the .terraform directory', async () => {
    const bad = `output "leak" {\n  value = local.screener_origin_secret\n}\n`;
    expect(
      (await guard({ 'outputs.tf': SAFE_OUTPUT, '.terraform/modules/x/main.tf': bad })).code,
    ).toBe(0);
  });

  it('fails when the directory is missing', async () => {
    const result = await guard({});
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('the output guard could not finish');
  });
});
