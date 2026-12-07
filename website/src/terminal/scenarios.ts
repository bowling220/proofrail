export type TerminalTone = 'default' | 'cmd' | 'pass' | 'fail' | 'warn' | 'info' | 'muted';

export interface TerminalLine {
  text: string;
  tone?: TerminalTone;
  delayMs?: number;
}

export type ScenarioId =
  | 'policy-violation'
  | 'success'
  | 'broken-build'
  | 'security-issue'
  | 'missing-tests';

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
  checkLines: TerminalLine[];
  reportJson: Record<string, unknown>;
  explainLines: TerminalLine[];
  historyLines: TerminalLine[];
}

export const TERMINAL_SCENARIOS: TerminalScenario[] = [
  {
    id: 'policy-violation',
    label: 'Policy Violation',
    repoName: 'acme-api',
    branch: 'feature/authentication',
    commit: '9a4c21e',
    projectType: 'TypeScript (npm)',
    changedFilesCount: 14,
    summaryStatus: 'REVIEW REQUIRED',
    exitCode: 3,
    checkLines: [
      { text: 'Analyzing repository...', tone: 'muted', delayMs: 90 },
      { text: 'Branch: feature/authentication (9a4c21e)', tone: 'info', delayMs: 80 },
      { text: '14 changed files detected (+284 / -61)', tone: 'default', delayMs: 90 },
      { text: 'PASS  TypeScript compilation (1.14s, exit 0)', tone: 'pass', delayMs: 140 },
      { text: 'PASS  42 automated tests (2.38s, exit 0)', tone: 'pass', delayMs: 160 },
      { text: 'PASS  Production build (1.82s, exit 0)', tone: 'pass', delayMs: 140 },
      { text: 'PASS  Secret detection (0 findings)', tone: 'pass', delayMs: 100 },
      { text: 'WARN  Potentially untested changes: src/auth/refresh-token.ts (heuristic)', tone: 'warn', delayMs: 100 },
      { text: 'FAIL  Authentication policy requirement: integration-tests not run', tone: 'fail', delayMs: 110 },
      { text: '', tone: 'default', delayMs: 40 },
      { text: 'Verification result: REVIEW REQUIRED (exit code 3)', tone: 'fail', delayMs: 60 },
      { text: 'Evidence report generated: .proofrail/reports/pr-sim-auth-01.json', tone: 'muted', delayMs: 60 },
    ],
    reportJson: {
      schemaVersion: '1.0.0',
      reportId: 'pr-sim-auth-01',
      overallStatus: 'failed',
      repository: { name: 'acme-api', branch: 'feature/authentication', shortCommitHash: '9a4c21e' },
      changedFilesCount: 14,
      summary: { passed: 3, failed: 0, skipped: 1, timedOut: 0, totalDurationMs: 5340 },
      policyViolations: [
        {
          policyName: 'Authentication changes',
          severity: 'high',
          missingOrFailedChecks: ['integration-tests (not run)'],
        },
      ],
      fingerprint: { algorithm: 'sha256', value: '8f3c91a4e0b7d2c1...' },
    },
    explainLines: [
      { text: 'PROOFRAIL EXPLANATION (deterministic)', tone: 'info' },
      { text: 'All 3 executed checks passed, but changes in src/auth/* triggered the high-severity "Authentication changes" policy.', tone: 'default' },
      { text: 'Recommended next steps:', tone: 'default' },
      { text: '  - Configure and run integration-tests to satisfy the Authentication policy.', tone: 'warn' },
      { text: '  - Add tests covering src/auth/refresh-token.ts before merging.', tone: 'warn' },
    ],
    historyLines: [
      { text: '[FAILED]    pr-sim-auth-01   feature/authentication  5.34s  (3 pass / 0 fail, 1 policy violation) [CURRENT]', tone: 'fail' },
      { text: '[PASSED]    pr-sim-prev-00   main                    4.91s  (3 pass / 0 fail) [STALE]', tone: 'pass' },
    ],
  },
  {
    id: 'success',
    label: 'Clean Pass',
    repoName: 'billing-core',
    branch: 'feat/invoice-pdf',
    commit: '4f8d02b',
    projectType: 'TypeScript (pnpm)',
    changedFilesCount: 5,
    summaryStatus: 'PASSED',
    exitCode: 0,
    checkLines: [
      { text: 'Analyzing repository...', tone: 'muted', delayMs: 80 },
      { text: 'Branch: feat/invoice-pdf (4f8d02b)', tone: 'info', delayMs: 80 },
      { text: '5 changed files detected (+96 / -18)', tone: 'default', delayMs: 90 },
      { text: 'PASS  TypeScript compilation (0.84s, exit 0)', tone: 'pass', delayMs: 130 },
      { text: 'PASS  31 automated tests (1.42s, exit 0)', tone: 'pass', delayMs: 140 },
      { text: 'PASS  ESLint check (0.61s, exit 0)', tone: 'pass', delayMs: 110 },
      { text: 'PASS  Production build (1.19s, exit 0)', tone: 'pass', delayMs: 130 },
      { text: 'PASS  Secret & security heuristics (0 findings)', tone: 'pass', delayMs: 90 },
      { text: '', tone: 'default', delayMs: 40 },
      { text: 'Verification result: PASSED (exit code 0)', tone: 'pass', delayMs: 60 },
      { text: 'Evidence report generated: .proofrail/reports/pr-sim-pass-02.json', tone: 'muted', delayMs: 60 },
      { text: 'Note: Passing checks provide local execution evidence; they do not guarantee bug-free software.', tone: 'muted', delayMs: 40 },
    ],
    reportJson: {
      schemaVersion: '1.0.0',
      reportId: 'pr-sim-pass-02',
      overallStatus: 'passed',
      repository: { name: 'billing-core', branch: 'feat/invoice-pdf', shortCommitHash: '4f8d02b' },
      changedFilesCount: 5,
      summary: { passed: 4, failed: 0, skipped: 0, timedOut: 0, totalDurationMs: 4060 },
      policyViolations: [],
      securityFindings: [],
      fingerprint: { algorithm: 'sha256', value: 'c19a02fb774e12aa...' },
    },
    explainLines: [
      { text: 'PROOFRAIL EXPLANATION (deterministic)', tone: 'info' },
      { text: 'All 4 configured checks passed with exit code 0 and zero blocking security or policy findings.', tone: 'pass' },
      { text: 'Recommended next steps:', tone: 'default' },
      { text: '  - Review the diff manually for edge cases not covered by automated tests.', tone: 'muted' },
    ],
    historyLines: [
      { text: '[PASSED]    pr-sim-pass-02   feat/invoice-pdf  4.06s  (4 pass / 0 fail) [CURRENT]', tone: 'pass' },
      { text: '[PASSED]    pr-sim-pass-01   main              3.98s  (4 pass / 0 fail) [STALE]', tone: 'pass' },
    ],
  },
  {
    id: 'broken-build',
    label: 'Broken Build',
    repoName: 'web-dashboard',
    branch: 'ai/refactor-hooks',
    commit: '7c1e90a',
    projectType: 'TypeScript (npm)',
    changedFilesCount: 9,
    summaryStatus: 'FAILED',
    exitCode: 1,
    checkLines: [
      { text: 'Analyzing repository...', tone: 'muted', delayMs: 80 },
      { text: 'Branch: ai/refactor-hooks (7c1e90a)', tone: 'info', delayMs: 80 },
      { text: '9 changed files detected (+182 / -140)', tone: 'default', delayMs: 90 },
      { text: 'FAIL  TypeScript compilation (0.95s, exit 2)', tone: 'fail', delayMs: 140 },
      { text: '      | src/hooks/useSession.ts(42,18): error TS2339: Property "expiresAt" does not exist on type "Session"', tone: 'fail', delayMs: 90 },
      { text: 'FAIL  Unit tests (1.28s, exit 1) — 2 failed, 19 passed', tone: 'fail', delayMs: 150 },
      { text: 'FAIL  Production build (1.04s, exit 1)', tone: 'fail', delayMs: 130 },
      { text: '', tone: 'default', delayMs: 40 },
      { text: 'Verification result: FAILED (exit code 1)', tone: 'fail', delayMs: 60 },
      { text: 'Evidence report generated: .proofrail/reports/pr-sim-fail-03.json', tone: 'muted', delayMs: 60 },
    ],
    reportJson: {
      schemaVersion: '1.0.0',
      reportId: 'pr-sim-fail-03',
      overallStatus: 'failed',
      repository: { name: 'web-dashboard', branch: 'ai/refactor-hooks', shortCommitHash: '7c1e90a' },
      changedFilesCount: 9,
      summary: { passed: 0, failed: 3, skipped: 0, timedOut: 0, totalDurationMs: 3270 },
    },
    explainLines: [
      { text: 'PROOFRAIL EXPLANATION (deterministic)', tone: 'info' },
      { text: 'Verification failed: 3 commands exited with non-zero status codes (typecheck, unit tests, build).', tone: 'fail' },
      { text: 'Recommended next steps:', tone: 'default' },
      { text: '  - Fix TS2339 in src/hooks/useSession.ts:42 where "expiresAt" is referenced.', tone: 'warn' },
      { text: '  - Re-run proofrail check after fixing type errors to confirm tests and build recover.', tone: 'warn' },
    ],
    historyLines: [
      { text: '[FAILED]    pr-sim-fail-03   ai/refactor-hooks  3.27s  (0 pass / 3 fail) [CURRENT]', tone: 'fail' },
      { text: '[FAILED]    pr-sim-fail-02   ai/refactor-hooks  3.19s  (1 pass / 2 fail) [STALE]', tone: 'fail' },
    ],
  },
  {
    id: 'security-issue',
    label: 'Security Finding',
    repoName: 'payments-worker',
    branch: 'fix/stripe-webhook',
    commit: '2b5a11c',
    projectType: 'TypeScript (npm)',
    changedFilesCount: 3,
    summaryStatus: 'FAILED (SECURITY)',
    exitCode: 4,
    checkLines: [
      { text: 'Analyzing repository...', tone: 'muted', delayMs: 80 },
      { text: 'Branch: fix/stripe-webhook (2b5a11c)', tone: 'info', delayMs: 80 },
      { text: '3 changed files detected (+44 / -9)', tone: 'default', delayMs: 90 },
      { text: 'PASS  TypeScript compilation (0.72s, exit 0)', tone: 'pass', delayMs: 120 },
      { text: 'PASS  18 automated tests (0.94s, exit 0)', tone: 'pass', delayMs: 130 },
      { text: 'FAIL  [CRITICAL] Potential Stripe secret key in src/payments/client.ts:14', tone: 'fail', delayMs: 120 },
      { text: '      Match: sk_l...[REDACTED]', tone: 'warn', delayMs: 80 },
      { text: 'FAIL  [HIGH] Environment file included in changes: .env.local', tone: 'fail', delayMs: 110 },
      { text: 'WARN  [HIGH RISK] Payment or billing logic modified (heuristic)', tone: 'warn', delayMs: 90 },
      { text: '', tone: 'default', delayMs: 40 },
      { text: 'Verification result: BLOCKED BY SECURITY FINDING (exit code 4)', tone: 'fail', delayMs: 60 },
      { text: 'Detected secrets were redacted from terminal output and saved report.', tone: 'muted', delayMs: 60 },
    ],
    reportJson: {
      schemaVersion: '1.0.0',
      reportId: 'pr-sim-sec-04',
      overallStatus: 'failed',
      repository: { name: 'payments-worker', branch: 'fix/stripe-webhook', shortCommitHash: '2b5a11c' },
      securityFindings: [
        { ruleId: 'secret-stripe-live-key', severity: 'critical', file: 'src/payments/client.ts', line: 14, redactedMatch: 'sk_l...[REDACTED]' },
        { ruleId: 'committed-env-file', severity: 'high', file: '.env.local' },
      ],
    },
    explainLines: [
      { text: 'PROOFRAIL EXPLANATION (deterministic)', tone: 'info' },
      { text: 'Tests passed, but heuristic security checks detected a potential hardcoded key and a local .env file.', tone: 'fail' },
      { text: 'Recommended next steps:', tone: 'default' },
      { text: '  - Remove the credential from src/payments/client.ts:14 and rotate the key.', tone: 'warn' },
      { text: '  - Untrack .env.local and ensure .env.* is in .gitignore.', tone: 'warn' },
    ],
    historyLines: [
      { text: '[FAILED]    pr-sim-sec-04    fix/stripe-webhook  1.66s  (2 pass / 0 fail, 2 security findings) [CURRENT]', tone: 'fail' },
    ],
  },
  {
    id: 'missing-tests',
    label: 'Missing Tests',
    repoName: 'ledger-service',
    branch: 'feat/refunds',
    commit: 'e31d88f',
    projectType: 'TypeScript (yarn)',
    changedFilesCount: 6,
    summaryStatus: 'INCOMPLETE',
    exitCode: 3,
    checkLines: [
      { text: 'Analyzing repository...', tone: 'muted', delayMs: 80 },
      { text: 'Branch: feat/refunds (e31d88f)', tone: 'info', delayMs: 80 },
      { text: '6 changed files detected (+215 / -12)', tone: 'default', delayMs: 90 },
      { text: 'PASS  TypeScript compilation (0.89s, exit 0)', tone: 'pass', delayMs: 120 },
      { text: 'SKIP  Test suite — disabled in configuration (never counted as passing)', tone: 'warn', delayMs: 120 },
      { text: 'WARN  Potentially untested changes: src/payments/refund.ts, src/payments/ledger.ts', tone: 'warn', delayMs: 110 },
      { text: 'FAIL  Payment policy violation: required check "tests" was skipped', tone: 'fail', delayMs: 110 },
      { text: '', tone: 'default', delayMs: 40 },
      { text: 'Verification result: REVIEW REQUIRED (exit code 3)', tone: 'fail', delayMs: 60 },
      { text: 'Proofrail never reports skipped checks as successful.', tone: 'muted', delayMs: 60 },
    ],
    reportJson: {
      schemaVersion: '1.0.0',
      reportId: 'pr-sim-tests-05',
      overallStatus: 'failed',
      repository: { name: 'ledger-service', branch: 'feat/refunds', shortCommitHash: 'e31d88f' },
      summary: { passed: 1, failed: 0, skipped: 1, timedOut: 0, totalDurationMs: 890 },
      policyViolations: [
        { policyName: 'Payment changes', severity: 'high', missingOrFailedChecks: ['tests (skipped)'] },
      ],
    },
    explainLines: [
      { text: 'PROOFRAIL EXPLANATION (deterministic)', tone: 'info' },
      { text: 'Type checking passed, but tests were skipped and cannot satisfy the Payment changes policy.', tone: 'warn' },
      { text: 'Recommended next steps:', tone: 'default' },
      { text: '  - Enable verification.tests: true in .proofrail.yml and add refund unit tests.', tone: 'warn' },
    ],
    historyLines: [
      { text: '[FAILED]    pr-sim-tests-05  feat/refunds  0.89s  (1 pass / 1 skip, 1 policy violation) [CURRENT]', tone: 'fail' },
    ],
  },
];

export function getScenarioById(id: ScenarioId): TerminalScenario {
  return TERMINAL_SCENARIOS.find((s) => s.id === id) ?? TERMINAL_SCENARIOS[0]!;
}
