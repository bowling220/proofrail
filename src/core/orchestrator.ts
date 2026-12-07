import { join } from 'node:path';
import type {
  ChangeScope,
  CheckCommand,
  CheckResult,
  EvidenceReport,
  GitRepositoryState,
  ProjectInfo,
  ProofvowConfig,
  TamperFinding,
} from '../core/types.js';
import { EXIT_CODES, type ExitCode } from '../core/exit-codes.js';
import { detectProjectAndChecks } from '../detection/project-detector.js';
import { analyzeTestIntelligence } from '../detection/test-intelligence.js';
import { buildEvidenceReport, determineExitCode } from '../evidence/report.js';
import { getGitDiffText, inspectGitRepository } from '../git/git-client.js';
import { createStagedSnapshot, readGitBlob, type SnapshotContext } from '../git/snapshot.js';
import { saveEvidenceReport } from '../history/history-store.js';
import {
  CONFIG_FILENAME,
  LEGACY_CONFIG_FILENAME,
  filterIgnoredFiles,
  loadProjectConfig,
  parseConfigYaml,
} from '../policies/config.js';
import { evaluatePolicies } from '../policies/evaluator.js';
import { analyzeChangeRisk } from '../risk/risk-analyzer.js';
import { runSecurityChecks } from '../security/security-scanner.js';
import { detectTampering, detectZeroTestExecutions } from '../security/tamper-detector.js';
import {
  checkRepositoryTrust,
  computeExecutionConfigHash,
  saveRepositoryTrust,
} from '../security/trust-store.js';
import { computeWorkingTreeFingerprint } from '../utils/hash.js';
import { createDefaultExecutionBackend, type ExecutionBackend } from '../utils/process.js';
import {
  buildVerificationPlan,
  executeVerificationPlan,
  type ExecutionHooks,
  type PlannedVerification,
} from '../verification/engine.js';

export interface VerificationRunOptions {
  cwd: string;
  scope?: ChangeScope;
  baseRef?: string;
  affected?: boolean;
  dryRun?: boolean;
  /** Explicitly approve executing discovered project commands for this run. */
  trust?: boolean;
  /** Persist trust approval into the user-local trust store when approved. */
  rememberTrust?: boolean;
  /** Explicitly allow modified .proofvow.yml / CI / script tamper findings for this run. */
  allowPolicyChange?: boolean;
  parallel?: boolean;
  timeoutSeconds?: number;
  saveReport?: boolean;
  backend?: ExecutionBackend;
  signal?: AbortSignal;
  hooks?: ExecutionHooks;
  requestApproval?: (commands: string[], reason: string) => Promise<boolean>;
}

export interface VerificationRunOutcome {
  exitCode: ExitCode;
  report: EvidenceReport;
  savedReportPath?: string;
  plan: PlannedVerification;
  git: GitRepositoryState;
  project: ProjectInfo;
  config: ProofvowConfig;
  untrustedBlocked?: boolean;
}

export async function runVerification(
  options: VerificationRunOptions,
): Promise<VerificationRunOutcome> {
  const git = await inspectGitRepository(options.cwd, {
    scope: options.scope,
    baseRef: options.baseRef,
  });

  const repoRoot = git.repoRoot;
  const baselineRef = options.baseRef ?? 'HEAD';
  const loaded = loadProjectConfig(repoRoot);
  let activeConfig: ProofvowConfig = loaded.config;
  const warnings: string[] = [...git.warnings, ...loaded.warnings];

  // If .proofvow.yml / .proofrail.yml was modified and --allow-policy-change is NOT set,
  // prefer the trusted baseline config from Git so an agent cannot disable checks via working-tree edits.
  if (git.isGitRepo && !git.isEmptyRepo && !options.allowPolicyChange) {
    const configChanged = git.changedFiles.some(
      (f) => f.path === CONFIG_FILENAME || f.path === LEGACY_CONFIG_FILENAME,
    );
    if (configChanged) {
      const baseCfgRaw =
        (await readGitBlob(repoRoot, `${baselineRef}:${CONFIG_FILENAME}`)) ??
        (await readGitBlob(repoRoot, `${baselineRef}:${LEGACY_CONFIG_FILENAME}`));
      if (baseCfgRaw !== null) {
        try {
          activeConfig = parseConfigYaml(baseCfgRaw, `${baselineRef}:${CONFIG_FILENAME}`);
          warnings.push(
            `Enforcing baseline policy configuration from ${baselineRef} because local config was modified. Pass --allow-policy-change after human review to use modified policies.`,
          );
        } catch {
          // Keep loaded config if baseline config is invalid; tamper detector still flags the edit
        }
      }
    }
  }

  const config: ProofvowConfig = {
    ...activeConfig,
    execution: {
      ...activeConfig.execution,
      parallel: options.parallel ?? activeConfig.execution.parallel,
      timeout: options.timeoutSeconds ?? activeConfig.execution.timeout,
    },
  };

  // Materialize exact staged Git index snapshot when verifying --staged
  let snapshot: SnapshotContext = {
    dir: repoRoot,
    kind: 'working-tree',
    isTemporary: false,
    note: 'Executed against local working tree (not a security sandbox).',
    cleanup: () => {},
  };

  if (git.scope === 'staged' && git.isGitRepo && !git.isEmptyRepo && git.changedFiles.length > 0) {
    snapshot = await createStagedSnapshot(repoRoot);
  }

  const executionDir = snapshot.dir;
  const backend = options.backend ?? createDefaultExecutionBackend();

  try {
    const { project, discoveredChecks } = detectProjectAndChecks(executionDir);
    const filteredChanges = filterIgnoredFiles(git.changedFiles, config.ignore);
    const diffText = git.isGitRepo
      ? await getGitDiffText(repoRoot, { scope: options.scope, baseRef: options.baseRef })
      : '';

    const testPlan = analyzeTestIntelligence(executionDir, project, filteredChanges, {
      forceFullSuite: options.scope === 'all',
    });
    const riskFindings = analyzeChangeRisk({
      rootDir: executionDir,
      changedFiles: filteredChanges,
      diffText,
    });
    const securityFindings = runSecurityChecks(executionDir, filteredChanges, config.security);
    const rawTamperFindings = await detectTampering({
      repoRoot,
      scanRoot: executionDir,
      isGitRepo: git.isGitRepo,
      isEmptyRepo: git.isEmptyRepo,
      baselineRef,
      changedFiles: git.changedFiles,
    });

    const tamperFindings: TamperFinding[] = options.allowPolicyChange
      ? rawTamperFindings.map((t) => ({ ...t, blocking: false }))
      : rawTamperFindings;

    // Workspace-scoped execution when --affected is requested in a monorepo
    let effectiveDiscoveredChecks: CheckCommand[] = discoveredChecks;
    const affectedWorkspaces = testPlan.affectedWorkspaces ?? [];
    if (options.affected && project.workspaces.length > 0 && affectedWorkspaces.length > 0) {
      const wsChecks: CheckCommand[] = [];
      for (const wsPath of affectedWorkspaces) {
        const wsMeta = project.workspaces.find((w) => w.path === wsPath);
        const wsResult = detectProjectAndChecks(join(executionDir, wsPath));
        for (const chk of wsResult.discoveredChecks) {
          wsChecks.push({
            ...chk,
            id: `${wsMeta?.name ?? wsPath}::${chk.id}`,
            name: `[${wsMeta?.name ?? wsPath}] ${chk.name}`,
          });
        }
      }
      if (wsChecks.length > 0) {
        effectiveDiscoveredChecks = wsChecks;
      }
    }

    const plan = buildVerificationPlan(executionDir, effectiveDiscoveredChecks, config);
    const configFingerprint = computeExecutionConfigHash(repoRoot, plan.commands, loaded.rawText);

    warnings.push(...project.warnings, ...testPlan.notes);

    const preFingerprint = computeWorkingTreeFingerprint(
      executionDir,
      git.commitHash,
      filteredChanges,
    ).value;

    // Dry run: build report without executing commands
    if (options.dryRun) {
      const dryChecks: CheckResult[] = plan.commands.map((cmd) => ({
        id: cmd.id,
        name: cmd.name,
        category: cmd.category,
        displayCommand: cmd.displayCommand,
        status: 'skipped',
        exitCode: null,
        durationMs: 0,
        stdout: '',
        stderr: '',
        reason: 'Dry run: command not executed.',
        startedAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
      }));

      const report = buildEvidenceReport({
        git,
        project: { ...project, rootDir: repoRoot },
        changedFiles: filteredChanges,
        testPlan,
        riskFindings,
        securityFindings,
        tamperFindings,
        checks: dryChecks,
        skippedChecks: plan.skipped,
        policyViolations: [],
        warnings,
        config,
        dryRun: true,
        snapshotKind: snapshot.kind,
        executionBackend: backend.id,
        preFingerprint,
        postFingerprint: preFingerprint,
        configFingerprint,
        snapshotNote: snapshot.note,
      });

      return {
        exitCode: EXIT_CODES.SUCCESS,
        report,
        plan,
        git,
        project: { ...project, rootDir: repoRoot },
        config,
      };
    }

    // Out-of-repo Trust Gate (repository .proofvow.yml `trusted: true` is NEVER honored!)
    const trustCheck = checkRepositoryTrust(repoRoot, configFingerprint);
    let approved = Boolean(options.trust || trustCheck.trusted);

    if (!approved && plan.commands.length > 0 && options.requestApproval) {
      approved = await options.requestApproval(
        plan.commands.map((c) => c.displayCommand),
        trustCheck.reason,
      );
      if (approved && options.rememberTrust) {
        saveRepositoryTrust(repoRoot, configFingerprint, plan.commands);
      }
    } else if (options.trust && options.rememberTrust && plan.commands.length > 0) {
      saveRepositoryTrust(repoRoot, configFingerprint, plan.commands);
    }

    if (!approved && plan.commands.length > 0) {
      warnings.push(
        `Execution blocked: ${trustCheck.reason} Run "proofvow trust" to approve in your user-local trust store, or pass --trust for a single run.`,
      );
      const report = buildEvidenceReport({
        git,
        project: { ...project, rootDir: repoRoot },
        changedFiles: filteredChanges,
        testPlan,
        riskFindings,
        securityFindings,
        tamperFindings,
        checks: [],
        skippedChecks: [
          ...plan.skipped,
          ...plan.commands.map((c) => ({
            id: c.id,
            name: c.name,
            category: c.category,
            reason: 'Blocked: untrusted repository execution configuration.',
          })),
        ],
        policyViolations: [],
        warnings,
        config,
        snapshotKind: snapshot.kind,
        executionBackend: backend.id,
        preFingerprint,
        postFingerprint: preFingerprint,
        configFingerprint,
        snapshotNote: snapshot.note,
      });

      return {
        exitCode: EXIT_CODES.UNTRUSTED_EXECUTION,
        report,
        plan,
        git,
        project: { ...project, rootDir: repoRoot },
        config,
        untrustedBlocked: true,
      };
    }

    const checkResults = await executeVerificationPlan(plan, {
      config,
      backend,
      signal: options.signal,
      hooks: options.hooks,
    });

    const postFingerprint = computeWorkingTreeFingerprint(
      executionDir,
      git.commitHash,
      filteredChanges,
    ).value;

    const zeroTestFindings = detectZeroTestExecutions(checkResults);
    const allTamperFindings = [...tamperFindings, ...zeroTestFindings];
    const policyViolations = evaluatePolicies(config.policies, filteredChanges, checkResults);

    const report = buildEvidenceReport({
      git,
      project: { ...project, rootDir: repoRoot },
      changedFiles: filteredChanges,
      testPlan,
      riskFindings,
      securityFindings,
      tamperFindings: allTamperFindings,
      checks: checkResults,
      skippedChecks: plan.skipped,
      policyViolations,
      warnings,
      config,
      snapshotKind: snapshot.kind,
      executionBackend: backend.id,
      preFingerprint,
      postFingerprint,
      configFingerprint,
      snapshotNote: snapshot.note,
      storageLocation: config.reports.storeInUserDir ? 'user-local' : 'repository-local',
    });

    let savedReportPath: string | undefined;
    const shouldSave = options.saveReport ?? config.reports.saveHistory;
    if (shouldSave) {
      savedReportPath = saveEvidenceReport(
        repoRoot,
        report,
        config.reports.retentionLimit,
        config.reports.storeInUserDir,
      );
    }

    const exitCode = determineExitCode(report, config);

    return {
      exitCode,
      report,
      savedReportPath,
      plan,
      git,
      project: { ...project, rootDir: repoRoot },
      config,
    };
  } finally {
    snapshot.cleanup();
  }
}
