export type ChangeStatus = 'added' | 'modified' | 'deleted' | 'renamed' | 'untracked';

export type ChangeScope = 'working-tree' | 'staged' | 'all' | 'base';

export interface ChangedFile {
  path: string;
  previousPath?: string;
  status: ChangeStatus;
  staged: boolean;
  unstaged: boolean;
  additions: number;
  deletions: number;
}

export interface GitRepositoryState {
  isGitRepo: boolean;
  repoRoot: string;
  branch: string | null;
  detachedHead: boolean;
  isEmptyRepo: boolean;
  commitHash: string | null;
  shortCommitHash: string | null;
  scope: ChangeScope;
  baseRef?: string;
  changedFiles: ChangedFile[];
  totalAdditions: number;
  totalDeletions: number;
  warnings: string[];
}

export type PackageManagerName = 'npm' | 'pnpm' | 'yarn' | 'bun' | 'unknown';

export interface WorkspacePackage {
  name: string;
  path: string;
  scripts: Record<string, string>;
}

export interface DetectedTooling {
  testFrameworks: string[];
  typeCheckers: string[];
  linters: string[];
  formatters: string[];
  buildTools: string[];
  securityTools: string[];
}

export interface ProjectInfo {
  rootDir: string;
  name: string;
  adapterId: string;
  supportTier?: 'supported' | 'experimental' | 'fallback';
  projectType: string;
  language: string;
  packageManager: PackageManagerName;
  hasPackageJson: boolean;
  hasNodeModules: boolean;
  scripts: Record<string, string>;
  workspaces: WorkspacePackage[];
  tooling: DetectedTooling;
  warnings: string[];
}

export type CheckCategory =
  | 'tests'
  | 'unit-tests'
  | 'integration-tests'
  | 'typecheck'
  | 'lint'
  | 'build'
  | 'format'
  | 'security'
  | 'custom';

export interface CheckCommand {
  id: string;
  name: string;
  category: CheckCategory;
  executable: string;
  args: string[];
  displayCommand: string;
  cwd: string;
  source: 'discovered' | 'config' | 'adapter';
  requiredByPolicy?: string[];
  timeoutSeconds?: number;
}

export type CheckStatus = 'passed' | 'failed' | 'skipped' | 'unavailable' | 'timed_out' | 'cancelled';

export interface CheckResult {
  id: string;
  name: string;
  category: CheckCategory;
  displayCommand: string;
  status: CheckStatus;
  exitCode: number | null;
  durationMs: number;
  stdout: string;
  stderr: string;
  reason?: string;
  timedOut?: boolean;
  startedAt: string;
  finishedAt: string;
}

export type RiskSeverity = 'info' | 'low' | 'medium' | 'high';

export interface RiskFinding {
  id: string;
  category: string;
  severity: RiskSeverity;
  title: string;
  explanation: string;
  files: string[];
  evidenceType: 'heuristic';
  recommendation?: string;
}

export type SecuritySeverity = 'low' | 'medium' | 'high' | 'critical';

export interface SecurityFinding {
  id: string;
  ruleId: string;
  severity: SecuritySeverity;
  title: string;
  explanation: string;
  file: string;
  line?: number;
  redactedMatch?: string;
  evidenceType: 'heuristic';
  recommendation: string;
}

export interface TestIntelligencePlan {
  relatedTestFiles: string[];
  potentiallyUntestedFiles: string[];
  affectedWorkspaces?: string[];
  prioritizedFiles?: string[];
  strategy: 'targeted' | 'full-suite' | 'none';
  rationale: string;
  recommendedChecks: string[];
  confidence: 'high' | 'medium' | 'low';
  notes: string[];
}

export interface TamperFinding {
  id: string;
  category: 'config-manipulation' | 'script-manipulation' | 'ci-manipulation' | 'test-manipulation' | 'source-mutation';
  severity: 'medium' | 'high' | 'critical';
  title: string;
  explanation: string;
  files: string[];
  blocking: boolean;
}

export interface PolicyRuleConfig {
  name: string;
  paths: string[];
  require: string[];
  severity: RiskSeverity;
  description?: string;
}

export interface CustomCheckConfig {
  name: string;
  command: string;
  category?: CheckCategory;
  timeout?: number;
  cwd?: string;
}

export interface ProofvowConfig {
  version: 1;
  /**
   * Ignored for authorization — repository files cannot grant execution trust.
   * Preserved only as a parsed field so legacy .proofrail.yml files emit a clear warning instead of crashing.
   */
  trusted?: boolean;
  verification: {
    tests: boolean;
    typecheck: boolean;
    lint: boolean;
    build: boolean;
    format: boolean;
  };
  execution: {
    timeout: number;
    parallel: boolean;
    maxConcurrency: number;
  };
  ignore: string[];
  policies: PolicyRuleConfig[];
  customChecks: CustomCheckConfig[];
  security: {
    detectSecrets: boolean;
    redactSecrets: boolean;
    failOnSeverity: SecuritySeverity | 'none';
    allowlistPaths: string[];
    allowlistPatterns: string[];
  };
  thresholds: {
    failOnPolicySeverity: RiskSeverity | 'none';
    failOnRiskSeverity: RiskSeverity | 'none';
    failOnIncomplete: boolean;
  };
  reports: {
    format: 'json' | 'text' | 'markdown' | 'html' | 'sarif';
    saveHistory: boolean;
    retentionLimit: number;
    storeInUserDir: boolean;
  };
  ai: {
    provider: 'none' | 'ollama';
    model?: string;
    /** Ignored from repo config unless explicitly authorized in user-local settings. */
    endpoint?: string;
  };
}

/** @deprecated Use ProofvowConfig */
export type ProofrailConfig = ProofvowConfig;

export interface PolicyViolation {
  policyName: string;
  severity: RiskSeverity;
  matchedFiles: string[];
  missingOrFailedChecks: string[];
  reason: string;
}

export type OverallStatus = 'passed' | 'failed' | 'incomplete' | 'dry_run';

export interface EvidenceReport {
  schemaVersion: '1.1.0';
  reportId: string;
  proofvowVersion: string;
  /** @deprecated Alias kept for backward compatibility with 1.0.0 consumers */
  proofrailVersion: string;
  timestamp: string;
  repository: {
    name: string;
    rootDir: string;
    isGitRepo: boolean;
    branch: string | null;
    detachedHead: boolean;
    commitHash: string | null;
    shortCommitHash: string | null;
    scope: ChangeScope;
    baseRef?: string;
  };
  snapshot: {
    kind: 'staged-index' | 'working-tree';
    executionBackend: string;
    preFingerprint: string;
    postFingerprint: string;
    mutatedDuringRun: boolean;
    configFingerprint: string;
    note: string;
  };
  project: {
    adapterId: string;
    projectType: string;
    language: string;
    packageManager: PackageManagerName;
    workspacesCount: number;
  };
  fingerprint: {
    algorithm: 'sha256';
    value: string;
    fileCount: number;
    note: string;
  };
  attestation: {
    signed: boolean;
    storageLocation: 'user-local' | 'repository-local';
    trustLevel: 'local-unsigned' | 'locally-signed' | 'ci-oidc';
    note: string;
  };
  changedFiles: ChangedFile[];
  testPlan: TestIntelligencePlan;
  riskFindings: RiskFinding[];
  securityFindings: SecurityFinding[];
  tamperFindings: TamperFinding[];
  checks: CheckResult[];
  policyViolations: PolicyViolation[];
  skippedChecks: Array<{ id: string; name: string; category: CheckCategory; reason: string }>;
  warnings: string[];
  overallStatus: OverallStatus;
  summary: {
    passed: number;
    failed: number;
    skipped: number;
    unavailable: number;
    timedOut: number;
    totalDurationMs: number;
  };
  disclaimer: string;
}

export interface StoredReportMeta {
  reportId: string;
  filePath: string;
  timestamp: string;
  branch: string | null;
  shortCommitHash: string | null;
  overallStatus: OverallStatus;
  totalDurationMs: number;
  failedCount: number;
  passedCount: number;
  fingerprint: string;
  stale?: boolean;
}
