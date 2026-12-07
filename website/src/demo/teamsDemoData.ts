export interface DemoRepo {
  id: string;
  fullName: string;
  defaultBranch: string;
  latestStatus: 'passed' | 'failed' | 'incomplete';
  runsCount: number;
  policyOverride: string;
}

export interface DemoRun {
  id: string;
  reportId: string;
  repoId: string;
  repoName: string;
  branch: string;
  commit: string;
  developer: string;
  scope: 'working-tree' | 'staged' | 'all';
  status: 'passed' | 'failed' | 'incomplete';
  passed: number;
  failed: number;
  skipped: number;
  durationMs: number;
  fingerprint: string;
  trustLevel: 'local-unsigned';
  createdAt: string;
  checks: Array<{ name: string; status: 'passed' | 'failed' | 'skipped'; exitCode: number | null; durationMs: number; command: string }>;
  tamperFindings: Array<{ severity: string; title: string; explanation: string }>;
  policyViolations: Array<{ policyName: string; severity: string; reason: string }>;
}

export interface DemoFinding {
  id: string;
  repoName: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  file: string;
  explanation: string;
  state: 'open' | 'acknowledged' | 'resolved';
  assignee: string;
  notes: string;
}

export interface DemoPolicy {
  id: string;
  name: string;
  scope: string;
  requiredChecks: string[];
  riskThreshold: 'low' | 'medium' | 'high';
  securityThreshold: 'medium' | 'high' | 'critical';
  enforcementMode: 'dashboard_advisory' | 'cli_ci_synced';
  version: number;
  history: Array<{ version: number; summary: string; actor: string; at: string }>;
}

export interface DemoMember {
  id: string;
  name: string;
  handle: string;
  email: string;
  role: 'owner' | 'admin' | 'developer' | 'viewer';
}

export interface TeamsDemoState {
  orgName: string;
  planName: string;
  seatLimit: number;
  repos: DemoRepo[];
  runs: DemoRun[];
  findings: DemoFinding[];
  policies: DemoPolicy[];
  members: DemoMember[];
}

/**
 * 100% fictional organization ("Northstar FinTech — Fictional Demo") and sample
 * verification records for the browser-only public Teams demonstration.
 * Zero real customer data, zero commercial backend calls.
 */
export function createInitialTeamsDemoState(): TeamsDemoState {
  return {
    orgName: 'Northstar FinTech (Fictional Demo Org)',
    planName: 'Teams Starter (Proposed $49/mo)',
    seatLimit: 5,
    repos: [
      {
        id: 'demo-repo-1',
        fullName: 'northstar-demo/ledger-api',
        defaultBranch: 'main',
        latestStatus: 'failed',
        runsCount: 18,
        policyOverride: 'Require tests + typecheck + build on src/auth/**',
      },
      {
        id: 'demo-repo-2',
        fullName: 'northstar-demo/checkout-web',
        defaultBranch: 'main',
        latestStatus: 'passed',
        runsCount: 24,
        policyOverride: 'Inherits organization default policy',
      },
      {
        id: 'demo-repo-3',
        fullName: 'northstar-demo/billing-worker',
        defaultBranch: 'main',
        latestStatus: 'incomplete',
        runsCount: 9,
        policyOverride: 'Require tests + lint before merge',
      },
    ],
    runs: [
      {
        id: 'demo-run-1',
        reportId: 'pv-demo-2026-12-07-001',
        repoId: 'demo-repo-1',
        repoName: 'northstar-demo/ledger-api',
        branch: 'feat/ai-session-refresh',
        commit: '9a4f21c',
        developer: 'maya-chen (Claude Code)',
        scope: 'staged',
        status: 'failed',
        passed: 2,
        failed: 1,
        skipped: 0,
        durationMs: 4820,
        fingerprint: 'sha256:9f82c1d4a7e3b205194c8812d0f6e3a1',
        trustLevel: 'local-unsigned',
        createdAt: '2026-12-07 11:42 UTC',
        checks: [
          { name: 'Unit & Auth Tests', status: 'failed', exitCode: 1, durationMs: 2610, command: 'npm run test' },
          { name: 'TypeScript Typecheck', status: 'passed', exitCode: 0, durationMs: 1120, command: 'npm run typecheck' },
          { name: 'ESLint', status: 'passed', exitCode: 0, durationMs: 1090, command: 'npm run lint' },
        ],
        tamperFindings: [
          {
            severity: 'high',
            title: 'Test assertion weakened compared to HEAD',
            explanation: 'tests/auth-refresh.test.ts introduced .skip() on token-expiry validation.',
          },
        ],
        policyViolations: [
          {
            policyName: 'Auth & Payments Guardrail',
            severity: 'high',
            reason: 'Required check "tests" failed on modified file src/auth/refresh.ts.',
          },
        ],
      },
      {
        id: 'demo-run-2',
        reportId: 'pv-demo-2026-12-07-002',
        repoId: 'demo-repo-2',
        repoName: 'northstar-demo/checkout-web',
        branch: 'main',
        commit: '3d81e0b',
        developer: 'alex-rivera (Cursor)',
        scope: 'working-tree',
        status: 'passed',
        passed: 4,
        failed: 0,
        skipped: 0,
        durationMs: 6340,
        fingerprint: 'sha256:41c7b9028e5d1130fa8b772e9c4410d2',
        trustLevel: 'local-unsigned',
        createdAt: '2026-12-07 10:15 UTC',
        checks: [
          { name: 'Vitest Suite', status: 'passed', exitCode: 0, durationMs: 2800, command: 'npm test' },
          { name: 'TypeScript', status: 'passed', exitCode: 0, durationMs: 1210, command: 'npm run typecheck' },
          { name: 'ESLint', status: 'passed', exitCode: 0, durationMs: 930, command: 'npm run lint' },
          { name: 'Vite Build', status: 'passed', exitCode: 0, durationMs: 1400, command: 'npm run build' },
        ],
        tamperFindings: [],
        policyViolations: [],
      },
      {
        id: 'demo-run-3',
        reportId: 'pv-demo-2026-12-07-003',
        repoId: 'demo-repo-3',
        repoName: 'northstar-demo/billing-worker',
        branch: 'fix/webhook-retry',
        commit: 'c02b77a',
        developer: 'devon-patel (Codex)',
        scope: 'staged',
        status: 'incomplete',
        passed: 1,
        failed: 0,
        skipped: 2,
        durationMs: 910,
        fingerprint: 'sha256:72e1f44b89a30c61de509a2f4b817c33',
        trustLevel: 'local-unsigned',
        createdAt: '2026-12-06 21:08 UTC',
        checks: [
          { name: 'Lint', status: 'passed', exitCode: 0, durationMs: 910, command: 'npm run lint' },
          { name: 'Tests', status: 'skipped', exitCode: null, durationMs: 0, command: 'npm test' },
          { name: 'Build', status: 'skipped', exitCode: null, durationMs: 0, command: 'npm run build' },
        ],
        tamperFindings: [],
        policyViolations: [
          {
            policyName: 'Fail-Closed Verification',
            severity: 'high',
            reason: 'Skipped checks are never counted as passing (exit code 7).',
          },
        ],
      },
    ],
    findings: [
      {
        id: 'demo-fnd-1',
        repoName: 'northstar-demo/ledger-api',
        severity: 'high',
        title: 'Potential hardcoded API key pattern (heuristic)',
        file: 'src/auth/refresh.ts:44',
        explanation: 'High-entropy token literal matched secret-detection heuristic. Human verification required.',
        state: 'open',
        assignee: 'maya-chen',
        notes: 'Verify whether this is a test fixture or real credential.',
      },
      {
        id: 'demo-fnd-2',
        repoName: 'northstar-demo/billing-worker',
        severity: 'medium',
        title: 'Unvalidated SQL string interpolation heuristic',
        file: 'src/db/invoices.ts:89',
        explanation: 'Template literal detected near SQL query call. Review for parameterized binding.',
        state: 'acknowledged',
        assignee: 'devon-patel',
        notes: 'Scheduled for refactor to prepared statement.',
      },
    ],
    policies: [
      {
        id: 'demo-pol-1',
        name: 'Auth & Payments Guardrail',
        scope: 'northstar-demo/ledger-api',
        requiredChecks: ['tests', 'typecheck', 'lint'],
        riskThreshold: 'medium',
        securityThreshold: 'high',
        enforcementMode: 'cli_ci_synced',
        version: 2,
        history: [
          { version: 2, summary: 'Tightened security threshold from critical to high', actor: 'maya-chen', at: '2026-12-06 16:20 UTC' },
          { version: 1, summary: 'Initial organization baseline policy', actor: 'maya-chen', at: '2026-12-01 09:00 UTC' },
        ],
      },
      {
        id: 'demo-pol-2',
        name: 'Frontend Release Readiness',
        scope: 'All Repositories',
        requiredChecks: ['tests', 'build'],
        riskThreshold: 'high',
        securityThreshold: 'high',
        enforcementMode: 'dashboard_advisory',
        version: 1,
        history: [
          { version: 1, summary: 'Created advisory dashboard policy', actor: 'alex-rivera', at: '2026-12-03 14:10 UTC' },
        ],
      },
    ],
    members: [
      { id: 'm1', name: 'Maya Chen', handle: 'maya-chen', email: 'maya@northstar-demo.example', role: 'owner' },
      { id: 'm2', name: 'Alex Rivera', handle: 'alex-rivera', email: 'alex@northstar-demo.example', role: 'admin' },
      { id: 'm3', name: 'Devon Patel', handle: 'devon-patel', email: 'devon@northstar-demo.example', role: 'developer' },
      { id: 'm4', name: 'Samira Okafor', handle: 'samira-okafor', email: 'samira@northstar-demo.example', role: 'viewer' },
    ],
  };
}
