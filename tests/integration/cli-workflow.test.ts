import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { EXIT_CODES } from '../../src/core/exit-codes.js';
import { runVerification } from '../../src/core/orchestrator.js';
import { inspectGitRepository } from '../../src/git/git-client.js';
import { ConfigValidationError } from '../../src/policies/config.js';

const tempDirs: string[] = [];

function createTempDir(prefix = 'proofrail-int-'): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function git(cwd: string, args: string[]): string {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Proofrail Test',
      GIT_AUTHOR_EMAIL: 'test@proofrail.local',
      GIT_COMMITTER_NAME: 'Proofrail Test',
      GIT_COMMITTER_EMAIL: 'test@proofrail.local',
    },
  }).trim();
}

function initGitRepo(cwd: string): void {
  git(cwd, ['init', '-b', 'main']);
  git(cwd, ['config', 'user.name', 'Proofrail Test']);
  git(cwd, ['config', 'user.email', 'test@proofrail.local']);
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('End-to-end verification and Git repository workflows', () => {
  it('blocks untrusted project configuration with UNTRUSTED_EXECUTION exit code', async () => {
    const dir = createTempDir();
    initGitRepo(dir);
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'untrusted-app', scripts: { test: 'node -e "process.exit(0)"' } }),
    );
    git(dir, ['add', '.']);
    git(dir, ['commit', '-m', 'init']);

    const outcome = await runVerification({ cwd: dir, trust: false });
    expect(outcome.exitCode).toBe(EXIT_CODES.UNTRUSTED_EXECUTION);
    expect(outcome.untrustedBlocked).toBe(true);
    expect(outcome.report.checks).toHaveLength(0);
    expect(outcome.report.overallStatus).toBe('incomplete');
  });

  it('passes cleanly on a healthy trusted repository and saves an evidence report', async () => {
    const dir = createTempDir();
    initGitRepo(dir);
    mkdirSync(join(dir, 'src'), { recursive: true });
    mkdirSync(join(dir, 'tests'), { recursive: true });
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({
        name: 'healthy-app',
        type: 'module',
        scripts: {
          test: 'node --test tests/sum.test.mjs',
          build: 'node -e "console.log(\'built\')"',
        },
      }),
    );
    writeFileSync(join(dir, 'src', 'sum.mjs'), 'export const sum = (a, b) => a + b;\n');
    writeFileSync(
      join(dir, 'tests', 'sum.test.mjs'),
      "import test from 'node:test'; import assert from 'node:assert/strict'; import { sum } from '../src/sum.mjs'; test('sum', () => assert.equal(sum(1, 2), 3));\n",
    );
    writeFileSync(join(dir, '.proofrail.yml'), 'version: 1\ntrusted: true\n');
    git(dir, ['add', '.']);
    git(dir, ['commit', '-m', 'initial']);

    // Modify a source file
    writeFileSync(join(dir, 'src', 'sum.mjs'), 'export const sum = (a, b) => Number(a) + Number(b);\n');

    const outcome = await runVerification({ cwd: dir, trust: true });
    expect(outcome.exitCode).toBe(EXIT_CODES.SUCCESS);
    expect(outcome.report.overallStatus).toBe('passed');
    expect(outcome.report.summary.passed).toBe(2);
    expect(outcome.report.changedFiles.some((f) => f.path === 'src/sum.mjs')).toBe(true);
    expect(outcome.savedReportPath).toBeTruthy();
  });

  it('detects failing tests, policy violations, and redacts secrets on a broken repository', async () => {
    const dir = createTempDir();
    initGitRepo(dir);
    mkdirSync(join(dir, 'src', 'auth'), { recursive: true });
    mkdirSync(join(dir, 'tests'), { recursive: true });

    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({
        name: 'broken-app',
        type: 'module',
        scripts: {
          test: 'node --test tests/auth.test.mjs',
        },
      }),
    );
    writeFileSync(
      join(dir, '.proofrail.yml'),
      `version: 1
trusted: true
policies:
  - name: Auth policy
    paths:
      - "src/auth/**"
    require:
      - tests
    severity: high
`,
    );
    writeFileSync(join(dir, 'src', 'auth', 'login.mjs'), 'export const ok = () => false;\n');
    writeFileSync(
      join(dir, 'tests', 'auth.test.mjs'),
      "import test from 'node:test'; import assert from 'node:assert/strict'; import { ok } from '../src/auth/login.mjs'; test('ok', () => assert.equal(ok(), true));\n",
    );
    git(dir, ['add', '.']);
    git(dir, ['commit', '-m', 'initial']);

    // Introduce a synthetic secret in auth file (assembled dynamically so static scanners don't flag test source)
    const fakeKey = ['sk', 'live', '51BrokenIntegrationSecret12345678'].join('_');
    writeFileSync(
      join(dir, 'src', 'auth', 'login.mjs'),
      `export const key = "${fakeKey}";\nexport const ok = () => false;\n`,
    );

    const outcome = await runVerification({ cwd: dir, trust: true });
    expect(outcome.exitCode).toBe(EXIT_CODES.VERIFICATION_FAILED);
    expect(outcome.report.overallStatus).toBe('failed');
    expect(outcome.report.summary.failed).toBe(1);
    expect(outcome.report.policyViolations).toHaveLength(1);
    expect(outcome.report.securityFindings.length).toBeGreaterThan(0);
    expect(JSON.stringify(outcome.report)).not.toContain(fakeKey);
  });

  it('supports --staged, --base, --dry-run, empty repos, detached HEAD, and non-Git directories', async () => {
    // 1. Non-Git directory
    const nonGitDir = createTempDir('proofrail-nongit-');
    const nonGitState = await inspectGitRepository(nonGitDir);
    expect(nonGitState.isGitRepo).toBe(false);
    expect(nonGitState.warnings.length).toBeGreaterThan(0);

    // 2. Empty Git repo
    const emptyRepo = createTempDir('proofrail-empty-');
    initGitRepo(emptyRepo);
    const emptyState = await inspectGitRepository(emptyRepo);
    expect(emptyState.isGitRepo).toBe(true);
    expect(emptyState.isEmptyRepo).toBe(true);

    // 3. Staged vs unstaged & base branch & detached HEAD
    const repo = createTempDir('proofrail-git-');
    initGitRepo(repo);
    writeFileSync(join(repo, 'a.txt'), 'v1\n');
    writeFileSync(join(repo, 'package.json'), JSON.stringify({ name: 'g', scripts: { test: 'node -e "process.exit(0)"' } }));
    git(repo, ['add', '.']);
    git(repo, ['commit', '-m', 'base commit']);

    git(repo, ['checkout', '-b', 'feature']);
    writeFileSync(join(repo, 'b.txt'), 'feature file\n');
    git(repo, ['add', 'b.txt']);
    git(repo, ['commit', '-m', 'feature commit']);

    // Check --base main
    const baseState = await inspectGitRepository(repo, { baseRef: 'main' });
    expect(baseState.changedFiles.map((f) => f.path)).toEqual(['b.txt']);

    // Check --staged vs unstaged
    writeFileSync(join(repo, 'staged.txt'), 'staged\n');
    writeFileSync(join(repo, 'unstaged.txt'), 'unstaged\n');
    git(repo, ['add', 'staged.txt']);
    const stagedState = await inspectGitRepository(repo, { scope: 'staged' });
    expect(stagedState.changedFiles.map((f) => f.path)).toEqual(['staged.txt']);

    // Dry run succeeds without executing commands even when untrusted
    const dryOutcome = await runVerification({ cwd: repo, dryRun: true });
    expect(dryOutcome.exitCode).toBe(EXIT_CODES.SUCCESS);
    expect(dryOutcome.report.overallStatus).toBe('dry_run');

    // Detached HEAD
    const headHash = git(repo, ['rev-parse', 'HEAD']);
    git(repo, ['checkout', '--detach', headHash]);
    const detachedState = await inspectGitRepository(repo);
    expect(detachedState.detachedHead).toBe(true);
  });

  it('throws ConfigValidationError on malformed .proofrail.yml', async () => {
    const dir = createTempDir();
    writeFileSync(join(dir, '.proofrail.yml'), 'version: 99\nexecution:\n  timeout: -5\n');
    await expect(runVerification({ cwd: dir, dryRun: true })).rejects.toThrow(ConfigValidationError);
  });

  it('runs only affected workspace checks when --affected is enabled in a monorepo', async () => {
    const dir = createTempDir('proofrail-mono-');
    initGitRepo(dir);
    mkdirSync(join(dir, 'packages', 'api'), { recursive: true });
    mkdirSync(join(dir, 'packages', 'web'), { recursive: true });

    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({
        name: 'mono-root',
        workspaces: ['packages/*'],
        scripts: { test: 'node -e "process.exit(1)"' },
      }),
    );
    writeFileSync(
      join(dir, 'packages', 'api', 'package.json'),
      JSON.stringify({
        name: '@mono/api',
        scripts: { test: 'node -e "console.log(\'api ok\')"' },
      }),
    );
    writeFileSync(
      join(dir, 'packages', 'web', 'package.json'),
      JSON.stringify({
        name: '@mono/web',
        scripts: { test: 'node -e "process.exit(1)"' },
      }),
    );
    writeFileSync(join(dir, 'packages', 'api', 'index.js'), 'export const v = 1;\n');
    writeFileSync(join(dir, '.proofrail.yml'), 'version: 1\ntrusted: true\n');
    git(dir, ['add', '.']);
    git(dir, ['commit', '-m', 'init mono']);

    // Modify only packages/api
    writeFileSync(join(dir, 'packages', 'api', 'index.js'), 'export const v = 2;\n');

    const outcome = await runVerification({ cwd: dir, affected: true, trust: true });
    expect(outcome.exitCode).toBe(EXIT_CODES.SUCCESS);
    expect(outcome.report.checks).toHaveLength(1);
    expect(outcome.report.checks[0]?.name).toContain('@mono/api');
  });
});
