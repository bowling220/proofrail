import { join } from 'node:path';
import type {
  ChangeScope,
  CheckCommand,
  CheckResult,
  EvidenceReport,
  GitRepositoryState,
  ProjectInfo,
  ProofrailConfig,
} from '../core/types.js';
import { EXIT_CODES, type ExitCode } from '../core/exit-codes.js';
import { detectProjectAndChecks } from '../detection/project-detector.js';
import { analyzeTestIntelligence } from '../detection/test-intelligence.js';
import { buildEvidenceReport, determineExitCode } from '../evidence/report.js';
import { getGitDiffText, inspectGitRepository } from '../git/git-client.js';
import { saveEvidenceReport } from '../history/history-store.js';
import { filterIgnoredFiles, loadProjectConfig } from '../policies/config.js';
import { evaluatePolicies } from '../policies/evaluator.js';
import { analyzeChangeRisk } from '../risk/risk-analyzer.js';
import { runSecurityChecks } from '../security/security-scanner.js';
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
  trust?: boolean;
  parallel?: boolean;
  timeoutSeconds?: number;
  saveReport?: boolean;
  signal?: AbortSignal;
  hooks?: ExecutionHooks;
  requestApproval?: (commands: string[]) => Promise<boolean>;
}

export interface VerificationRunOutcome {
  exitCode: ExitCode;
  report: EvidenceReport;
  savedReportPath?: string;
  plan: PlannedVerification;
  git: GitRepositoryState;
  project: ProjectInfo;
  config: ProofrailConfig;
  untrustedBlocked?: boolean;
}

export async function runVerification(
  options: VerificationRunOptions,
): Promise<VerificationRunOutcome> {
  const git = await inspectGitRepository(options.cwd, {
    scope: options.scope,
    baseRef: options.baseRef,
  });

  const rootDir = git.repoRoot;
  const { config: loadedConfig } = loadProjectConfig(rootDir);
  const config: ProofrailConfig = {
    ...loadedConfig,
    execution: {
      ...loadedConfig.execution,
      parallel: options.parallel ?? loadedConfig.execution.parallel,
      timeout: options.timeoutSeconds ?? loadedConfig.execution.timeout,
    },
  };

  const { project, discoveredChecks } = detectProjectAndChecks(rootDir);
  const filteredChanges = filterIgnoredFiles(git.changedFiles, config.ignore);
  const diffText = git.isGitRepo
    ? await getGitDiffText(rootDir, { scope: options.scope, baseRef: options.baseRef })
    : '';

  const testPlan = analyzeTestIntelligence(rootDir, project, filteredChanges, {
    forceFullSuite: options.scope === 'all',
  });
  const riskFindings = analyzeChangeRisk({
    rootDir,
    changedFiles: filteredChanges,
    diffText,
  });
  const securityFindings = runSecurityChecks(rootDir, filteredChanges, config.security);

  // Workspace-scoped execution when --affected is requested in a monorepo
  let effectiveDiscoveredChecks: CheckCommand[] = discoveredChecks;
  const affectedWorkspaces = testPlan.affectedWorkspaces ?? [];
  if (options.affected && project.workspaces.length > 0 && affectedWorkspaces.length > 0) {
    const wsChecks: CheckCommand[] = [];
    for (const wsPath of affectedWorkspaces) {
      const wsMeta = project.workspaces.find((w) => w.path === wsPath);
      const wsResult = detectProjectAndChecks(join(rootDir, wsPath));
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

  const plan = buildVerificationPlan(rootDir, effectiveDiscoveredChecks, config);

  const warnings: string[] = [...git.warnings, ...project.warnings, ...testPlan.notes];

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
      project,
      changedFiles: filteredChanges,
      testPlan,
      riskFindings,
      securityFindings,
      checks: dryChecks,
      skippedChecks: plan.skipped,
      policyViolations: [],
      warnings,
      config,
      dryRun: true,
    });

    return {
      exitCode: EXIT_CODES.SUCCESS,
      report,
      plan,
      git,
      project,
      config,
    };
  }

  // Trust gate before executing any project commands
  let approved = Boolean(options.trust || config.trusted);
  if (!approved && plan.commands.length > 0 && options.requestApproval) {
    approved = await options.requestApproval(plan.commands.map((c) => c.displayCommand));
  }

  if (!approved && plan.commands.length > 0) {
    warnings.push(
      'Execution blocked: project commands require explicit approval. Pass --trust, approve interactively, or set "trusted: true" in .proofrail.yml after reviewing project scripts.',
    );
    const report = buildEvidenceReport({
      git,
      project,
      changedFiles: filteredChanges,
      testPlan,
      riskFindings,
      securityFindings,
      checks: [],
      skippedChecks: [
        ...plan.skipped,
        ...plan.commands.map((c) => ({
          id: c.id,
          name: c.name,
          category: c.category,
          reason: 'Blocked: untrusted project configuration.',
        })),
      ],
      policyViolations: [],
      warnings,
      config,
    });

    return {
      exitCode: EXIT_CODES.UNTRUSTED_EXECUTION,
      report,
      plan,
      git,
      project,
      config,
      untrustedBlocked: true,
    };
  }

  const checkResults = await executeVerificationPlan(plan, {
    config,
    signal: options.signal,
    hooks: options.hooks,
  });

  const policyViolations = evaluatePolicies(config.policies, filteredChanges, checkResults);

  const report = buildEvidenceReport({
    git,
    project,
    changedFiles: filteredChanges,
    testPlan,
    riskFindings,
    securityFindings,
    checks: checkResults,
    skippedChecks: plan.skipped,
    policyViolations,
    warnings,
    config,
  });

  let savedReportPath: string | undefined;
  const shouldSave = options.saveReport ?? config.reports.saveHistory;
  if (shouldSave) {
    savedReportPath = saveEvidenceReport(rootDir, report, config.reports.retentionLimit);
  }

  const exitCode = determineExitCode(report, config);

  return {
    exitCode,
    report,
    savedReportPath,
    plan,
    git,
    project,
    config,
  };
}
