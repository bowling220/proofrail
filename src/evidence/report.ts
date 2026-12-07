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
  ProofvowConfig,
  RiskFinding,
  RiskSeverity,
  SecurityFinding,
  TamperFinding,
  TestIntelligencePlan,
} from '../core/types.js';
import { getProofvowVersion } from '../core/version.js';
import { hasBlockingPolicyViolation } from '../policies/evaluator.js';
import { hasBlockingSecurityFinding } from '../security/security-scanner.js';
import { computeWorkingTreeFingerprint } from '../utils/hash.js';

export const REPORT_DISCLAIMER =
  'Verification evidence reflects actual command exit codes and deterministic/heuristic checks recorded locally at verification time. Unsigned local reports are not cryptographically tamper-proof, heuristic security/tamper checks cannot guarantee detection of every vulnerability or weakened test, and passing checks do not guarantee bug-free software.';

const RISK_RANK: Record<RiskSeverity, number> = {
  info: 0,
  low: 1,
  medium: 2,
  high: 3,
};

export function hasBlockingRiskFinding(
  findings: RiskFinding[],
  threshold: RiskSeverity | 'none',
): boolean {
  if (threshold === 'none') return false;
  const minRank = RISK_RANK[threshold];
  return findings.some((f) => RISK_RANK[f.severity] >= minRank);
}

export function createReportId(date = new Date()): string {
  const stamp = date.toISOString().replace(/[:.]/g, '-');
  const suffix = randomBytes(3).toString('hex');
  return `pv-${stamp}-${suffix}`;
}

export interface BuildReportInput {
  git: GitRepositoryState;
  project: ProjectInfo;
  changedFiles: ChangedFile[];
  testPlan: TestIntelligencePlan;
  riskFindings: RiskFinding[];
  securityFindings: SecurityFinding[];
  tamperFindings?: TamperFinding[];
  checks: CheckResult[];
  skippedChecks: Array<{ id: string; name: string; category: CheckCategory; reason: string }>;
  policyViolations: PolicyViolation[];
  warnings: string[];
  config: ProofvowConfig;
  dryRun?: boolean;
  snapshotKind?: 'staged-index' | 'working-tree';
  executionBackend?: string;
  preFingerprint?: string;
  postFingerprint?: string;
  configFingerprint?: string;
  snapshotNote?: string;
  storageLocation?: 'user-local' | 'repository-local';
}

export function buildEvidenceReport(input: BuildReportInput): EvidenceReport {
  const now = new Date();
  const version = getProofvowVersion();
  const computedFp = computeWorkingTreeFingerprint(
    input.project.rootDir,
    input.git.commitHash,
    input.changedFiles,
  );

  const preFp = input.preFingerprint ?? computedFp.value;
  const postFp = input.postFingerprint ?? computedFp.value;
  const mutatedDuringRun = preFp !== postFp;

  const tamperFindings: TamperFinding[] = [...(input.tamperFindings ?? [])];
  if (mutatedDuringRun) {
    tamperFindings.push({
      id: 'tamper-source-mutated-during-run',
      category: 'source-mutation',
      severity: 'critical',
      title: 'Repository contents changed during verification',
      explanation:
        'Pre-verification and post-verification working-tree fingerprints differ, indicating files were modified while checks were executing.',
      files: [],
      blocking: true,
    });
  }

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
  const blockingRisk = hasBlockingRiskFinding(
    input.riskFindings,
    input.config.thresholds.failOnRiskSeverity,
  );
  const blockingTamper = tamperFindings.some((t) => t.blocking);

  let overallStatus: OverallStatus;
  if (input.dryRun) {
    overallStatus = 'dry_run';
  } else if (
    failed > 0 ||
    timedOut > 0 ||
    blockingPolicy ||
    blockingSecurity ||
    blockingRisk ||
    blockingTamper
  ) {
    overallStatus = 'failed';
  } else if (unavailable > 0 || passed === 0) {
    // Fail-closed: unavailable checks or zero passing checks NEVER produce "passed"
    overallStatus = 'incomplete';
  } else {
    overallStatus = 'passed';
  }

  return {
    schemaVersion: '1.1.0',
    reportId: createReportId(now),
    proofvowVersion: version,
    proofrailVersion: version,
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
    snapshot: {
      kind: input.snapshotKind ?? 'working-tree',
      executionBackend: input.executionBackend ?? 'local-host',
      preFingerprint: preFp,
      postFingerprint: postFp,
      mutatedDuringRun,
      configFingerprint: input.configFingerprint ?? 'uncomputed',
      note:
        input.snapshotNote ??
        'Executed against local working tree (not an isolated security sandbox).',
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
      value: postFp,
      fileCount: computedFp.fileCount,
      note: 'SHA-256 fingerprint of HEAD and changed file contents to detect post-verification drift. Unsigned local fingerprint; not tamper-proof.',
    },
    attestation: {
      signed: false,
      storageLocation: input.storageLocation ?? (input.config.reports.storeInUserDir ? 'user-local' : 'repository-local'),
      trustLevel: 'local-unsigned',
      note: 'Stored outside repository when storeInUserDir is enabled, but unsigned. Cryptographic signing requires external key protection.',
    },
    changedFiles: input.changedFiles,
    testPlan: input.testPlan,
    riskFindings: input.riskFindings,
    securityFindings: input.securityFindings,
    tamperFindings,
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

export function determineExitCode(report: EvidenceReport, config: ProofvowConfig): ExitCode {
  if (report.overallStatus === 'dry_run') {
    return EXIT_CODES.SUCCESS;
  }

  if (report.checks.some((c) => c.status === 'cancelled')) {
    return EXIT_CODES.CANCELLED;
  }

  if (report.tamperFindings.some((t) => t.blocking)) {
    return EXIT_CODES.TAMPER_DETECTED;
  }

  if (report.summary.failed > 0 || report.summary.timedOut > 0) {
    return EXIT_CODES.VERIFICATION_FAILED;
  }

  if (hasBlockingSecurityFinding(report.securityFindings, config.security.failOnSeverity)) {
    return EXIT_CODES.SECURITY_FINDING;
  }

  if (
    hasBlockingPolicyViolation(report.policyViolations, config.thresholds.failOnPolicySeverity) ||
    hasBlockingRiskFinding(report.riskFindings, config.thresholds.failOnRiskSeverity)
  ) {
    return EXIT_CODES.POLICY_VIOLATION;
  }

  // Fail-closed: incomplete verification returns non-zero exit code by default
  if (report.overallStatus === 'incomplete' && config.thresholds.failOnIncomplete) {
    return EXIT_CODES.INCOMPLETE_VERIFICATION;
  }

  return EXIT_CODES.SUCCESS;
}
