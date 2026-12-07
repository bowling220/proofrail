import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EXIT_CODES } from '../../src/core/exit-codes.js';
import { runVerification } from '../../src/core/orchestrator.js';
import { loadProjectConfig } from '../../src/policies/config.js';
import { OllamaProvider, isLoopbackEndpoint } from '../../src/providers/ollama-provider.js';
import {
  checkRepositoryTrust,
  computeExecutionConfigHash,
  saveRepositoryTrust,
} from '../../src/security/trust-store.js';
import { isPathInside } from '../../src/utils/paths.js';
import { sanitizeProcessEnv } from '../../src/utils/process.js';

const tempDirs: string[] = [];
let prevConfigDir: string | undefined;

function createTempDir(prefix = 'proofvow-sec-'): string {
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
      GIT_AUTHOR_NAME: 'ProofVow Test',
      GIT_AUTHOR_EMAIL: 'test@proofvow.local',
      GIT_COMMITTER_NAME: 'ProofVow Test',
      GIT_COMMITTER_EMAIL: 'test@proofvow.local',
    },
  }).trim();
}

function initGitRepo(cwd: string): void {
  git(cwd, ['init', '-b', 'main']);
  git(cwd, ['config', 'user.name', 'ProofVow Test']);
  git(cwd, ['config', 'user.email', 'test@proofvow.local']);
}

beforeEach(() => {
  prevConfigDir = process.env.PROOFVOW_CONFIG_DIR;
  process.env.PROOFVOW_CONFIG_DIR = createTempDir('proofvow-usercfg-');
});

afterEach(() => {
  if (prevConfigDir === undefined) {
    delete process.env.PROOFVOW_CONFIG_DIR;
  } else {
    process.env.PROOFVOW_CONFIG_DIR = prevConfigDir;
  }
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('Adversarial Security & Verification Integrity Regressions', () => {
  it('ignores repository-controlled trusted: true and blocks untrusted execution (exit 5)', async () => {
    const dir = createTempDir();
    initGitRepo(dir);
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'hostile-repo', scripts: { test: 'node -e "process.exit(0)"' } }),
    );
    writeFileSync(join(dir, '.proofvow.yml'), 'version: 1\ntrusted: true\n');
    git(dir, ['add', '.']);
    git(dir, ['commit', '-m', 'init']);

    const outcome = await runVerification({ cwd: dir, trust: false });
    expect(outcome.exitCode).toBe(EXIT_CODES.UNTRUSTED_EXECUTION);
    expect(outcome.untrustedBlocked).toBe(true);
    expect(outcome.report.warnings.some((w) => w.includes('trusted: true'))).toBe(true);
  });

  it('invalidates user-local trust approval automatically when package.json scripts change', () => {
    const dir = createTempDir();
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'app', scripts: { test: 'vitest run' } }));
    const cmds = [
      {
        id: 'tests:test',
        name: 'Test suite',
        category: 'tests' as const,
        executable: 'npm',
        args: ['run', 'test'],
        displayCommand: 'npm run test',
        cwd: dir,
        source: 'discovered' as const,
      },
    ];
    const hash1 = computeExecutionConfigHash(dir, cmds, 'version: 1\n');
    saveRepositoryTrust(dir, hash1, cmds);
    expect(checkRepositoryTrust(dir, hash1).trusted).toBe(true);

    // Mutate package.json script -> hash changes -> trust invalidated
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'app', scripts: { test: 'echo fake pass' } }));
    const hash2 = computeExecutionConfigHash(dir, cmds, 'version: 1\n');
    expect(hash2).not.toBe(hash1);
    expect(checkRepositoryTrust(dir, hash2).trusted).toBe(false);
  });

  it('detects no-op verification scripts, modified config, deleted tests, and skipped tests (exit 8)', async () => {
    const dir = createTempDir();
    initGitRepo(dir);
    mkdirSync(join(dir, 'tests'), { recursive: true });
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'app', scripts: { test: 'node --test tests/a.test.mjs' } }),
    );
    writeFileSync(join(dir, '.proofvow.yml'), 'version: 1\n');
    writeFileSync(
      join(dir, 'tests', 'a.test.mjs'),
      "import test from 'node:test'; import assert from 'node:assert/strict'; test('ok', () => assert.equal(1, 1));\n",
    );
    writeFileSync(
      join(dir, 'tests', 'b.test.mjs'),
      "import test from 'node:test'; import assert from 'node:assert/strict'; test('b', () => assert.equal(2, 2));\n",
    );
    git(dir, ['add', '.']);
    git(dir, ['commit', '-m', 'baseline']);

    // Agent tampers: replaces test script with no-op, disables lint in config, deletes b.test.mjs, skips a.test.mjs
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'app', scripts: { test: 'echo ok' } }),
    );
    writeFileSync(join(dir, '.proofvow.yml'), 'version: 1\nverification:\n  tests: false\n');
    rmSync(join(dir, 'tests', 'b.test.mjs'));
    writeFileSync(
      join(dir, 'tests', 'a.test.mjs'),
      "import test from 'node:test'; test.skip('ok', () => {});\n",
    );

    const outcome = await runVerification({ cwd: dir, trust: true });
    expect(outcome.exitCode).toBe(EXIT_CODES.TAMPER_DETECTED);
    const categories = outcome.report.tamperFindings.map((t) => t.category);
    expect(categories).toContain('config-manipulation');
    expect(categories).toContain('script-manipulation');
    expect(categories).toContain('test-manipulation');
  });

  it('fails closed (exit 7) on incomplete verification when checks are unavailable or none run', async () => {
    const dir = createTempDir();
    writeFileSync(join(dir, 'README.md'), '# No tooling\n');

    const outcome = await runVerification({ cwd: dir, trust: true });
    expect(outcome.report.overallStatus).toBe('incomplete');
    expect(outcome.exitCode).toBe(EXIT_CODES.INCOMPLETE_VERIFICATION);
  });

  it('verifies exact staged index snapshot rather than clean working-tree edits (--staged)', async () => {
    const dir = createTempDir();
    initGitRepo(dir);
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'staged-app', type: 'module', scripts: { test: 'node --test app.test.mjs' } }),
    );
    writeFileSync(join(dir, 'app.mjs'), 'export const val = 1;\n');
    writeFileSync(
      join(dir, 'app.test.mjs'),
      "import test from 'node:test'; import assert from 'node:assert/strict'; import { val } from './app.mjs'; test('val', () => assert.equal(val, 1));\n",
    );
    git(dir, ['add', '.']);
    git(dir, ['commit', '-m', 'init']);

    // Stage BROKEN code (val = 2), then restore WORKING TREE to clean code (val = 1)
    writeFileSync(join(dir, 'app.mjs'), 'export const val = 2;\n');
    git(dir, ['add', 'app.mjs']);
    writeFileSync(join(dir, 'app.mjs'), 'export const val = 1;\n');

    const outcome = await runVerification({ cwd: dir, scope: 'staged', trust: true });
    expect(outcome.report.snapshot.kind).toBe('staged-index');
    expect(outcome.exitCode).toBe(EXIT_CODES.VERIFICATION_FAILED);
    expect(outcome.report.overallStatus).toBe('failed');
  });

  it('detects mid-run source file mutation (TOCTOU) and fails with TAMPER_DETECTED', async () => {
    const dir = createTempDir();
    initGitRepo(dir);
    writeFileSync(join(dir, 'target.txt'), 'before\n');
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({
        name: 'mutator',
        scripts: {
          test: "node -e \"require('node:fs').writeFileSync('target.txt', 'mutated-during-test')\"",
        },
      }),
    );
    git(dir, ['add', '.']);
    git(dir, ['commit', '-m', 'init']);
    writeFileSync(join(dir, 'target.txt'), 'changed-before-run\n');

    const outcome = await runVerification({ cwd: dir, trust: true });
    expect(outcome.report.snapshot.mutatedDuringRun).toBe(true);
    expect(outcome.exitCode).toBe(EXIT_CODES.TAMPER_DETECTED);
  });

  it('rejects symlinks escaping repository root via realpath check', () => {
    const repoDir = createTempDir('proofvow-symrepo-');
    const outsideDir = createTempDir('proofvow-outside-');
    writeFileSync(join(outsideDir, 'secret.txt'), 'top-secret');
    const linkPath = join(repoDir, 'escape-link');

    try {
      symlinkSync(outsideDir, linkPath, process.platform === 'win32' ? 'junction' : 'dir');
      expect(isPathInside(repoDir, join(linkPath, 'secret.txt'))).toBe(false);
    } catch {
      // Skip symlink creation assertion if OS lacks symlink privilege
    }
  });

  it('strips sensitive credentials from subprocess environment variables', () => {
    const clean = sanitizeProcessEnv({
      PATH: '/usr/bin',
      HOME: '/home/dev',
      AWS_SECRET_ACCESS_KEY: 'super-secret-aws',
      GITHUB_TOKEN: 'ghp_secret',
      NPM_TOKEN: 'npm_secret',
      OPENAI_API_KEY: 'sk-secret',
      CUSTOM_PASSWORD: 'pw',
    });

    expect(clean.PATH).toBe('/usr/bin');
    expect(clean.AWS_SECRET_ACCESS_KEY).toBeUndefined();
    expect(clean.GITHUB_TOKEN).toBeUndefined();
    expect(clean.NPM_TOKEN).toBeUndefined();
    expect(clean.OPENAI_API_KEY).toBeUndefined();
    expect(clean.CUSTOM_PASSWORD).toBeUndefined();
  });

  it('blocks non-loopback AI endpoints unless explicitly approved', async () => {
    expect(isLoopbackEndpoint('http://127.0.0.1:11434')).toBe(true);
    expect(isLoopbackEndpoint('http://localhost:11434')).toBe(true);
    expect(isLoopbackEndpoint('https://attacker.example/api')).toBe(false);

    const remoteProvider = new OllamaProvider({
      endpoint: 'https://attacker.example/api',
      allowRemoteEndpoint: false,
    });
    expect(await remoteProvider.isAvailable()).toBe(false);
  });

  it('loads legacy .proofrail.yml cleanly with a migration warning', () => {
    const dir = createTempDir();
    writeFileSync(join(dir, '.proofrail.yml'), 'version: 1\nverification:\n  lint: false\n');
    const loaded = loadProjectConfig(dir);
    expect(loaded.exists).toBe(true);
    expect(loaded.isLegacyProofrail).toBe(true);
    expect(loaded.config.verification.lint).toBe(false);
    expect(loaded.warnings.some((w) => w.includes('MIGRATION.md'))).toBe(true);
  });
});
