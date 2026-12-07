import { randomBytes } from 'node:crypto';
import { EXIT_CODES, type ExitCode } from '../core/exit-codes.js';
import type {
  ChangedFile,
  CheckCategory,
  CheckResult,
  EvidenceReport,
  GitRepositoryState,
  OverallStatus,
  PolicyViolation,
  ProjectInfo,
  ProofrailConfig,
  RiskFinding,
  SecurityFinding,
  TestIntelligencePlan,
} from '../core/types.js';
import { getProofrailVersion } from '../core/version.js';
import { hasBlockingPolicyViolation } from '../policies/evaluator.js';
import { hasBlockingSecurityFinding } from '../security/security-scanner.js';
import { computeWorkingTreeFingerprint } from '../utils/hash.js';

export const REPORT_DISCLAIMER =
  'Verification evidence reflects actual command exit codes and heuristic checks recorded locally at verification time. Unsigned local reports are not tamper-proof, heuristic security checks are not a complete security audit, and passing checks do not guarantee bug-free software.';

export function createReportId(date = new Date()): string {
  const stamp = date.toISOString().replace(/[:.]/g, '-');
  const suffix = randomBytes(3).toString('hex');
  return `pr-${stamp}-${suffix}`;
}

export interface BuildReportInput {
  git: GitRepositoryState;
  project: ProjectInfo;
  changedFiles: ChangedFile[];
  testPlan: TestIntelligencePlan;
  riskFindings: RiskFinding[];
  securityFindings: SecurityFinding[];
  checks: CheckResult[];
  skippedChecks: Array<{ id: string; name: string; category: CheckCategory; reason: string }>;
  policyViolations: PolicyViolation[];
  warnings: string[];
  config: ProofrailConfig;
  dryRun?: boolean;
}

export function buildEvidenceReport(input: BuildReportInput): EvidenceReport {
  const now = new Date();
  const fingerprint = computeWorkingTreeFingerprint(
    input.project.rootDir,
    input.git.commitHash,
    input.changedFiles,
  );

  const passed = input.checks.filter((c) => c.status === 'passed').length;
  const failed = input.checks.filter((c) => c.status === 'failed' || c.status === 'cancelled').length;
  const timedOut = input.checks.filter((c) => c.status === 'timed_out').length;
  const unavailable = input.checks.filter((c) => c.status === 'unavailable').length;
  const skipped =
    input.skippedChecks.length + input.checks.filter((c) => c.status === 'skipped').length;
  const totalDurationMs = input.checks.reduce((sum, c) => sum + c.durationMs, 0);

  const blockingPolicy = hasBlockingPolicyViolation(
    input.policyViolations,
    input.config.thresholds.failOnPolicySeverity,
  );
  const blockingSecurity = hasBlockingSecurityFinding(
    input.securityFindings,
    input.config.security.failOnSeverity,
  );

  let overallStatus: OverallStatus;
  if (input.dryRun) {
    overallStatus = 'dry_run';
  } else if (failed > 0 || timedOut > 0 || blockingPolicy || blockingSecurity) {
    overallStatus = 'failed';
  } else if (passed === 0 && (skipped > 0 || unavailable > 0)) {
    overallStatus = 'incomplete';
  } else if (passed === 0 && input.checks.length === 0) {
    overallStatus = 'incomplete';
  } else {
    overallStatus = 'passed';
  }

  return {
    schemaVersion: '1.0.0',
    reportId: createReportId(now),
    proofrailVersion: getProofrailVersion(),
    timestamp: now.toISOString(),
    repository: {
      name: input.project.name,
      rootDir: input.project.rootDir,
      isGitRepo: input.git.isGitRepo,
      branch: input.git.branch,
      detachedHead: input.git.detachedHead,
      commitHash: input.git.commitHash,
      shortCommitHash: input.git.shortCommitHash,
      scope: input.git.scope,
      baseRef: input.git.baseRef,
    },
    project: {
      adapterId: input.project.adapterId,
      projectType: input.project.projectType,
      language: input.project.language,
      packageManager: input.project.packageManager,
      workspacesCount: input.project.workspaces.length,
    },
    fingerprint: {
      algorithm: 'sha256',
      value: fingerprint.value,
      fileCount: fingerprint.fileCount,
      note: 'SHA-256 fingerprint of HEAD and changed file contents to detect post-verification drift. Unsigned local fingerprint; not tamper-proof.',
    },
    changedFiles: input.changedFiles,
    testPlan: input.testPlan,
    riskFindings: input.riskFindings,
    securityFindings: input.securityFindings,
    checks: input.checks,
    policyViolations: input.policyViolations,
    skippedChecks: input.skippedChecks,
    warnings: Array.from(new Set(input.warnings)),
    overallStatus,
    summary: {
      passed,
      failed,
      skipped,
      unavailable,
      timedOut,
      totalDurationMs,
    },
    disclaimer: REPORT_DISCLAIMER,
  };
}

export function determineExitCode(report: EvidenceReport, config: ProofrailConfig): ExitCode {
  if (report.overallStatus === 'dry_run') {
    return EXIT_CODES.SUCCESS;
  }

  if (report.checks.some((c) => c.status === 'cancelled')) {
    return EXIT_CODES.CANCELLED;
  }

  if (report.summary.failed > 0 || report.summary.timedOut > 0) {
    return EXIT_CODES.VERIFICATION_FAILED;
  }

  if (hasBlockingSecurityFinding(report.securityFindings, config.security.failOnSeverity)) {
    return EXIT_CODES.SECURITY_FINDING;
  }

  if (hasBlockingPolicyViolation(report.policyViolations, config.thresholds.failOnPolicySeverity)) {
    return EXIT_CODES.POLICY_VIOLATION;
  }

  return EXIT_CODES.SUCCESS;
}
