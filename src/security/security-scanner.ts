import { join } from 'node:path';
import picomatch from 'picomatch';
import type { ChangedFile, ProofvowConfig, SecurityFinding, SecuritySeverity } from '../core/types.js';
import { readJsonFileSafe, readTextFileSafe } from '../utils/fs.js';
import { isPathInside, toPosixPath } from '../utils/paths.js';

interface SecretPattern {
  ruleId: string;
  title: string;
  severity: SecuritySeverity;
  regex: RegExp;
  recommendation: string;
}

const SECRET_PATTERNS: SecretPattern[] = [
  {
    ruleId: 'secret-aws-access-key',
    title: 'Potential AWS Access Key ID detected',
    severity: 'critical',
    regex: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/g,
    recommendation: 'Remove the key from source control, rotate it immediately in AWS IAM, and load credentials from a secure environment.',
  },
  {
    ruleId: 'secret-github-token',
    title: 'Potential GitHub access token detected',
    severity: 'critical',
    regex: /\b(ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,82}|gho_[A-Za-z0-9]{36})\b/g,
    recommendation: 'Revoke the GitHub token and store tokens outside the repository.',
  },
  {
    ruleId: 'secret-stripe-live-key',
    title: 'Potential Stripe secret key detected',
    severity: 'critical',
    regex: /\b(sk_live_[A-Za-z0-9]{16,}|rk_live_[A-Za-z0-9]{16,})\b/g,
    recommendation: 'Rotate the Stripe key immediately and inject it via runtime environment configuration.',
  },
  {
    ruleId: 'secret-slack-token',
    title: 'Potential Slack token detected',
    severity: 'high',
    regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g,
    recommendation: 'Revoke the Slack token and move it to secret storage.',
  },
  {
    ruleId: 'secret-private-key',
    title: 'Private cryptographic key block detected',
    severity: 'critical',
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g,
    recommendation: 'Never commit private keys to Git. Remove the key and issue a new keypair.',
  },
  {
    ruleId: 'secret-db-url-password',
    title: 'Database connection URL with embedded credentials detected',
    severity: 'high',
    regex: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^/\s:@]+:([^/\s@]{4,})@[^\s'"]+/gi,
    recommendation: 'Move database credentials to runtime environment variables and rotate the password.',
  },
  {
    ruleId: 'secret-bearer-jwt',
    title: 'Potential Bearer token or JWT detected',
    severity: 'high',
    regex: /\b(?:Bearer\s+([A-Za-z0-9\-._~+/]{20,}=*)|(eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}))\b/g,
    recommendation: 'Remove hardcoded tokens or JWTs from source control and rotate affected credentials.',
  },
  {
    ruleId: 'secret-generic-assignment',
    title: 'Potential hardcoded credential or API token',
    severity: 'high',
    regex: /\b(?:api[_-]?key|access[_-]?token|secret[_-]?key|client[_-]?secret|auth[_-]?token|private[_-]?key|db[_-]?password|password)\b\s*[:=]\s*['"`]([A-Za-z0-9_\-/.+=]{12,})['"`]/gi,
    recommendation: 'Replace hardcoded secrets with environment variables or a local secret manager.',
  },
];

interface CodePatternRule {
  ruleId: string;
  title: string;
  severity: SecuritySeverity;
  regex: RegExp;
  explanation: string;
  recommendation: string;
}

const CODE_SECURITY_RULES: CodePatternRule[] = [
  {
    ruleId: 'unsafe-tls-disabled',
    title: 'TLS certificate verification disabled',
    severity: 'high',
    regex: /(rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]?0)/g,
    explanation: 'Disabling TLS verification exposes network connections to man-in-the-middle attacks.',
    recommendation: 'Keep TLS certificate verification enabled and configure trusted CA certificates instead.',
  },
  {
    ruleId: 'unsafe-dynamic-eval',
    title: 'Dynamic code execution pattern detected',
    severity: 'medium',
    regex: /\b(eval\s*\(|new\s+Function\s*\()/g,
    explanation: 'Dynamic evaluation of strings can lead to code injection if untrusted input reaches it.',
    recommendation: 'Replace eval/new Function with static logic or safe parsers.',
  },
  {
    ruleId: 'unsafe-shell-true',
    title: 'Child process spawned with shell enabled',
    severity: 'medium',
    regex: /\bshell\s*:\s*true\b/g,
    explanation: 'Spawning child processes with shell: true increases command-injection risk when arguments are dynamic.',
    recommendation: 'Prefer shell: false with explicit argument arrays.',
  },
  {
    ruleId: 'disabled-verification',
    title: 'Verification bypass directive detected',
    severity: 'low',
    regex: /(--no-verify|@ts-nocheck)/g,
    explanation: 'Bypass directives can skip static checks or Git hooks.',
    recommendation: 'Remove bypass directives or document why they are required.',
  },
];

const SEVERITY_RANK: Record<SecuritySeverity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

const PLACEHOLDER_VALUE = /^(example|sample|dummy|test|fake|placeholder|your[_-]|changeme|xxx+|000+|\*+|redacted)/i;

export function redactSecretValue(value: string): string {
  if (value.length <= 8) {
    return '[REDACTED]';
  }
  const prefix = value.slice(0, 4);
  return `${prefix}...[REDACTED]`;
}

export function redactSecretsInText(text: string): string {
  let redacted = text;
  for (const pattern of SECRET_PATTERNS) {
    const flags = pattern.regex.flags.includes('g') ? pattern.regex.flags : `${pattern.regex.flags}g`;
    const cloned = new RegExp(pattern.regex.source, flags);
    redacted = redacted.replace(cloned, (fullMatch, capturedGroup?: string) => {
      if (capturedGroup && typeof capturedGroup === 'string') {
        if (PLACEHOLDER_VALUE.test(capturedGroup)) {
          return fullMatch;
        }
        return fullMatch.replace(capturedGroup, '[REDACTED]');
      }
      return redactSecretValue(fullMatch);
    });
  }
  return redacted;
}

function isCommittedEnvFile(posixPath: string): boolean {
  const fileName = posixPath.split('/').pop() ?? posixPath;
  if (!fileName.startsWith('.env')) {
    return false;
  }
  if (/^\.env\.(example|sample|template|defaults|schema)$/i.test(fileName)) {
    return false;
  }
  return true;
}

function inspectPackageLifecycleScripts(rootDir: string, posixPath: string): SecurityFinding[] {
  const findings: SecurityFinding[] = [];
  const fullPath = join(rootDir, posixPath);
  if (!isPathInside(rootDir, fullPath)) {
    return findings;
  }
  const pkg = readJsonFileSafe<{ scripts?: Record<string, string> }>(fullPath);
  if (!pkg?.scripts) return findings;

  const lifecycleHooks = [
    'preinstall',
    'install',
    'postinstall',
    'prepare',
    'pretest',
    'posttest',
    'prebuild',
    'postbuild',
    'prelint',
    'postlint',
  ];
  const suspiciousPattern = /(\bcurl\b|\bwget\b|\bpowershell\b|\bnc\b|\bbash\s+-c|\bsh\s+-c|base64\s+-d|\beval\b|http:\/\/|https:\/\/)/i;

  for (const hook of lifecycleHooks) {
    const script = pkg.scripts[hook];
    if (script && suspiciousPattern.test(script)) {
      findings.push({
        id: `sec-lifecycle-${hook}-${posixPath}`,
        ruleId: 'suspicious-lifecycle-script',
        severity: 'high',
        title: `Suspicious package lifecycle script "${hook}"`,
        explanation: `The "${hook}" script in ${posixPath} invokes a network or shell execution pattern that warrants manual review.`,
        file: posixPath,
        redactedMatch: redactSecretsInText(script.slice(0, 120)),
        evidenceType: 'heuristic',
        recommendation: 'Review the lifecycle script carefully before running package manager install commands.',
      });
    }
  }

  return findings;
}

export function runSecurityChecks(
  rootDir: string,
  changedFiles: ChangedFile[],
  config: ProofvowConfig['security'],
): SecurityFinding[] {
  const findings: SecurityFinding[] = [];
  const pathAllowMatchers = config.allowlistPaths.map((p) => picomatch(p, { dot: true }));
  const regexAllowPatterns = config.allowlistPatterns
    .map((p) => {
      try {
        return new RegExp(p, 'i');
      } catch {
        return null;
      }
    })
    .filter((r): r is RegExp => r !== null);

  let findingCounter = 0;

  for (const file of changedFiles) {
    if (file.status === 'deleted') continue;
    const posixPath = toPosixPath(file.path);

    if (pathAllowMatchers.some((isMatch) => isMatch(posixPath))) {
      continue;
    }

    // 1. Accidentally committed .env file
    if (isCommittedEnvFile(posixPath)) {
      findings.push({
        id: `sec-${++findingCounter}`,
        ruleId: 'committed-env-file',
        severity: 'high',
        title: 'Environment file included in changes',
        explanation: `File "${posixPath}" appears to be an environment configuration file that may contain local secrets.`,
        file: posixPath,
        evidenceType: 'heuristic',
        recommendation: 'Add this file to .gitignore and store only non-sensitive placeholders in .env.example.',
      });
    }

    // 2. Suspicious package.json lifecycle scripts
    if (posixPath === 'package.json' || posixPath.endsWith('/package.json')) {
      findings.push(...inspectPackageLifecycleScripts(rootDir, posixPath));
    }

    // 3. Reject symlinks escaping repository root before reading file content
    const fullPath = join(rootDir, file.path);
    if (!isPathInside(rootDir, fullPath)) {
      findings.push({
        id: `sec-${++findingCounter}`,
        ruleId: 'symlink-escape',
        severity: 'high',
        title: 'Symlink points outside repository root',
        explanation: `Path "${posixPath}" resolves outside the repository root and was not read.`,
        file: posixPath,
        evidenceType: 'heuristic',
        recommendation: 'Remove symlinks targeting paths outside the repository.',
      });
      continue;
    }

    const content = readTextFileSafe(fullPath, 512 * 1024);
    if (!content) continue;

    const lines = content.split(/\r?\n/);

    if (config.detectSecrets) {
      for (const pattern of SECRET_PATTERNS) {
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i]!;
          if (regexAllowPatterns.some((re) => re.test(line))) {
            continue;
          }
          const cloned = new RegExp(pattern.regex.source, pattern.regex.flags);
          let match: RegExpExecArray | null;
          while ((match = cloned.exec(line)) !== null) {
            const candidate = match[1] ?? match[0];
            if (PLACEHOLDER_VALUE.test(candidate)) {
              continue;
            }
            findings.push({
              id: `sec-${++findingCounter}`,
              ruleId: pattern.ruleId,
              severity: pattern.severity,
              title: pattern.title,
              explanation: 'Heuristic pattern match for a potential credential or secret.',
              file: posixPath,
              line: i + 1,
              redactedMatch: config.redactSecrets ? redactSecretValue(candidate) : '[HIDDEN]',
              evidenceType: 'heuristic',
              recommendation: pattern.recommendation,
            });
          }
        }
      }
    }

    // 4. Unsafe code & config patterns (skip lockfiles)
    if (!posixPath.endsWith('-lock.json') && !posixPath.endsWith('.lock') && !posixPath.endsWith('pnpm-lock.yaml')) {
      for (const rule of CODE_SECURITY_RULES) {
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i]!;
          if (regexAllowPatterns.some((re) => re.test(line))) {
            continue;
          }
          const cloned = new RegExp(rule.regex.source, rule.regex.flags);
          if (cloned.test(line)) {
            findings.push({
              id: `sec-${++findingCounter}`,
              ruleId: rule.ruleId,
              severity: rule.severity,
              title: rule.title,
              explanation: rule.explanation,
              file: posixPath,
              line: i + 1,
              redactedMatch: redactSecretsInText(line.trim().slice(0, 100)),
              evidenceType: 'heuristic',
              recommendation: rule.recommendation,
            });
          }
        }
      }
    }
  }

  return findings.sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]);
}

export function hasBlockingSecurityFinding(
  findings: SecurityFinding[],
  failOnSeverity: SecuritySeverity | 'none',
): boolean {
  if (failOnSeverity === 'none') {
    return false;
  }
  const minRank = SEVERITY_RANK[failOnSeverity];
  return findings.some((f) => SEVERITY_RANK[f.severity] >= minRank);
}
