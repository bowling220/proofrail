import picomatch from 'picomatch';
import type {
  ChangedFile,
  CheckResult,
  PolicyRuleConfig,
  PolicyViolation,
  RiskSeverity,
} from '../core/types.js';
import { toPosixPath } from '../utils/paths.js';

const SEVERITY_RANK: Record<RiskSeverity, number> = {
  info: 0,
  low: 1,
  medium: 2,
  high: 3,
};

function matchesRequirement(req: string, check: CheckResult): boolean {
  const normalized = req.toLowerCase();
  if (check.category === normalized || check.name.toLowerCase() === normalized || check.id.toLowerCase() === normalized) {
    return true;
  }
  // Treat unit-tests or integration-tests as contributing to `tests`
  if (normalized === 'tests' && (check.category === 'unit-tests' || check.category === 'integration-tests')) {
    return true;
  }
  return false;
}

export function evaluatePolicies(
  policies: PolicyRuleConfig[],
  changedFiles: ChangedFile[],
  checkResults: CheckResult[],
): PolicyViolation[] {
  const violations: PolicyViolation[] = [];

  for (const policy of policies) {
    const matchers = policy.paths.map((p) => picomatch(p, { dot: true }));
    const matchedFiles = changedFiles
      .map((f) => toPosixPath(f.path))
      .filter((path) => matchers.some((isMatch) => isMatch(path)));

    if (matchedFiles.length === 0) {
      continue;
    }

    const missingOrFailed: string[] = [];
    for (const req of policy.require) {
      const matchingChecks = checkResults.filter((c) => matchesRequirement(req, c));
      if (matchingChecks.length === 0) {
        missingOrFailed.push(`${req} (not configured or not run)`);
        continue;
      }

      // Every matching check must have passed; skipped/unavailable/failed/timed_out never satisfy a policy.
      const anyPassed = matchingChecks.some((c) => c.status === 'passed');
      const anyFailed = matchingChecks.some(
        (c) => c.status === 'failed' || c.status === 'timed_out' || c.status === 'cancelled',
      );
      if (!anyPassed || anyFailed) {
        const statuses = matchingChecks.map((c) => c.status).join(', ');
        missingOrFailed.push(`${req} (${statuses})`);
      }
    }

    if (missingOrFailed.length > 0) {
      violations.push({
        policyName: policy.name,
        severity: policy.severity,
        matchedFiles,
        missingOrFailedChecks: missingOrFailed,
        reason: `Policy "${policy.name}" triggered by ${matchedFiles.length} file(s), but required check(s) did not pass: ${missingOrFailed.join('; ')}.`,
      });
    }
  }

  return violations;
}

export function hasBlockingPolicyViolation(
  violations: PolicyViolation[],
  threshold: RiskSeverity | 'none',
): boolean {
  if (threshold === 'none') {
    return false;
  }
  const minRank = SEVERITY_RANK[threshold];
  return violations.some((v) => SEVERITY_RANK[v.severity] >= minRank);
}
