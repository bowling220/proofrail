import { readdirSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import type { ChangedFile, ProjectInfo, TestIntelligencePlan } from '../core/types.js';
import { readTextFileSafe } from '../utils/fs.js';
import { toPosixPath } from '../utils/paths.js';

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  '.next',
  '.proofrail',
  '.turbo',
]);

const CODE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.go', '.rs']);
const TEST_FILE_PATTERN =
  /(\.(test|spec)\.(ts|tsx|js|jsx|mjs|cjs)$)|(^|\/)__tests__\/|((^|\/)test_[^/]+\.py$)|(_test\.(py|go)$)|((^|\/)tests\/[^/]+\.rs$)/i;

export function isTestFile(filePath: string): boolean {
  return TEST_FILE_PATTERN.test(toPosixPath(filePath));
}

export function isCodeFile(filePath: string): boolean {
  return CODE_EXTENSIONS.has(extname(filePath).toLowerCase());
}

function collectTestFiles(rootDir: string, maxFiles = 2000): string[] {
  const results: string[] = [];

  const walk = (currentDir: string, relPrefix: string): void => {
    if (results.length >= maxFiles) return;
    let entries;
    try {
      entries = readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (results.length >= maxFiles) return;
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue;
        const nextRel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
        walk(join(currentDir, entry.name), nextRel);
      } else if (entry.isFile()) {
        const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
        if (isTestFile(relPath)) {
          results.push(toPosixPath(relPath));
        }
      }
    }
  };

  walk(rootDir, '');
  return results.sort();
}

function stripExtensionAndTestSuffix(filePath: string): string {
  const base = basename(filePath);
  return base
    .replace(/\.(test|spec)\.(ts|tsx|js|jsx|mjs|cjs)$/i, '')
    .replace(/\.(ts|tsx|js|jsx|mjs|cjs)$/i, '')
    .toLowerCase();
}

function getWorkspaceRoot(filePath: string, project: ProjectInfo): string | null {
  for (const ws of project.workspaces) {
    if (filePath === ws.path || filePath.startsWith(`${ws.path}/`)) {
      return ws.path;
    }
  }
  return null;
}

export function analyzeTestIntelligence(
  rootDir: string,
  project: ProjectInfo,
  changedFiles: ChangedFile[],
  options: { forceFullSuite?: boolean } = {},
): TestIntelligencePlan {
  const allTestFiles = collectTestFiles(rootDir);
  const changedSourceFiles = changedFiles
    .filter((f) => f.status !== 'deleted' && isCodeFile(f.path) && !isTestFile(f.path))
    .map((f) => toPosixPath(f.path));
  const changedTestFiles = changedFiles
    .filter((f) => f.status !== 'deleted' && isTestFile(f.path))
    .map((f) => toPosixPath(f.path));

  if (options.forceFullSuite) {
    return {
      relatedTestFiles: allTestFiles,
      potentiallyUntestedFiles: [],
      strategy: allTestFiles.length > 0 || Boolean(project.scripts.test) ? 'full-suite' : 'none',
      rationale: 'Full verification requested; running the full configured test suite.',
      recommendedChecks: ['tests', 'typecheck', 'lint', 'build'],
      confidence: 'high',
      notes: [],
    };
  }

  if (changedFiles.length === 0) {
    return {
      relatedTestFiles: [],
      potentiallyUntestedFiles: [],
      strategy: project.scripts.test ? 'full-suite' : 'none',
      rationale: 'No changed files detected in the selected Git scope.',
      recommendedChecks: project.scripts.test ? ['tests'] : [],
      confidence: 'low',
      notes: ['Use --all to run full verification across the repository.'],
    };
  }

  const related = new Set<string>(changedTestFiles);
  const potentiallyUntested: string[] = [];
  const affectedWorkspacesSet = new Set<string>();

  for (const file of changedFiles) {
    const ws = getWorkspaceRoot(toPosixPath(file.path), project);
    if (ws) {
      affectedWorkspacesSet.add(ws);
    }
  }
  const affectedWorkspaces = Array.from(affectedWorkspacesSet).sort();
  const prioritizedFiles = [...changedFiles]
    .filter((f) => f.status !== 'deleted')
    .sort((a, b) => b.additions + b.deletions - (a.additions + a.deletions))
    .slice(0, 10)
    .map((f) => toPosixPath(f.path));

  // Pre-read test file contents for import matching (capped to keep fast)
  const testContents = new Map<string, string>();
  for (const tf of allTestFiles.slice(0, 300)) {
    const content = readTextFileSafe(join(rootDir, tf), 128 * 1024);
    if (content) {
      testContents.set(tf, content);
    }
  }

  for (const srcFile of changedSourceFiles) {
    const stem = stripExtensionAndTestSuffix(srcFile);
    const srcWorkspace = getWorkspaceRoot(srcFile, project);
    let matchedForSrc = false;

    for (const tf of allTestFiles) {
      // Respect workspace boundaries when workspaces exist
      if (srcWorkspace) {
        const tfWorkspace = getWorkspaceRoot(tf, project);
        if (tfWorkspace && tfWorkspace !== srcWorkspace) {
          continue;
        }
      }

      const tfStem = stripExtensionAndTestSuffix(tf);
      if (tfStem === stem) {
        related.add(tf);
        matchedForSrc = true;
        continue;
      }

      // Check import relationship
      const content = testContents.get(tf);
      if (content && stem.length >= 3) {
        const importPattern = new RegExp(`['"][^'"]*\\b${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\.[a-z]+)?['"]`, 'i');
        if (importPattern.test(content)) {
          related.add(tf);
          matchedForSrc = true;
        }
      }
    }

    if (!matchedForSrc) {
      potentiallyUntested.push(srcFile);
    }
  }

  const relatedList = Array.from(related).sort();
  const hasTestScript = Boolean(project.scripts.test || project.scripts['test:unit']);

  const notes: string[] = [];
  if (potentiallyUntested.length > 0) {
    notes.push(
      'Potentially untested files are identified heuristically by naming and import matching; this does not prove lack of runtime test coverage.',
    );
  }

  if (relatedList.length > 0 && potentiallyUntested.length === 0) {
    return {
      relatedTestFiles: relatedList,
      potentiallyUntestedFiles: [],
      affectedWorkspaces,
      prioritizedFiles,
      strategy: hasTestScript ? 'targeted' : 'none',
      rationale: `Matched ${relatedList.length} related test file(s) for ${changedSourceFiles.length} changed source file(s)${affectedWorkspaces.length > 0 ? ` across workspace(s): ${affectedWorkspaces.join(', ')}` : ''}.`,
      recommendedChecks: ['tests', 'typecheck', 'lint'],
      confidence: 'high',
      notes,
    };
  }

  return {
    relatedTestFiles: relatedList,
    potentiallyUntestedFiles: potentiallyUntested,
    affectedWorkspaces,
    prioritizedFiles,
    strategy: hasTestScript ? 'full-suite' : 'none',
    rationale:
      relatedList.length > 0
        ? `Matched ${relatedList.length} test file(s), but ${potentiallyUntested.length} changed source file(s) had no direct test match; falling back to the broader test suite.`
        : 'Could not confidently map changed files to specific tests; falling back to the broader configured test suite.',
    recommendedChecks: ['tests', 'typecheck', 'lint', 'build'],
    confidence: relatedList.length > 0 ? 'medium' : 'low',
    notes,
  };
}
