import { join } from 'node:path';
import type { ChangedFile, RiskFinding, RiskSeverity } from '../core/types.js';
import { isTestFile } from '../detection/test-intelligence.js';
import { readTextFileSafe } from '../utils/fs.js';
import { toPosixPath } from '../utils/paths.js';

interface PathRiskRule {
  id: string;
  category: string;
  severity: RiskSeverity;
  title: string;
  explanation: string;
  recommendation: string;
  pattern: RegExp;
}

const PATH_RISK_RULES: PathRiskRule[] = [
  {
    id: 'risk-auth',
    category: 'authentication',
    severity: 'high',
    title: 'Authentication logic modified',
    explanation: 'Changes touch files commonly associated with authentication flows (login, tokens, sessions, OAuth).',
    recommendation: 'Run authentication unit/integration tests and manually review token/session handling.',
    pattern: /(^|\/)(auth|authentication|login|logout|oauth|oidc|jwt|session|passport|sso|mfa)([/._-]|$)/i,
  },
  {
    id: 'risk-authz',
    category: 'authorization',
    severity: 'high',
    title: 'Authorization or access control modified',
    explanation: 'Changes touch files commonly associated with permissions, roles, or access-control guards.',
    recommendation: 'Verify least-privilege boundaries and role checks with dedicated authorization tests.',
    pattern: /(^|\/)(authz|authorization|rbac|acl|permissions?|roles?|guards?|policies)([/._-]|$)/i,
  },
  {
    id: 'risk-db-migration',
    category: 'database-migrations',
    severity: 'high',
    title: 'Database schema or migration modified',
    explanation: 'Schema or migration changes can cause downtime or data loss if applied without rollback verification.',
    recommendation: 'Verify migration reversibility and test against a disposable local database.',
    pattern: /(^|\/)(migrations?|prisma\/schema\.prisma|drizzle\/.*\.sql|.*\.sql$)/i,
  },
  {
    id: 'risk-payments',
    category: 'payment-processing',
    severity: 'high',
    title: 'Payment or billing logic modified',
    explanation: 'Changes affect payment, billing, checkout, or subscription files where defects carry direct financial impact.',
    recommendation: 'Verify idempotency, webhook signature checks, and amount calculations.',
    pattern: /(^|\/)(payment|payments|billing|stripe|checkout|invoice|subscriptions?|webhooks?\/stripe)([/._-]|$)/i,
  },
  {
    id: 'risk-env',
    category: 'environment-variables',
    severity: 'medium',
    title: 'Environment configuration file modified',
    explanation: 'Changes touch environment files that may expose secrets or alter runtime behavior across environments.',
    recommendation: 'Ensure no real secrets are committed and update .env.example if new variables were added.',
    pattern: /(^|\/)\.env(\.|$)/i,
  },
  {
    id: 'risk-dependencies',
    category: 'dependency-changes',
    severity: 'medium',
    title: 'Project dependencies or lockfile modified',
    explanation: 'Dependency updates can introduce breaking changes, supply-chain risks, or build regressions.',
    recommendation: 'Review added/updated packages, check lifecycle scripts, and run a full build.',
    pattern: /(^|\/)(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|npm-shrinkwrap\.json)$/i,
  },
  {
    id: 'risk-api',
    category: 'api-endpoints',
    severity: 'medium',
    title: 'API endpoints or contracts modified',
    explanation: 'Changes affect API routes, controllers, or schema definitions that external clients may depend on.',
    recommendation: 'Check backwards compatibility, input validation, and error handling.',
    pattern: /(^|\/)(api|routes|controllers|endpoints|handlers|graphql|openapi|swagger)([/._-]|$)/i,
  },
  {
    id: 'risk-infra',
    category: 'infrastructure',
    severity: 'medium',
    title: 'Infrastructure or deployment configuration modified',
    explanation: 'Changes affect container, cloud, or deployment configuration files.',
    recommendation: 'Validate configuration syntax and review exposed ports, permissions, and environment bindings.',
    pattern: /(^|\/)(Dockerfile|docker-compose\.ya?ml|.*\.tf$|terraform\/|k8s\/|helm\/|wrangler\.(toml|jsonc?)|vercel\.json|netlify\.toml|fly\.toml)/i,
  },
  {
    id: 'risk-cicd',
    category: 'ci-cd',
    severity: 'high',
    title: 'CI/CD workflow configuration modified',
    explanation: 'Workflow changes can weaken automated checks or expose CI secrets if misconfigured.',
    recommendation: 'Review workflow permissions, pinned action versions, and required status checks.',
    pattern: /(^|\/)(\.github\/workflows\/|\.gitlab-ci\.yml$|Jenkinsfile$|\.circleci\/)/i,
  },
];

interface ContentRiskRule {
  id: string;
  category: string;
  severity: RiskSeverity;
  title: string;
  explanation: string;
  recommendation: string;
  pattern: RegExp;
}

const CONTENT_RISK_RULES: ContentRiskRule[] = [
  {
    id: 'risk-disabled-checks',
    category: 'disabled-security-checks',
    severity: 'medium',
    title: 'Verification or security check appears disabled',
    explanation: 'Changed code contains directives that suppress linting, type checking, TLS validation, or test execution.',
    recommendation: 'Confirm each suppression is strictly necessary and documented.',
    pattern: /(@ts-nocheck|@ts-ignore|eslint-disable(?!-next-line\s+@typescript-eslint\/)|rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]?0|--no-verify|\b(?:it|test|describe)\.skip\s*\()/i,
  },
  {
    id: 'risk-destructive-ops',
    category: 'destructive-operations',
    severity: 'high',
    title: 'Potentially destructive operation detected',
    explanation: 'Changed code contains patterns associated with recursive deletion or destructive database operations.',
    recommendation: 'Verify path/table safeguards and ensure destructive operations cannot be triggered accidentally.',
    pattern: /(\bDROP\s+(?:TABLE|DATABASE|SCHEMA)\b|\bTRUNCATE\s+TABLE\b|rm\s+-rf\b|rmSync\s*\([^)]*recursive\s*:\s*true|fs\.rm\s*\([^)]*recursive\s*:\s*true)/i,
  },
  {
    id: 'risk-env-access',
    category: 'environment-variables',
    severity: 'info',
    title: 'Runtime environment variable usage modified',
    explanation: 'Changed code references process.env or import.meta.env.',
    recommendation: 'Verify required environment variables are validated and documented.',
    pattern: /\b(process\.env|import\.meta\.env)\b/,
  },
];

export interface RiskAnalysisInput {
  rootDir: string;
  changedFiles: ChangedFile[];
  diffText?: string;
}

export function analyzeChangeRisk(input: RiskAnalysisInput): RiskFinding[] {
  const findings: RiskFinding[] = [];
  const files = input.changedFiles;

  if (files.length === 0) {
    return findings;
  }

  // 1. Path-based heuristic rules
  for (const rule of PATH_RISK_RULES) {
    const matched = files
      .map((f) => toPosixPath(f.path))
      .filter((p) => rule.pattern.test(p));
    if (matched.length > 0) {
      findings.push({
        id: rule.id,
        category: rule.category,
        severity: rule.severity,
        title: rule.title,
        explanation: rule.explanation,
        files: matched,
        evidenceType: 'heuristic',
        recommendation: rule.recommendation,
      });
    }
  }

  // 2. Deleted tests
  const deletedTests = files
    .filter((f) => f.status === 'deleted' && isTestFile(f.path))
    .map((f) => toPosixPath(f.path));
  if (deletedTests.length > 0) {
    findings.push({
      id: 'risk-deleted-tests',
      category: 'deleted-tests',
      severity: 'high',
      title: 'Test file(s) deleted',
      explanation: 'Deleting tests reduces verification coverage and may mask regressions introduced alongside code changes.',
      files: deletedTests,
      evidenceType: 'heuristic',
      recommendation: 'Confirm whether test coverage was moved elsewhere or restore the deleted tests.',
    });
  }

  // 3. Large code modifications
  const totalLines = files.reduce((sum, f) => sum + f.additions + f.deletions, 0);
  if (totalLines >= 500 || files.length >= 20) {
    findings.push({
      id: 'risk-large-change',
      category: 'large-modification',
      severity: 'medium',
      title: 'Large change set detected',
      explanation: `Change set spans ${files.length} file(s) and ${totalLines} changed line(s), increasing review complexity and regression risk.`,
      files: files.slice(0, 10).map((f) => toPosixPath(f.path)),
      evidenceType: 'heuristic',
      recommendation: 'Run the full verification suite and consider splitting into smaller, focused commits.',
    });
  } else if (totalLines >= 250 || files.length >= 12) {
    findings.push({
      id: 'risk-moderate-change',
      category: 'large-modification',
      severity: 'low',
      title: 'Substantial change set detected',
      explanation: `Change set spans ${files.length} file(s) and ${totalLines} changed line(s).`,
      files: files.slice(0, 10).map((f) => toPosixPath(f.path)),
      evidenceType: 'heuristic',
      recommendation: 'Verify all affected modules and review diff carefully.',
    });
  }

  // 4. Content-based heuristic rules (inspect changed non-deleted files)
  for (const rule of CONTENT_RISK_RULES) {
    const matchedFiles: string[] = [];
    for (const file of files) {
      if (file.status === 'deleted') continue;
      const normalized = toPosixPath(file.path);
      // Avoid self-flagging test fixtures or lockfiles for generic patterns
      if (normalized.endsWith('package-lock.json') || normalized.endsWith('pnpm-lock.yaml')) {
        continue;
      }
      const content = readTextFileSafe(join(input.rootDir, file.path), 256 * 1024);
      if (content && rule.pattern.test(content)) {
        matchedFiles.push(normalized);
      }
    }

    if (matchedFiles.length > 0) {
      findings.push({
        id: rule.id,
        category: rule.category,
        severity: rule.severity,
        title: rule.title,
        explanation: rule.explanation,
        files: matchedFiles,
        evidenceType: 'heuristic',
        recommendation: rule.recommendation,
      });
    }
  }

  // Sort high -> medium -> low -> info
  const order: Record<RiskSeverity, number> = { high: 0, medium: 1, low: 2, info: 3 };
  return findings.sort((a, b) => order[a.severity] - order[b.severity]);
}
