import { describe, expect, it } from 'vitest';
import { generateGitHubActionsWorkflow } from '../../src/ci/github-workflow.js';
import { renderHtmlReport, renderMarkdownReport } from '../../src/evidence/formatters.js';
import { buildEvidenceReport } from '../../src/evidence/report.js';
import { getDefaultConfig } from '../../src/policies/config.js';
import type { ProjectInfo } from '../../src/core/types.js';

function makeProject(overrides: Partial<ProjectInfo> = {}): ProjectInfo {
  return {
    rootDir: '/repo',
    name: 'demo-app',
    adapterId: 'js-ts',
    supportTier: 'supported',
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
    ...overrides,
  };
}

describe('Phase 2: Markdown/HTML report formatters & GitHub Actions generator', () => {
  it('renders Markdown and HTML reports with escaped HTML and freshness state', () => {
    const report = buildEvidenceReport({
      git: {
        isGitRepo: true,
        repoRoot: '/repo',
        branch: 'feat/<script>',
        detachedHead: false,
        isEmptyRepo: false,
        commitHash: '1234567890abcdef',
        shortCommitHash: '1234567',
        scope: 'working-tree',
        changedFiles: [
          { path: 'src/app.ts', status: 'modified', staged: true, unstaged: false, additions: 10, deletions: 2 },
        ],
        totalAdditions: 10,
        totalDeletions: 2,
        warnings: [],
      },
      project: makeProject(),
      changedFiles: [
        { path: 'src/app.ts', status: 'modified', staged: true, unstaged: false, additions: 10, deletions: 2 },
      ],
      testPlan: {
        relatedTestFiles: ['tests/app.test.ts'],
        potentiallyUntestedFiles: [],
        affectedWorkspaces: ['packages/api'],
        strategy: 'targeted',
        rationale: 'Matched tests',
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
          status: 'passed',
          exitCode: 0,
          durationMs: 250,
          stdout: 'ok',
          stderr: '',
          startedAt: new Date().toISOString(),
          finishedAt: new Date().toISOString(),
        },
      ],
      skippedChecks: [],
      policyViolations: [],
      warnings: [],
      config: getDefaultConfig(),
    });

    const md = renderMarkdownReport(report, { stale: false });
    expect(md).toContain('# Proofrail Verification Report');
    expect(md).toContain('**Evidence Freshness:** CURRENT');
    expect(md).toContain('| `PASSED` | Test suite |');

    const html = renderHtmlReport(report, { stale: true });
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('STALE');
    // Must escape raw HTML tags in branch name
    expect(html).not.toContain('feat/<script>');
    expect(html).toContain('feat/&lt;script&gt;');
  });

  it('generates least-privilege GitHub Actions workflow using pull_request and contents: read', () => {
    const jsWf = generateGitHubActionsWorkflow({ project: makeProject({ packageManager: 'pnpm' }), branch: 'main' });
    expect(jsWf).toContain('pull_request:');
    expect(jsWf).not.toContain('pull_request_target');
    expect(jsWf).toContain('contents: read');
    expect(jsWf).toContain('pnpm install --frozen-lockfile');
    expect(jsWf).toContain('actions/upload-artifact@v4');

    const pyWf = generateGitHubActionsWorkflow({ project: makeProject({ adapterId: 'python', language: 'Python' }) });
    expect(pyWf).toContain('actions/setup-python@v5');

    const goWf = generateGitHubActionsWorkflow({ project: makeProject({ adapterId: 'go', language: 'Go' }) });
    expect(goWf).toContain('actions/setup-go@v5');

    const rsWf = generateGitHubActionsWorkflow({ project: makeProject({ adapterId: 'rust', language: 'Rust' }) });
    expect(rsWf).toContain('dtolnay/rust-toolchain@stable');
  });
});
