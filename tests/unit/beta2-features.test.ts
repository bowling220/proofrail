import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildEvidenceReport } from '../../src/evidence/report.js';
import { renderSarifReport } from '../../src/evidence/sarif.js';
import {
  installPreCommitHook,
  PROOFRAIL_HOOK_MARKER,
  uninstallPreCommitHook,
} from '../../src/git/hooks.js';
import { getDefaultConfig } from '../../src/policies/config.js';
import { renderQuietSummary } from '../../src/ui/terminal.js';

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'proofrail-beta2-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('0.1.0-beta.2: SARIF 2.1.0, Git pre-commit hooks, and --quiet mode', () => {
  it('renders valid SARIF 2.1.0 JSON with rules and results', () => {
    const report = buildEvidenceReport({
      git: {
        isGitRepo: true,
        repoRoot: '/repo',
        branch: 'main',
        detachedHead: false,
        isEmptyRepo: false,
        commitHash: 'abc1234',
        shortCommitHash: 'abc1234',
        scope: 'working-tree',
        changedFiles: [],
        totalAdditions: 0,
        totalDeletions: 0,
        warnings: [],
      },
      project: {
        rootDir: '/repo',
        name: 'demo',
        adapterId: 'js-ts',
        supportTier: 'supported',
        projectType: 'TypeScript',
        language: 'TypeScript',
        packageManager: 'npm',
        hasPackageJson: true,
        hasNodeModules: true,
        scripts: {},
        workspaces: [],
        tooling: {
          testFrameworks: [],
          typeCheckers: [],
          linters: [],
          formatters: [],
          buildTools: [],
          securityTools: [],
        },
        warnings: [],
      },
      changedFiles: [],
      testPlan: {
        relatedTestFiles: [],
        potentiallyUntestedFiles: [],
        strategy: 'none',
        rationale: 'test',
        recommendedChecks: [],
        confidence: 'low',
        notes: [],
      },
      riskFindings: [
        {
          id: 'risk-auth',
          category: 'authentication',
          severity: 'high',
          title: 'Auth modified',
          explanation: 'Auth file changed',
          files: ['src/auth/login.ts'],
          evidenceType: 'heuristic',
        },
      ],
      securityFindings: [
        {
          id: 'sec-1',
          ruleId: 'secret-generic',
          severity: 'critical',
          title: 'Hardcoded token',
          explanation: 'Heuristic match',
          file: 'src/auth/login.ts',
          line: 12,
          redactedMatch: 'tok_...[REDACTED]',
          evidenceType: 'heuristic',
          recommendation: 'Remove secret',
        },
      ],
      checks: [
        {
          id: 'tests:test',
          name: 'Test suite',
          category: 'tests',
          displayCommand: 'npm run test',
          status: 'failed',
          exitCode: 1,
          durationMs: 420,
          stdout: '',
          stderr: 'AssertionError',
          reason: 'Exited with code 1.',
          startedAt: new Date().toISOString(),
          finishedAt: new Date().toISOString(),
        },
      ],
      skippedChecks: [],
      policyViolations: [],
      warnings: [],
      config: getDefaultConfig(),
    });

    const sarif = JSON.parse(renderSarifReport(report)) as {
      version: string;
      runs: Array<{ tool: { driver: { name: string; rules: unknown[] } }; results: unknown[] }>;
    };

    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs[0]?.tool.driver.name).toBe('Proofrail');
    expect(sarif.runs[0]?.results).toHaveLength(3);

    const quiet = renderQuietSummary(report);
    expect(quiet).toContain('[FAILED]');
    expect(quiet).toContain('0 pass, 1 fail');
    expect(quiet).toContain('1 sec');
  });

  it('installs and uninstalls pre-commit hooks safely without clobbering user hooks', () => {
    const dir = createTempDir();

    // Fails cleanly outside a Git repo
    expect(installPreCommitHook(dir).ok).toBe(false);

    // Create .git/hooks
    mkdirSync(join(dir, '.git', 'hooks'), { recursive: true });
    const hookPath = join(dir, '.git', 'hooks', 'pre-commit');

    // Existing custom hook is protected
    writeFileSync(hookPath, '#!/bin/sh\necho custom hook\n');
    expect(installPreCommitHook(dir).ok).toBe(false);
    expect(uninstallPreCommitHook(dir).ok).toBe(false);

    // --force overwrites, then uninstall removes cleanly
    const installed = installPreCommitHook(dir, { force: true });
    expect(installed.ok).toBe(true);
    expect(readFileSync(hookPath, 'utf8')).toContain(PROOFRAIL_HOOK_MARKER);

    const removed = uninstallPreCommitHook(dir);
    expect(removed.ok).toBe(true);
  });
});
