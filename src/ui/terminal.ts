import chalk, { Chalk } from 'chalk';
import type {
  CheckStatus,
  EvidenceReport,
  GitRepositoryState,
  ProjectInfo,
  RiskSeverity,
  SecuritySeverity,
  StoredReportMeta,
} from '../core/types.js';
import type { AiExplanation } from '../providers/ai-provider.js';
import type { ReportComparison, RecurringFailure } from '../history/history-store.js';

export interface RenderOptions {
  plain?: boolean;
}

function getChalk(plain = false) {
  if (plain || process.env.NO_COLOR !== undefined || !process.stdout.isTTY) {
    return new Chalk({ level: 0 });
  }
  return chalk;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

function statusBadge(status: CheckStatus, c: ReturnType<typeof getChalk>): string {
  switch (status) {
    case 'passed':
      return c.green.bold('[PASS]');
    case 'failed':
      return c.red.bold('[FAIL]');
    case 'timed_out':
      return c.red.bold('[TIMEOUT]');
    case 'skipped':
      return c.yellow.bold('[SKIP]');
    case 'unavailable':
      return c.yellow.bold('[UNAVAILABLE]');
    case 'cancelled':
      return c.yellow.bold('[CANCELLED]');
  }
}

function severityBadge(
  severity: RiskSeverity | SecuritySeverity,
  c: ReturnType<typeof getChalk>,
): string {
  switch (severity) {
    case 'critical':
      return c.bgRed.white.bold('[CRITICAL]');
    case 'high':
      return c.red.bold('[HIGH]');
    case 'medium':
      return c.yellow.bold('[MEDIUM]');
    case 'low':
      return c.cyan('[LOW]');
    case 'info':
      return c.dim('[INFO]');
  }
}

export function renderHomeScreen(input: {
  version: string;
  git: GitRepositoryState;
  project: ProjectInfo;
  configExists: boolean;
  configTrusted: boolean;
  lastRun: StoredReportMeta | null;
  options?: RenderOptions;
}): string {
  const c = getChalk(input.options?.plain);
  const lines: string[] = [];

  lines.push('');
  lines.push(c.bold.cyan(`PROOFVOW v${input.version}`) + c.dim('  —  Trust the evidence, not the agent.'));
  lines.push(c.dim('='.repeat(64)));
  lines.push(`Repository    : ${c.bold(input.project.name)} (${input.project.rootDir})`);
  lines.push(
    `Git branch    : ${
      input.git.isGitRepo
        ? input.git.detachedHead
          ? `detached HEAD (${input.git.shortCommitHash ?? 'none'})`
          : `${input.git.branch ?? 'unborn'} (${input.git.shortCommitHash ?? 'no commits'})`
        : 'Not a Git repository'
    }`,
  );
  lines.push(
    `Project type  : ${input.project.projectType} | Package manager: ${input.project.packageManager}`,
  );
  lines.push(
    `Changes       : ${input.git.changedFiles.length} file(s) (+${input.git.totalAdditions} / -${input.git.totalDeletions})`,
  );
  lines.push(
    `Configuration : ${
      input.configExists
        ? input.configTrusted
          ? '.proofvow.yml found [TRUSTED in user-local trust store]'
          : '.proofvow.yml found [UNTRUSTED — run "proofvow trust" or pass --trust]'
        : 'Not initialized (run "proofvow init")'
    }`,
  );

  if (input.lastRun) {
    const staleTag = input.lastRun.stale ? ' [STALE — repo changed since run]' : ' [CURRENT]';
    lines.push(
      `Last run      : [${input.lastRun.overallStatus.toUpperCase()}] ${input.lastRun.timestamp} (${formatDuration(input.lastRun.totalDurationMs)})${staleTag}`,
    );
  } else {
    lines.push('Last run      : None recorded yet');
  }

  lines.push(c.dim('-'.repeat(64)));
  if (!input.configExists) {
    lines.push(c.bold('Quick Start (60 seconds):'));
    lines.push('  1. Run "proofvow init" to inspect your project and create .proofvow.yml');
    lines.push('  2. Run "proofvow trust" to approve commands in your user-local trust store');
    lines.push('  3. Run "proofvow check" to verify your changes with real exit codes');
    lines.push('');
  }
  lines.push(c.bold('Available actions:'));
  lines.push('  proofvow check                    Verify working-tree changes');
  lines.push('  proofvow check --staged           Verify exact staged Git index snapshot');
  lines.push('  proofvow check --all              Run full repository verification');
  lines.push('  proofvow check --dry-run          Preview plan without running commands');
  lines.push('  proofvow init                     Guided project setup (.proofvow.yml)');
  lines.push('  proofvow trust / untrust          Manage user-local trust approvals');
  lines.push('  proofvow ci init                  Generate GitHub Actions PR workflow');
  lines.push('  proofvow hook install             Install local pre-commit hook');
  lines.push('  proofvow status                   Show repository & configuration status');
  lines.push('  proofvow history                  View local verification history');
  lines.push('  proofvow report --format html     Inspect or export evidence report');
  lines.push('  proofvow explain                  Explain findings and recommended actions');
  lines.push('  proofvow doctor                   Diagnose local environment');
  lines.push('');
  lines.push(c.dim('Docs: https://bowling220.github.io/proofvow/#/docs'));
  lines.push('');

  return lines.join('\n');
}

export function renderQuietSummary(report: EvidenceReport): string {
  const status = `[${report.overallStatus.toUpperCase()}]`;
  const counts = `${report.summary.passed} pass, ${report.summary.failed + report.summary.timedOut} fail, ${report.summary.skipped} skip`;
  const extras: string[] = [];
  if (report.securityFindings.length > 0) {
    extras.push(`${report.securityFindings.length} sec`);
  }
  if (report.policyViolations.length > 0) {
    extras.push(`${report.policyViolations.length} policy`);
  }
  const extraStr = extras.length > 0 ? ` | ${extras.join(', ')}` : '';
  return `${status} ${report.repository.name} | ${counts}${extraStr} | ${formatDuration(report.summary.totalDurationMs)} | ${report.reportId}`;
}

export function renderEvidenceReport(
  report: EvidenceReport,
  options: RenderOptions = {},
): string {
  const c = getChalk(options.plain);
  const lines: string[] = [];

  lines.push('');
  lines.push(c.bold.cyan(`PROOFVOW VERIFICATION REPORT`) + c.dim(` (${report.reportId})`));
  lines.push(c.dim('='.repeat(70)));

  const overallLabel =
    report.overallStatus === 'passed'
      ? c.green.bold('[PASSED]')
      : report.overallStatus === 'failed'
        ? c.red.bold('[FAILED]')
        : report.overallStatus === 'dry_run'
          ? c.cyan.bold('[DRY RUN]')
          : c.yellow.bold('[INCOMPLETE]');

  lines.push(`Overall Status : ${overallLabel}`);
  lines.push(`Repository     : ${report.repository.name} | Branch: ${report.repository.branch ?? 'n/a'} | Commit: ${report.repository.shortCommitHash ?? 'none'}`);
  lines.push(`Project        : ${report.project.projectType} (${report.project.packageManager}) | Scope: ${report.repository.scope}${report.repository.baseRef ? ` (${report.repository.baseRef})` : ''}`);
  lines.push(`Fingerprint    : sha256:${report.fingerprint.value.slice(0, 16)}... (${report.fingerprint.fileCount} changed file(s))`);
  lines.push(`Duration       : ${formatDuration(report.summary.totalDurationMs)}`);

  // Checks section
  lines.push('');
  lines.push(c.bold('Verification Checks'));
  lines.push(c.dim('-'.repeat(70)));
  if (report.checks.length === 0) {
    lines.push('  No commands executed.');
  } else {
    for (const check of report.checks) {
      const badge = statusBadge(check.status, c);
      const exitStr = check.exitCode !== null ? `exit ${check.exitCode}` : 'no exit code';
      lines.push(
        `  ${badge} ${check.name} (${formatDuration(check.durationMs)}, ${exitStr})`,
      );
      lines.push(`         Command: ${check.displayCommand}`);
      if (check.reason) {
        lines.push(`         Detail : ${check.reason}`);
      }
      if (check.status === 'failed' || check.status === 'timed_out') {
        const snippet = (check.stderr || check.stdout).trim().split(/\r?\n/).slice(-6);
        if (snippet.length > 0 && snippet[0]) {
          lines.push('         Output tail:');
          for (const sLine of snippet) {
            lines.push(`           | ${sLine}`);
          }
        }
      }
    }
  }

  if (report.skippedChecks.length > 0) {
    lines.push('');
    lines.push(c.bold('Skipped Checks (never counted as passing)'));
    for (const s of report.skippedChecks) {
      lines.push(`  ${c.yellow.bold('[SKIP]')} ${s.name} — ${s.reason}`);
    }
  }

  // Tamper / integrity findings
  if (report.tamperFindings && report.tamperFindings.length > 0) {
    lines.push('');
    lines.push(c.bold('Verification Integrity / Tamper Findings'));
    lines.push(c.dim('-'.repeat(70)));
    for (const t of report.tamperFindings) {
      lines.push(`  ${severityBadge(t.severity, c)} ${t.title}${t.blocking ? ' [BLOCKING]' : ''}`);
      lines.push(`         ${t.explanation}`);
      if (t.files.length > 0) {
        lines.push(`         Files : ${t.files.slice(0, 5).join(', ')}`);
      }
    }
  }

  // Policy violations
  if (report.policyViolations.length > 0) {
    lines.push('');
    lines.push(c.bold('Policy Violations'));
    lines.push(c.dim('-'.repeat(70)));
    for (const v of report.policyViolations) {
      lines.push(`  ${severityBadge(v.severity, c)} ${v.policyName}`);
      lines.push(`         ${v.reason}`);
      lines.push(`         Files: ${v.matchedFiles.slice(0, 5).join(', ')}`);
    }
  }

  // Security findings
  if (report.securityFindings.length > 0) {
    lines.push('');
    lines.push(c.bold('Security Findings (Heuristic — not a complete security audit)'));
    lines.push(c.dim('-'.repeat(70)));
    for (const f of report.securityFindings) {
      const loc = f.line ? `${f.file}:${f.line}` : f.file;
      lines.push(`  ${severityBadge(f.severity, c)} ${f.title} (${loc})`);
      if (f.redactedMatch) {
        lines.push(`         Match : ${f.redactedMatch}`);
      }
      lines.push(`         Action: ${f.recommendation}`);
    }
  }

  // Risk findings
  if (report.riskFindings.length > 0) {
    lines.push('');
    lines.push(c.bold('Change-Risk Analysis (Heuristic)'));
    lines.push(c.dim('-'.repeat(70)));
    for (const r of report.riskFindings) {
      lines.push(`  ${severityBadge(r.severity, c)} ${r.title}`);
      lines.push(`         ${r.explanation}`);
      lines.push(`         Files : ${r.files.slice(0, 5).join(', ')}`);
    }
  }

  // Test intelligence
  lines.push('');
  lines.push(c.bold('Test Intelligence'));
  lines.push(c.dim('-'.repeat(70)));
  lines.push(`  Strategy   : ${report.testPlan.strategy} (confidence: ${report.testPlan.confidence})`);
  lines.push(`  Rationale  : ${report.testPlan.rationale}`);
  if (report.testPlan.affectedWorkspaces && report.testPlan.affectedWorkspaces.length > 0) {
    lines.push(`  Workspaces : ${report.testPlan.affectedWorkspaces.join(', ')}`);
  }
  if (report.testPlan.potentiallyUntestedFiles.length > 0) {
    lines.push(
      `  Unmatched  : ${report.testPlan.potentiallyUntestedFiles.slice(0, 8).join(', ')} (heuristic; does not prove lack of coverage)`,
    );
  }

  // Warnings
  if (report.warnings.length > 0) {
    lines.push('');
    lines.push(c.bold('Warnings'));
    for (const w of report.warnings) {
      lines.push(`  [WARN] ${w}`);
    }
  }

  lines.push('');
  lines.push(
    c.bold(
      `Summary: ${report.summary.passed} passed, ${report.summary.failed} failed, ${report.summary.timedOut} timed out, ${report.summary.skipped} skipped, ${report.summary.unavailable} unavailable`,
    ),
  );
  lines.push(c.dim(report.disclaimer));
  lines.push('');

  return lines.join('\n');
}

export function renderHistoryList(
  entries: StoredReportMeta[],
  corruptFiles: string[],
  recurring: RecurringFailure[],
  options: RenderOptions = {},
): string {
  const c = getChalk(options.plain);
  const lines: string[] = [];

  lines.push('');
  lines.push(c.bold.cyan('PROOFVOW VERIFICATION HISTORY'));
  lines.push(c.dim('='.repeat(70)));

  if (entries.length === 0) {
    lines.push('  No verification reports saved yet. Run "proofrail check" to create one.');
  } else {
    for (const entry of entries) {
      const statusTag = `[${entry.overallStatus.toUpperCase()}]`;
      const staleTag = entry.stale ? ' [STALE]' : entry.stale === false ? ' [CURRENT]' : '';
      lines.push(
        `  ${statusTag.padEnd(12)} ${entry.reportId}  ${entry.branch ?? 'n/a'}  ${formatDuration(entry.totalDurationMs)}  (${entry.passedCount} pass / ${entry.failedCount} fail)${staleTag}`,
      );
    }
  }

  if (recurring.length > 0) {
    lines.push('');
    lines.push(c.bold('Recurring Failures'));
    for (const r of recurring) {
      lines.push(`  [RECURRING] ${r.checkName}: failed ${r.failureCount} times (last: ${r.lastFailedAt})`);
    }
  }

  if (corruptFiles.length > 0) {
    lines.push('');
    lines.push(c.yellow(`[WARN] Skipped ${corruptFiles.length} corrupt or unreadable history file(s): ${corruptFiles.join(', ')}`));
  }

  lines.push('');
  return lines.join('\n');
}

export function renderComparison(
  cmp: ReportComparison,
  options: RenderOptions = {},
): string {
  const c = getChalk(options.plain);
  const lines: string[] = [];

  lines.push('');
  lines.push(c.bold.cyan('PROOFVOW REPORT COMPARISON'));
  lines.push(c.dim('='.repeat(70)));
  lines.push(`Older Report   : ${cmp.olderReportId}`);
  lines.push(`Newer Report   : ${cmp.newerReportId}`);
  lines.push(`Overall Status : ${cmp.statusChanged}`);
  lines.push(`Duration Delta : ${cmp.durationDeltaMs >= 0 ? '+' : ''}${formatDuration(cmp.durationDeltaMs)}`);
  lines.push(`Risk Delta     : ${cmp.riskCountDelta >= 0 ? '+' : ''}${cmp.riskCountDelta}`);
  lines.push(`Security Delta : ${cmp.securityCountDelta >= 0 ? '+' : ''}${cmp.securityCountDelta}`);
  if (cmp.newlyFailedChecks.length > 0) {
    lines.push(`Newly Failing  : ${cmp.newlyFailedChecks.join(', ')}`);
  }
  if (cmp.newlyPassedChecks.length > 0) {
    lines.push(`Newly Passing  : ${cmp.newlyPassedChecks.join(', ')}`);
  }
  lines.push('');
  return lines.join('\n');
}

export function renderExplanation(
  explanation: AiExplanation,
  options: RenderOptions = {},
): string {
  const c = getChalk(options.plain);
  const lines: string[] = [];

  lines.push('');
  lines.push(c.bold.cyan(`PROOFVOW EXPLANATION (${explanation.provider}${explanation.model ? `:${explanation.model}` : ''})`));
  lines.push(c.dim('='.repeat(70)));
  lines.push(explanation.summary);
  if (explanation.suggestedActions.length > 0) {
    lines.push('');
    lines.push(c.bold('Recommended Next Steps:'));
    for (const action of explanation.suggestedActions) {
      lines.push(`  - ${action}`);
    }
  }
  lines.push('');
  lines.push(c.dim(explanation.disclaimer));
  lines.push('');
  return lines.join('\n');
}
