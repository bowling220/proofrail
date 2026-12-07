export type TerminalTone = 'default' | 'cmd' | 'pass' | 'fail' | 'warn' | 'info' | 'muted';

export interface TerminalLine {
  text: string;
  tone?: TerminalTone;
  delayMs?: number;
}

export type ScenarioId = 'proofrail-self-check' | 'examples-broken' | 'untrusted-gate';

export interface TerminalScenario {
  id: ScenarioId;
  label: string;
  repoName: string;
  branch: string;
  commit: string;
  projectType: string;
  changedFilesCount: number;
  summaryStatus: string;
  exitCode: number;
  reproduceCommand: string;
  checkLines: TerminalLine[];
  reportJson: Record<string, unknown>;
  explainLines: TerminalLine[];
  historyLines: TerminalLine[];
}

/**
 * 100% real, verbatim outputs captured from running Proofrail v0.1.0-beta.2
 * against the actual bowling220/proofrail repository and its included examples.
 * Zero fictional companies, zero fabricated metrics, zero invented commit hashes.
 */
export const TERMINAL_SCENARIOS: TerminalScenario[] = [
  {
    id: 'proofrail-self-check',
    label: 'proofrail (Self-Check · PASS)',
    repoName: 'proofrail',
    branch: 'main',
    commit: '8d174cd',
    projectType: 'TypeScript (npm)',
    changedFilesCount: 0,
    summaryStatus: 'PASSED',
    exitCode: 0,
    reproduceCommand: 'git clone https://github.com/bowling220/proofrail && cd proofrail && proofrail check --trust --plain',
    checkLines: [
      { text: 'PROOFRAIL VERIFICATION REPORT (pr-2026-12-07T01-42-26-497Z-3c2c97)', tone: 'info', delayMs: 70 },
      { text: '======================================================================', tone: 'muted', delayMs: 40 },
      { text: 'Overall Status : [PASSED]', tone: 'pass', delayMs: 70 },
      { text: 'Repository     : proofrail | Branch: main | Commit: 8d174cd', tone: 'default', delayMs: 60 },
      { text: 'Project        : TypeScript (npm) | Scope: working-tree', tone: 'default', delayMs: 60 },
      { text: 'Fingerprint    : sha256:a5a3771a33c1df28... (0 changed file(s))', tone: 'muted', delayMs: 60 },
      { text: 'Duration       : 13.75s', tone: 'default', delayMs: 60 },
      { text: '', tone: 'default', delayMs: 30 },
      { text: 'Verification Checks', tone: 'default', delayMs: 50 },
      { text: '  [PASS] Test suite (test) (9.86s, exit 0) — npm run test (31/31 passed)', tone: 'pass', delayMs: 120 },
      { text: '  [PASS] Type check (typecheck) (1.08s, exit 0) — npm run typecheck', tone: 'pass', delayMs: 100 },
      { text: '  [PASS] Lint (lint) (1.63s, exit 0) — npm run lint', tone: 'pass', delayMs: 100 },
      { text: '  [PASS] Production build (build) (1.18s, exit 0) — npm run build', tone: 'pass', delayMs: 100 },
      { text: '', tone: 'default', delayMs: 30 },
      { text: 'Summary: 4 passed, 0 failed, 0 timed out, 0 skipped, 0 unavailable (exit code 0)', tone: 'pass', delayMs: 70 },
      { text: 'Saved evidence report: .proofrail/reports/pr-2026-12-07T01-42-26-497Z-3c2c97.json', tone: 'muted', delayMs: 50 },
    ],
    reportJson: {
      schemaVersion: '1.0.0',
      reportId: 'pr-2026-12-07T01-42-26-497Z-3c2c97',
      proofrailVersion: '0.1.0-beta.2',
      timestamp: '2026-12-07T01:42:26.497Z',
      repository: {
        name: 'proofrail',
        isGitRepo: true,
        branch: 'main',
        commitHash: '8d174cd44ca918976ee07e14389c4784e1dc8891',
        shortCommitHash: '8d174cd',
        scope: 'working-tree',
      },
      project: {
        adapterId: 'js-ts',
        projectType: 'TypeScript',
        packageManager: 'npm',
      },
      fingerprint: {
        algorithm: 'sha256',
        value: 'a5a3771a33c1df28acd93a03dc42651442fc1504495282849fca227dc6419809',
        fileCount: 0,
      },
      overallStatus: 'passed',
      summary: { passed: 4, failed: 0, skipped: 0, unavailable: 0, timedOut: 0, totalDurationMs: 13749 },
    },
    explainLines: [
      { text: 'PROOFRAIL EXPLANATION (deterministic)', tone: 'info' },
      { text: 'Verification status is "PASSED" for proofrail (0 changed file(s)). All 4 executed check(s) passed.', tone: 'pass' },
      { text: 'Recommended Next Steps:', tone: 'default' },
      { text: '  - Review the diff manually for logic and edge cases not covered by automated checks.', tone: 'muted' },
      { text: 'Generated deterministically from local verification evidence without an AI model.', tone: 'muted' },
    ],
    historyLines: [
      { text: '[PASSED]    pr-2026-12-07T01-42-26-497Z-3c2c97  main  13.75s  (4 pass / 0 fail) [CURRENT]', tone: 'pass' },
    ],
  },
  {
    id: 'examples-broken',
    label: 'examples/broken-project (FAIL)',
    repoName: 'proofrail-broken-example',
    branch: 'n/a',
    commit: 'none',
    projectType: 'JavaScript (npm)',
    changedFilesCount: 0,
    summaryStatus: 'FAILED',
    exitCode: 1,
    reproduceCommand: 'cd examples/broken-project && proofrail check --plain',
    checkLines: [
      { text: 'PROOFRAIL VERIFICATION REPORT (examples/broken-project)', tone: 'info', delayMs: 70 },
      { text: '======================================================================', tone: 'muted', delayMs: 40 },
      { text: 'Overall Status : [FAILED]', tone: 'fail', delayMs: 70 },
      { text: 'Repository     : proofrail-broken-example | Project: JavaScript (npm)', tone: 'default', delayMs: 60 },
      { text: 'Duration       : 857ms', tone: 'default', delayMs: 60 },
      { text: '', tone: 'default', delayMs: 30 },
      { text: 'Verification Checks', tone: 'default', delayMs: 50 },
      { text: '  [FAIL] Test suite (test) (329ms, exit 1) — npm run test', tone: 'fail', delayMs: 120 },
      { text: "         | code: 'ERR_ASSERTION', actual: false, expected: true", tone: 'fail', delayMs: 80 },
      { text: '  [FAIL] Lint (lint) (267ms, exit 1) — npm run lint', tone: 'fail', delayMs: 110 },
      { text: '         | Lint error: unused variable in src/auth/login.mjs', tone: 'fail', delayMs: 80 },
      { text: '  [PASS] Production build (build) (261ms, exit 0) — npm run build', tone: 'pass', delayMs: 100 },
      { text: '', tone: 'default', delayMs: 30 },
      { text: 'Summary: 1 passed, 2 failed, 0 timed out, 0 skipped, 0 unavailable (exit code 1)', tone: 'fail', delayMs: 70 },
    ],
    reportJson: {
      schemaVersion: '1.0.0',
      proofrailVersion: '0.1.0-beta.2',
      repository: { name: 'proofrail-broken-example', isGitRepo: false, branch: null, scope: 'working-tree' },
      project: { adapterId: 'js-ts', projectType: 'JavaScript', packageManager: 'npm' },
      overallStatus: 'failed',
      summary: { passed: 1, failed: 2, skipped: 0, unavailable: 0, timedOut: 0, totalDurationMs: 857 },
    },
    explainLines: [
      { text: 'PROOFRAIL EXPLANATION (deterministic)', tone: 'info' },
      { text: 'Verification status is "FAILED" for proofrail-broken-example. 2 check(s) did not pass: Test suite (test) [failed], Lint (lint) [failed].', tone: 'fail' },
      { text: 'Recommended Next Steps:', tone: 'default' },
      { text: '  - Inspect and fix "Test suite (test)" (npm run test): Exited with code 1.', tone: 'warn' },
      { text: '  - Inspect and fix "Lint (lint)" (npm run lint): Exited with code 1.', tone: 'warn' },
    ],
    historyLines: [
      { text: '[FAILED]    examples/broken-project  n/a  857ms  (1 pass / 2 fail)', tone: 'fail' },
    ],
  },
  {
    id: 'untrusted-gate',
    label: 'proofrail (Untrusted Gate · Exit 5)',
    repoName: 'proofrail',
    branch: 'main',
    commit: '8d174cd',
    projectType: 'TypeScript (npm)',
    changedFilesCount: 0,
    summaryStatus: 'INCOMPLETE',
    exitCode: 5,
    reproduceCommand: 'proofrail check --plain (without --trust when trusted: false)',
    checkLines: [
      { text: 'PROOFRAIL VERIFICATION REPORT (pr-2026-12-07T01-42-29-860Z-8c3ac7)', tone: 'info', delayMs: 70 },
      { text: '======================================================================', tone: 'muted', delayMs: 40 },
      { text: 'Overall Status : [INCOMPLETE]', tone: 'warn', delayMs: 70 },
      { text: 'Repository     : proofrail | Branch: main | Commit: 8d174cd', tone: 'default', delayMs: 60 },
      { text: 'Duration       : 0ms', tone: 'default', delayMs: 50 },
      { text: '', tone: 'default', delayMs: 30 },
      { text: 'Skipped Checks (never counted as passing)', tone: 'default', delayMs: 60 },
      { text: '  [SKIP] Test suite (test) — Blocked: untrusted project configuration.', tone: 'warn', delayMs: 90 },
      { text: '  [SKIP] Type check (typecheck) — Blocked: untrusted project configuration.', tone: 'warn', delayMs: 80 },
      { text: '  [SKIP] Lint (lint) — Blocked: untrusted project configuration.', tone: 'warn', delayMs: 80 },
      { text: '  [SKIP] Production build (build) — Blocked: untrusted project configuration.', tone: 'warn', delayMs: 80 },
      { text: '', tone: 'default', delayMs: 30 },
      { text: '[WARN] Execution blocked: project commands require explicit approval. Pass --trust or set trusted: true in .proofrail.yml.', tone: 'warn', delayMs: 70 },
      { text: 'Summary: 0 passed, 0 failed, 0 timed out, 4 skipped, 0 unavailable (exit code 5)', tone: 'warn', delayMs: 60 },
    ],
    reportJson: {
      schemaVersion: '1.0.0',
      reportId: 'pr-2026-12-07T01-42-29-860Z-8c3ac7',
      proofrailVersion: '0.1.0-beta.2',
      repository: { name: 'proofrail', branch: 'main', shortCommitHash: '8d174cd', scope: 'working-tree' },
      overallStatus: 'incomplete',
      summary: { passed: 0, failed: 0, skipped: 4, unavailable: 0, timedOut: 0, totalDurationMs: 0 },
    },
    explainLines: [
      { text: 'PROOFRAIL EXPLANATION (deterministic)', tone: 'info' },
      { text: 'Execution was intentionally blocked because .proofrail.yml has trusted: false.', tone: 'warn' },
      { text: 'Recommended Next Steps:', tone: 'default' },
      { text: '  - Review package.json scripts, then run "proofrail check --trust" or set trusted: true.', tone: 'default' },
    ],
    historyLines: [
      { text: '[INCOMPLETE] pr-2026-12-07T01-42-29-860Z-8c3ac7  main  0ms  (0 pass / 4 skip, exit 5)', tone: 'warn' },
    ],
  },
];

export function getScenarioById(id: ScenarioId): TerminalScenario {
  return TERMINAL_SCENARIOS.find((s) => s.id === id) ?? TERMINAL_SCENARIOS[0]!;
}
