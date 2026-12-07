import type { EvidenceReport } from '../core/types.js';

export interface AiExplanation {
  provider: string;
  model?: string;
  summary: string;
  suggestedActions: string[];
  disclaimer: string;
}

/**
 * Clean interface for optional local or future AI providers.
 * AI providers may ONLY assist with explaining findings, summarizing changes,
 * and suggesting remediation — they must NEVER determine verification pass/fail.
 */
export interface AiProvider {
  readonly id: string;
  isAvailable(): Promise<boolean>;
  explainReport(report: EvidenceReport): Promise<AiExplanation>;
}

export class DeterministicExplainer implements AiProvider {
  readonly id = 'deterministic';

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async explainReport(report: EvidenceReport): Promise<AiExplanation> {
    const lines: string[] = [];
    const actions: string[] = [];

    lines.push(
      `Verification status is "${report.overallStatus.toUpperCase()}" for ${report.repository.name} (${report.changedFiles.length} changed file(s)).`,
    );

    const failedChecks = report.checks.filter(
      (c) => c.status === 'failed' || c.status === 'timed_out',
    );
    if (failedChecks.length > 0) {
      lines.push(
        `${failedChecks.length} check(s) did not pass: ${failedChecks.map((c) => `${c.name} [${c.status}]`).join(', ')}.`,
      );
      for (const check of failedChecks) {
        actions.push(`Inspect and fix "${check.name}" (${check.displayCommand}): ${check.reason ?? 'non-zero exit code'}`);
      }
    } else if (report.summary.passed > 0) {
      lines.push(`All ${report.summary.passed} executed check(s) passed.`);
    } else {
      lines.push('No verification commands passed (checks were skipped, unavailable, or dry-run).');
      actions.push('Ensure verification scripts are configured in package.json or .proofrail.yml.');
    }

    if (report.securityFindings.length > 0) {
      lines.push(
        `Security scanner flagged ${report.securityFindings.length} heuristic finding(s).`,
      );
      for (const finding of report.securityFindings.slice(0, 5)) {
        actions.push(`[${finding.severity.toUpperCase()}] ${finding.title} in ${finding.file}: ${finding.recommendation}`);
      }
    }

    if (report.policyViolations.length > 0) {
      lines.push(`${report.policyViolations.length} project policy violation(s) detected.`);
      for (const violation of report.policyViolations) {
        actions.push(`Satisfy policy "${violation.policyName}": ${violation.missingOrFailedChecks.join(', ')}`);
      }
    }

    if (report.riskFindings.length > 0) {
      const highRisks = report.riskFindings.filter((r) => r.severity === 'high');
      lines.push(
        `Change-risk analyzer flagged ${report.riskFindings.length} heuristic risk signal(s) (${highRisks.length} high).`,
      );
      for (const risk of highRisks.slice(0, 3)) {
        if (risk.recommendation) {
          actions.push(`[HIGH RISK] ${risk.title}: ${risk.recommendation}`);
        }
      }
    }

    if (report.testPlan.potentiallyUntestedFiles.length > 0) {
      actions.push(
        `Consider adding or verifying tests for: ${report.testPlan.potentiallyUntestedFiles.slice(0, 5).join(', ')}`,
      );
    }

    if (actions.length === 0) {
      actions.push('Review the diff manually for logic and edge cases not covered by automated checks.');
    }

    return {
      provider: this.id,
      summary: lines.join(' '),
      suggestedActions: actions,
      disclaimer: 'Generated deterministically from local verification evidence without an AI model.',
    };
  }
}
