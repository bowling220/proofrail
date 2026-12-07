import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildEvidenceReport } from '../../src/evidence/report.js';
import {
  compareReports,
  findRecurringFailures,
  getReportsDir,
  listHistory,
  loadReportById,
  saveEvidenceReport,
} from '../../src/history/history-store.js';
import { getDefaultConfig } from '../../src/policies/config.js';

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'proofrail-history-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

function makeReport(dir: string, checkStatus: 'passed' | 'failed', tsOffsetMs = 0) {
  const report = buildEvidenceReport({
    git: {
      isGitRepo: true,
      repoRoot: dir,
      branch: 'main',
      detachedHead: false,
      isEmptyRepo: false,
      commitHash: 'abc1234567890',
      shortCommitHash: 'abc1234',
      scope: 'working-tree',
      changedFiles: [],
      totalAdditions: 0,
      totalDeletions: 0,
      warnings: [],
    },
    project: {
      rootDir: dir,
      name: 'demo',
      adapterId: 'js-ts',
      projectType: 'TypeScript',
      language: 'TypeScript',
      packageManager: 'npm',
      hasPackageJson: true,
      hasNodeModules: true,
      scripts: { test: 'vitest run' },
      workspaces: [],
      tooling: {
        testFrameworks: ['vitest'],
        typeCheckers: ['typescript'],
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
      strategy: 'full-suite',
      rationale: 'test',
      recommendedChecks: ['tests'],
      confidence: 'high',
      notes: [],
    },
    riskFindings: [],
    securityFindings: [],
    checks: [
      {
        id: 'tests:test',
        name: 'Test suite',
        category: 'tests',
        displayCommand: 'npm run test',
        status: checkStatus,
        exitCode: checkStatus === 'passed' ? 0 : 1,
        durationMs: 120,
        stdout: '',
        stderr: '',
        startedAt: new Date(Date.now() + tsOffsetMs).toISOString(),
        finishedAt: new Date(Date.now() + tsOffsetMs + 120).toISOString(),
      },
    ],
    skippedChecks: [],
    policyViolations: [],
    warnings: [],
    config: getDefaultConfig(),
  });
  report.timestamp = new Date(Date.now() + tsOffsetMs).toISOString();
  return report;
}

describe('Evidence report and local history store', () => {
  it('saves reports, detects staleness, tolerates corrupt files, tracks recurring failures, and enforces retention', () => {
    const dir = createTempDir();

    const r1 = makeReport(dir, 'failed', -3000);
    const r2 = makeReport(dir, 'failed', -2000);
    const r3 = makeReport(dir, 'passed', -1000);

    saveEvidenceReport(dir, r1, 10);
    saveEvidenceReport(dir, r2, 10);
    saveEvidenceReport(dir, r3, 10);

    // Plant a corrupt JSON file
    mkdirSync(getReportsDir(dir), { recursive: true });
    writeFileSync(join(getReportsDir(dir), 'corrupt.json'), '{not valid json');

    const { entries, corruptFiles } = listHistory(dir, 'different-fingerprint');
    expect(entries).toHaveLength(3);
    expect(corruptFiles).toEqual(['corrupt.json']);
    expect(entries[0]?.stale).toBe(true);
    expect(entries[0]?.reportId).toBe(r3.reportId);

    const recurring = findRecurringFailures(dir);
    expect(recurring).toHaveLength(1);
    expect(recurring[0]?.failureCount).toBe(2);

    const cmp = compareReports(r2, r3);
    expect(cmp.statusChanged).toBe('failed -> passed');
    expect(cmp.newlyPassedChecks).toContain('Test suite');

    // Enforce retention limit = 2
    const r4 = makeReport(dir, 'passed', 0);
    saveEvidenceReport(dir, r4, 2);
    const afterPrune = listHistory(dir);
    expect(afterPrune.entries).toHaveLength(2);
    expect(loadReportById(dir, 'latest')?.reportId).toBe(r4.reportId);
  });
});
