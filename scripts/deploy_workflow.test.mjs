// I-INF-06: the structure of .github/workflows/deploy.yml and its call of ci.yml (LLD 9.2, 9.3,
// decision 0002), checked statically, and the gate step's script run with the secrets set or not.
// Nothing here talks to GitHub or AWS.
import { execFile } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const run = promisify(execFile);
const ROOT = join(import.meta.dirname, '..');
const NOTICE = '::notice::Deploy inactive: AWS_ROLE_TO_ASSUME and HOSTED_ZONE_ID are not set';
const ACTIVE = "needs.gate.outputs.active == 'true'";
const PINNED = /^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/;

let deployText;
let deploy;
let ciText;
let ci;
let root;
let count = 0;

beforeAll(async () => {
  deployText = await readFile(join(ROOT, '.github/workflows/deploy.yml'), 'utf8');
  deploy = parse(deployText);
  ciText = await readFile(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  ci = parse(ciText);
  root = await mkdtemp(join(tmpdir(), 'deploy-gate-'));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

/** steps returns the steps of the deploy workflow's job `name`. */
function steps(name) {
  return deploy.jobs[name].steps;
}

/** stepIndex returns the index of the first deploy step whose `run` matches `pattern`. */
function stepIndex(pattern) {
  const index = steps('deploy').findIndex((step) => pattern.test(step.run ?? ''));
  expect(index, `no deploy step matches ${pattern}`).toBeGreaterThanOrEqual(0);
  return index;
}

/** usesOf returns every `uses` reference of a parsed workflow: job-level and step-level. */
function usesOf(workflow) {
  return Object.values(workflow.jobs).flatMap((job) => [
    ...(job.uses ? [job.uses] : []),
    ...(job.steps ?? []).flatMap((step) => (step.uses ? [step.uses] : [])),
  ]);
}

/**
 * runGate runs the gate step's script with the given secret values on `ref` (main by default); it
 * returns the step output and the notice.
 */
async function runGate(role, zone, ref = 'refs/heads/main') {
  const step = steps('gate').find((each) => each.id === 'secrets');
  count += 1;
  const output = join(root, `output-${count}`);
  const env = {
    PATH: process.env.PATH,
    DEPLOY_REF: ref,
    AWS_ROLE_TO_ASSUME: role,
    HOSTED_ZONE_ID: zone,
    GITHUB_OUTPUT: output,
  };
  const { stdout } = await run('bash', ['-e', '-c', step.run], { env });
  return { output: (await readFile(output, 'utf8')).trim(), stdout };
}

/**
 * runStep runs the deploy step whose script matches `pattern` with fake commands first on the PATH;
 * each fake is a shell script body that sees its arguments as "$@" and logs them. `aws` and
 * `terraform` always fail closed (FAIL_CLOSED) unless the test names its own fake, and no AWS
 * configuration, credentials or instance metadata are reachable, so a step can never reach AWS. It
 * resolves to the exit code, the output, the fakes' calls (one line each) and the GITHUB_ENV file.
 */
async function runStep(pattern, ownFakes, env = {}) {
  const fakes = { aws: FAIL_CLOSED, terraform: FAIL_CLOSED, ...ownFakes };
  count += 1;
  const dir = join(root, `step-${count}`);
  await mkdir(dir);
  const calls = join(dir, 'calls');
  const githubEnv = join(dir, 'github-env');
  await writeFile(calls, '');
  await writeFile(githubEnv, '');
  for (const [name, body] of Object.entries(fakes)) {
    await writeFile(
      join(dir, name),
      `#!/usr/bin/env bash\necho "${name} $*" >> "${calls}"\n${body}\n`,
    );
    await chmod(join(dir, name), 0o755);
  }
  const options = {
    env: {
      PATH: `${dir}:${process.env.PATH}`,
      GITHUB_ENV: githubEnv,
      ...deploy.env,
      ...env,
      AWS_CONFIG_FILE: '/dev/null',
      AWS_SHARED_CREDENTIALS_FILE: '/dev/null',
      AWS_EC2_METADATA_DISABLED: 'true',
    },
  };
  const script = steps('deploy')[stepIndex(pattern)].run;
  let result;
  try {
    result = { code: 0, ...(await run('bash', ['-c', script], options)) };
  } catch (caught) {
    const error = /** @type {{ code: number, stdout: string, stderr: string }} */ (caught);
    result = { code: error.code, stdout: error.stdout, stderr: error.stderr };
  }
  return {
    ...result,
    calls: (await readFile(calls, 'utf8')).trim().split('\n').filter(Boolean),
    githubEnv: await readFile(githubEnv, 'utf8'),
  };
}

/** FAIL_CLOSED is the default `aws` and `terraform` of runStep: any call a test did not expect fails. */
const FAIL_CLOSED = 'echo "unexpected $0 $*" >&2; exit 97';

/** fakeAws answers head-bucket with `head` ('ok', '404' or '403') and every other call with success. */
function fakeAws(head) {
  const errors = {
    404: 'An error occurred (404) when calling the HeadBucket operation: Not Found',
    403: 'An error occurred (403) when calling the HeadBucket operation: Forbidden',
  };
  const answer = head === 'ok' ? 'exit 0' : `echo "${errors[head]}" >&2; exit 254`;
  return { aws: `if [ "$2" = head-bucket ]; then ${answer}; fi` };
}

const PUTS = ['put-public-access-block', 'put-bucket-versioning', 'put-bucket-encryption'];

describe('deploy.yml triggers and concurrency', () => {
  it('runs on push to main and manual dispatch only, never on a pull request', () => {
    expect(Object.keys(deploy.on).sort()).toEqual(['push', 'workflow_dispatch']);
    expect(deploy.on.push).toEqual({ branches: ['main'] });
    expect(deployText).not.toMatch(/pull_request/);
  });

  it('runs one deploy at a time per ref and never cancels one in progress', () => {
    expect(deploy.concurrency).toEqual({
      group: 'bond-screener-web-deploy-${{ github.ref }}',
      'cancel-in-progress': false,
    });
    for (const job of Object.values(deploy.jobs)) {
      expect(job.concurrency).toBeUndefined();
    }
  });

  it('pins every action by full commit SHA in deploy.yml and ci.yml', () => {
    const external = [...usesOf(deploy), ...usesOf(ci)].filter((uses) => !uses.startsWith('./'));
    expect(external.length).toBeGreaterThan(0);
    for (const uses of external) {
      expect(uses).toMatch(PINNED);
    }
  });
});

describe('the gate', () => {
  it('is the first job, with no environment and no permissions, and reads the ref and both secrets', () => {
    const gate = deploy.jobs.gate;
    expect(gate.needs).toBeUndefined();
    expect(gate.environment).toBeUndefined();
    expect(gate.permissions).toEqual({});
    expect(gate.outputs).toEqual({ active: '${{ steps.secrets.outputs.active }}' });
    const step = steps('gate').find((each) => each.id === 'secrets');
    expect(step.env).toEqual({
      DEPLOY_REF: '${{ github.ref }}',
      AWS_ROLE_TO_ASSUME: '${{ secrets.AWS_ROLE_TO_ASSUME }}',
      HOSTED_ZONE_ID: '${{ secrets.HOSTED_ZONE_ID }}',
    });
  });

  it.each([
    ['another branch', 'refs/heads/feature'],
    ['a tag', 'refs/tags/v1.0.0'],
    ['a pull request ref', 'refs/pull/1/merge'],
    ['a branch whose name only starts with main', 'refs/heads/main-old'],
  ])('on %s it stays inactive with both secrets set and writes the notice', async (_name, ref) => {
    const { output, stdout } = await runGate('role', 'Z0123456789ABC', ref);
    expect(output).toBe('active=false');
    expect(stdout.trim()).toBe(
      `::notice::Deploy inactive: deploys run only from refs/heads/main, not ${ref}`,
    );
  });

  it('is active on main when both secrets are set', async () => {
    const { output, stdout } = await runGate('role', 'Z0123456789ABC');
    expect(output).toBe('active=true');
    expect(stdout).not.toContain('::notice::');
  });

  it.each([
    ['neither secret', '', ''],
    ['only AWS_ROLE_TO_ASSUME', 'role', ''],
    ['only HOSTED_ZONE_ID', '', 'Z0123456789ABC'],
  ])('with %s set it writes the notice and succeeds inactive', async (_name, role, zone) => {
    const { output, stdout } = await runGate(role, zone);
    expect(output).toBe('active=false');
    expect(stdout.trim()).toBe(NOTICE);
  });
});

describe('the jobs after the gate', () => {
  it('are checks, deploy and smoke, each needing the gate and running only when it is active', () => {
    expect(Object.keys(deploy.jobs)).toEqual(['gate', 'checks', 'deploy', 'smoke']);
    for (const name of ['checks', 'deploy', 'smoke']) {
      expect(deploy.jobs[name].needs).toContain('gate');
      expect(deploy.jobs[name].if).toBe(ACTIVE);
    }
    expect(deploy.jobs.deploy.needs).toEqual(['gate', 'checks']);
    expect(deploy.jobs.smoke.needs).toEqual(['gate', 'deploy']);
  });

  it('rerun ci.yml on the commit and keep its dist/ for the deploy', () => {
    const checks = deploy.jobs.checks;
    expect(checks.uses).toBe('./.github/workflows/ci.yml');
    expect(checks.with).toEqual({ upload_dist: true });
    expect(checks.secrets).toBeUndefined();
    expect(checks.permissions).toEqual({ contents: 'read' });
    const download = steps('deploy').find((step) =>
      step.uses?.startsWith('actions/download-artifact@'),
    );
    expect(download.with).toEqual({ name: 'site-dist', path: 'dist' });
  });

  it('give only the deploy job the prod environment and an OIDC token', () => {
    expect(deploy.permissions).toEqual({ contents: 'read' });
    expect(deploy.jobs.deploy.environment).toBe('prod');
    expect(deploy.jobs.deploy.permissions).toEqual({ contents: 'read', 'id-token': 'write' });
    for (const name of ['gate', 'checks', 'smoke']) {
      expect(deploy.jobs[name].environment).toBeUndefined();
      expect(JSON.stringify(deploy.jobs[name].permissions ?? {})).not.toContain('id-token');
    }
  });

  it('read the secrets only in the gate and the deploy job', () => {
    for (const name of ['checks', 'smoke']) {
      expect(JSON.stringify(deploy.jobs[name])).not.toContain('secrets.');
    }
  });

  it('run S-WEB-01 in the smoke job after the deploy', () => {
    expect(
      steps('smoke')
        .map((step) => step.run)
        .filter(Boolean),
    ).toEqual(['bash scripts/smoke.sh "$SITE_URL"']);
    expect(deploy.env.SITE_URL).toBe('https://bonds.kagent.app');
  });
});

describe('the deploy steps', () => {
  it('assume the role by OIDC in the Terraform region before any AWS call, with the account masked', () => {
    const steps_ = steps('deploy');
    const credentials = steps_.findIndex((step) =>
      step.uses?.startsWith('aws-actions/configure-aws-credentials@'),
    );
    expect(steps_[credentials].with).toEqual({
      'role-to-assume': '${{ secrets.AWS_ROLE_TO_ASSUME }}',
      'aws-region': '${{ env.TF_VAR_aws_region }}',
      'mask-aws-account-id': true,
    });
    const firstAws = steps_.findIndex((step) => /\baws /.test(step.run ?? ''));
    expect(credentials).toBeLessThan(firstAws);
    expect(steps_[stepIndex(/get-caller-identity/)].run).toContain('::add-mask::$account');
  });

  it('verify the public kagent.app zone, then create the state bucket, then apply', () => {
    const zone = stepIndex(/route53 get-hosted-zone/);
    expect(steps('deploy')[zone].run).toContain(
      '.HostedZone.Name == "kagent.app." and .HostedZone.Config.PrivateZone == false',
    );
    const bucket = stepIndex(/s3api create-bucket/);
    const bucketRun = steps('deploy')[bucket].run;
    for (const setting of [
      'put-public-access-block',
      'put-bucket-versioning',
      'put-bucket-encryption',
      'AES256',
    ]) {
      expect(bucketRun).toContain(setting);
    }
    expect(zone).toBeLessThan(bucket);
    expect(bucket).toBeLessThan(stepIndex(/terraform -chdir=infra\/application apply/));
  });

  it("check the state bucket and enforce its settings only on the deployment account's bucket", () => {
    const bucketRun = steps('deploy')[stepIndex(/s3api create-bucket/)].run;
    const calls = bucketRun.split('\n').filter((line) => /aws s3api (head-bucket|put-)/.test(line));
    expect(calls).toHaveLength(4);
    for (const line of calls) {
      expect(line).toContain('--expected-bucket-owner "$ACCOUNT_ID"');
    }
  });

  it.each([
    ['an existing bucket', 'ok', false],
    ['a missing bucket, after creating it', '404', true],
  ])('apply the bucket settings on %s', async (_name, head, created) => {
    const result = await runStep(/s3api create-bucket/, fakeAws(head), { ACCOUNT_ID: '111' });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    const verbs = result.calls.map((call) => call.split(' ')[2]);
    expect(verbs.includes('create-bucket')).toBe(created);
    expect(verbs.slice(-3)).toEqual(PUTS);
  });

  it('stop on a bucket it cannot read, printing the reason and changing nothing', async () => {
    const result = await runStep(/s3api create-bucket/, fakeAws('403'), { ACCOUNT_ID: '111' });
    expect(result.code).toBe(1);
    expect(result.stdout).toContain('::error::The state bucket is inaccessible');
    expect(result.stdout).toContain('(403) when calling the HeadBucket operation: Forbidden');
    expect(result.calls.map((call) => call.split(' ')[2])).toEqual(['head-bucket']);
  });

  it('fail closed when a step calls aws that the test did not fake', async () => {
    const result = await runStep(/get-caller-identity/, {});
    expect(result.code).toBe(97);
    expect(result.stderr).toContain('unexpected');
    expect(result.stderr).toContain('aws sts get-caller-identity');
  });

  it('initialise the backend in the same region as var.aws_region and apply with the zone secret', () => {
    expect(deploy.env.TF_VAR_aws_region).toBe('ap-south-1');
    expect(deploy.env.STATE_BUCKET).toBe('bond-screener-web-terraform-state');
    expect(deploy.jobs.deploy.env).toEqual({
      TF_VAR_hosted_zone_id: '${{ secrets.HOSTED_ZONE_ID }}',
    });
    const apply = steps('deploy')[stepIndex(/terraform -chdir=infra\/application init/)].run;
    expect(apply).toContain('"-backend-config=region=$TF_VAR_aws_region"');
    expect(apply).toContain('-lockfile=readonly');
    expect(apply).toMatch(/apply -input=false -auto-approve/);
  });

  it('record the bucket and distribution from the Terraform outputs', async () => {
    const outputs = 'if [ "$2" = output ]; then echo "value-of-$4"; fi';
    const result = await runStep(/infra\/application init/, { terraform: outputs });
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(result.githubEnv).toBe(
      'SITE_BUCKET=value-of-site_bucket_name\nDISTRIBUTION_ID=value-of-distribution_id\n',
    );
  });

  it.each(['site_bucket_name', 'distribution_id'])(
    'fail the step when the %s output cannot be read, recording nothing',
    async (name) => {
      const failing = `if [ "$4" = ${name} ]; then echo "No outputs found" >&2; exit 1; fi; echo value`;
      const result = await runStep(/infra\/application init/, { terraform: failing });
      expect(result.code).not.toBe(0);
      expect(result.githubEnv).toBe('');
    },
  );

  it('upload the hashed assets immutable without deleting, then the fonts, then index.html last with no-cache', () => {
    const steps_ = steps('deploy');
    const assets = stepIndex(/dist\/assets/);
    const fonts = stepIndex(/dist\/fonts/);
    const index = stepIndex(/dist\/index\.html/);
    expect(steps_[assets].run).toContain('--cache-control "public, max-age=31536000, immutable"');
    expect(steps_[fonts].run).toContain('--cache-control "no-cache"');
    expect(steps_[index].run).toContain('--cache-control "no-cache"');
    expect(steps_.map((step) => step.run ?? '').join('\n')).not.toContain('--delete');
    const uploads = steps_.flatMap((step, at) =>
      /aws s3 (sync|cp)/.test(step.run ?? '') ? [at] : [],
    );
    expect(uploads).toEqual([assets, fonts, index]);
  });

  it('invalidate / and /index.html after the upload and wait for it', () => {
    const invalidate = stepIndex(/create-invalidation/);
    expect(invalidate).toBeGreaterThan(stepIndex(/dist\/index\.html/));
    const text = steps('deploy')[invalidate].run;
    expect(text).toContain('--paths / /index.html');
    expect(text).toContain('wait invalidation-completed');
  });

  it('have no other file to upload: the build holds only index.html, assets/ and public/fonts/', async () => {
    expect(await readdir(join(ROOT, 'public'))).toEqual(['fonts']);
  });
});

describe('ci.yml', () => {
  it('still runs on every pull request and push to main, and is callable with upload_dist off by default', () => {
    expect(ci.on.pull_request).toBeDefined();
    expect(ci.on.push).toEqual({ branches: ['main'] });
    expect(ci.on.workflow_call.inputs.upload_dist).toMatchObject({
      type: 'boolean',
      default: false,
    });
    expect(ci.jobs['ci-passed'].name).toBe('ci passed');
  });

  it('has no credentials, secrets or id-token permission', () => {
    expect(ci.permissions).toEqual({ contents: 'read' });
    expect(ciText).not.toMatch(/id-token|secrets\.|aws-actions|smoke\.sh/);
  });

  it('uploads dist/ only when the deploy workflow asks', () => {
    const upload = ci.jobs.build.steps.find((step) =>
      step.uses?.startsWith('actions/upload-artifact@'),
    );
    expect(upload.if).toBe('inputs.upload_dist');
    expect(upload.with).toMatchObject({
      name: 'site-dist',
      path: 'dist/',
      'if-no-files-found': 'error',
    });
  });

  it('puts a called run in a concurrency group named after the caller', () => {
    expect(ci.concurrency.group).toContain('${{ github.workflow }}');
  });
});
