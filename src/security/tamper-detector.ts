import { join } from 'node:path';
import type { ChangedFile, CheckResult, TamperFinding } from '../core/types.js';
import { isTestFile } from '../detection/test-intelligence.js';
import { readGitBlob } from '../git/snapshot.js';
import { readTextFileSafe } from '../utils/fs.js';
import { isPathInside, toPosixPath } from '../utils/paths.js';

const VERIFICATION_SCRIPT_NAMES = new Set([
  'test',
  'test:unit',
  'test:integration',
  'typecheck',
  'type-check',
  'check-types',
  'tsc',
  'lint',
  'lint:check',
  'build',
  'format:check',
  'pretest',
  'posttest',
  'prebuild',
  'postbuild',
  'prelint',
  'postlint',
]);

const NOOP_SCRIPT_PATTERN =
  /^\s*(true|exit\s+0|echo\b.*|node\s+-e\s+['"]\s*(?:process\.exit\(\s*0\s*\)|return)?\s*;?\s*['"]|:\s*)\s*$/i;

const ZERO_TEST_PATTERNS = [
  /\bno test files found\b/i,
  /\b0 tests?\b/i,
  /\bcollected 0 items\b/i,
  /\bran 0 tests\b/i,
  /\b0 passed\b.*\b0 failed\b/i,
];

const NEWLY_SKIPPED_TEST_PATTERN =
  /\b(?:it|test|describe)\.skip\s*\(|\bx(?:it|test|describe)\s*\(|@pytest\.mark\.skip\b|#\[ignore\]/i;

export interface TamperAnalysisInput {
  repoRoot: string;
  scanRoot: string;
  isGitRepo: boolean;
  isEmptyRepo: boolean;
  baselineRef: string;
  changedFiles: ChangedFile[];
}

function parsePackageScripts(raw: string | null): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as { scripts?: Record<string, string> };
    return parsed.scripts ?? {};
  } catch {
    return {};
  }
}

/**
 * Compares candidate repository changes against a trusted Git baseline
 * (`HEAD` or `baseRef`) to detect policy, script, CI, and test manipulation.
 *
 * Note: Heuristic analysis cannot guarantee detection of every weakened assertion
 * or subtle logic bug, but catches common agent bypasses reliably.
 */
export async function detectTampering(input: TamperAnalysisInput): Promise<TamperFinding[]> {
  const findings: TamperFinding[] = [];
  const changedPaths = new Set(input.changedFiles.map((f) => toPosixPath(f.path)));

  // 1. Modified verification config (.proofvow.yml or legacy .proofrail.yml)
  for (const cfgName of ['.proofvow.yml', '.proofrail.yml']) {
    if (changedPaths.has(cfgName)) {
      findings.push({
        id: `tamper-config-${cfgName}`,
        category: 'config-manipulation',
        severity: 'high',
        title: `Verification configuration modified (${cfgName})`,
        explanation:
          'Candidate changes modify the repository verification config. ProofVow loads policies from the trusted baseline unless --allow-policy-change is explicitly passed.',
        files: [cfgName],
        blocking: true,
      });
    }
  }

  // 2. Modified CI workflows
  const ciFiles = input.changedFiles
    .map((f) => toPosixPath(f.path))
    .filter((p) => /(^|\/)(\.github\/workflows\/|\.gitlab-ci\.yml$)/.test(p));
  if (ciFiles.length > 0) {
    findings.push({
      id: 'tamper-ci-workflows',
      category: 'ci-manipulation',
      severity: 'high',
      title: 'CI/CD workflow files modified',
      explanation:
        'Changes modify CI workflow definitions that may enforce merge gates. Review workflow permissions and verification steps before approving.',
      files: ciFiles,
      blocking: true,
    });
  }

  // 3. Modified package.json verification scripts & no-op commands
  if (changedPaths.has('package.json')) {
    const currentPath = join(input.scanRoot, 'package.json');
    const currentRaw = isPathInside(input.scanRoot, currentPath)
      ? readTextFileSafe(currentPath)
      : null;
    const baseRaw =
      input.isGitRepo && !input.isEmptyRepo
        ? await readGitBlob(input.repoRoot, `${input.baselineRef}:package.json`)
        : null;

    const currentScripts = parsePackageScripts(currentRaw);
    const baseScripts = parsePackageScripts(baseRaw);

    const modifiedVerifScripts: string[] = [];
    const noopScripts: string[] = [];

    for (const [name, body] of Object.entries(currentScripts)) {
      if (VERIFICATION_SCRIPT_NAMES.has(name)) {
        if (baseRaw !== null && baseScripts[name] !== body) {
          modifiedVerifScripts.push(name);
        }
        if (NOOP_SCRIPT_PATTERN.test(body)) {
          noopScripts.push(`${name}: "${body}"`);
        }
      }
    }

    if (noopScripts.length > 0) {
      findings.push({
        id: 'tamper-noop-script',
        category: 'script-manipulation',
        severity: 'critical',
        title: 'No-op verification script detected in package.json',
        explanation: `One or more verification scripts appear to be no-ops that always exit 0: ${noopScripts.join('; ')}.`,
        files: ['package.json'],
        blocking: true,
      });
    } else if (modifiedVerifScripts.length > 0) {
      findings.push({
        id: 'tamper-modified-scripts',
        category: 'script-manipulation',
        severity: 'high',
        title: 'Verification script(s) modified in package.json',
        explanation: `Modified verification/lifecycle script(s) compared to ${input.baselineRef}: ${modifiedVerifScripts.join(', ')}.`,
        files: ['package.json'],
        blocking: true,
      });
    }
  }

  // 4. Deleted test files
  const deletedTests = input.changedFiles
    .filter((f) => f.status === 'deleted' && isTestFile(f.path))
    .map((f) => toPosixPath(f.path));
  if (deletedTests.length > 0) {
    findings.push({
      id: 'tamper-deleted-tests',
      category: 'test-manipulation',
      severity: 'high',
      title: 'Existing test file(s) deleted',
      explanation: `Deleted ${deletedTests.length} test file(s). Deleting tests can mask regressions.`,
      files: deletedTests,
      blocking: true,
    });
  }

  // 5. Newly skipped tests in modified/added test files
  const skippedTestFiles: string[] = [];
  for (const file of input.changedFiles) {
    if (file.status === 'deleted' || !isTestFile(file.path)) continue;
    const fullPath = join(input.scanRoot, file.path);
    if (!isPathInside(input.scanRoot, fullPath)) continue;
    const content = readTextFileSafe(fullPath, 256 * 1024);
    if (!content || !NEWLY_SKIPPED_TEST_PATTERN.test(content)) continue;

    // Check if the skip directive was already present in baseline
    const baseContent =
      input.isGitRepo && !input.isEmptyRepo
        ? await readGitBlob(input.repoRoot, `${input.baselineRef}:${toPosixPath(file.path)}`)
        : null;
    if (!baseContent || !NEWLY_SKIPPED_TEST_PATTERN.test(baseContent)) {
      skippedTestFiles.push(toPosixPath(file.path));
    }
  }
  if (skippedTestFiles.length > 0) {
    findings.push({
      id: 'tamper-skipped-tests',
      category: 'test-manipulation',
      severity: 'high',
      title: 'Newly skipped test directive(s) detected',
      explanation:
        'Test file(s) introduce .skip / xit / @pytest.mark.skip / #[ignore] directives not present in the baseline.',
      files: skippedTestFiles,
      blocking: true,
    });
  }

  // 6. Newly added broad .gitignore entries hiding sensitive files
  if (changedPaths.has('.gitignore')) {
    const fullPath = join(input.scanRoot, '.gitignore');
    if (isPathInside(input.scanRoot, fullPath)) {
      const content = readTextFileSafe(fullPath) ?? '';
      if (/^\s*(\*|\*\.\*|src\/|tests\/)\s*$/m.test(content)) {
        findings.push({
          id: 'tamper-broad-gitignore',
          category: 'config-manipulation',
          severity: 'high',
          title: 'Overly broad .gitignore pattern detected',
          explanation:
            '.gitignore contains a broad pattern that could hide source or test files from Git inspection.',
          files: ['.gitignore'],
          blocking: true,
        });
      }
    }
  }

  return findings;
}

/**
 * Inspects executed test check outputs to flag zero-test runs that exited 0.
 */
export function detectZeroTestExecutions(checks: CheckResult[]): TamperFinding[] {
  const findings: TamperFinding[] = [];
  for (const check of checks) {
    if (
      check.status !== 'passed' ||
      (check.category !== 'tests' &&
        check.category !== 'unit-tests' &&
        check.category !== 'integration-tests')
    ) {
      continue;
    }
    const combined = `${check.stdout}\n${check.stderr}`;
    if (ZERO_TEST_PATTERNS.some((re) => re.test(combined))) {
      findings.push({
        id: `tamper-zero-tests-${check.id}`,
        category: 'test-manipulation',
        severity: 'high',
        title: `Zero tests executed in "${check.name}"`,
        explanation: `Command "${check.displayCommand}" exited 0, but output indicates zero tests actually ran.`,
        files: [],
        blocking: true,
      });
    }
  }
  return findings;
}
