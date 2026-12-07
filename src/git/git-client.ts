import { resolve } from 'node:path';
import type { ChangeScope, ChangeStatus, ChangedFile, GitRepositoryState } from '../core/types.js';
import { toPosixPath } from '../utils/paths.js';
import { runProcess } from '../utils/process.js';

export interface GitInspectOptions {
  scope?: ChangeScope;
  baseRef?: string;
}

interface ParsedStatusEntry {
  path: string;
  previousPath?: string;
  status: ChangeStatus;
}

export function parseNameStatus(output: string): ParsedStatusEntry[] {
  const entries: ParsedStatusEntry[] = [];
  const lines = output.split(/\r?\n/).filter((line) => line.trim().length > 0);

  for (const line of lines) {
    const parts = line.split('\t');
    const code = parts[0]?.trim();
    if (!code) {
      continue;
    }

    if (code.startsWith('R') || code.startsWith('C')) {
      const oldPath = parts[1];
      const newPath = parts[2];
      if (oldPath && newPath) {
        entries.push({
          path: toPosixPath(newPath),
          previousPath: toPosixPath(oldPath),
          status: 'renamed',
        });
      }
      continue;
    }

    const filePath = parts[1];
    if (!filePath) {
      continue;
    }

    let status: ChangeStatus = 'modified';
    if (code.startsWith('A')) {
      status = 'added';
    } else if (code.startsWith('D')) {
      status = 'deleted';
    } else if (code.startsWith('M') || code.startsWith('T') || code.startsWith('U')) {
      status = 'modified';
    }

    entries.push({
      path: toPosixPath(filePath),
      status,
    });
  }

  return entries;
}

export function parseNumstat(output: string): Map<string, { additions: number; deletions: number }> {
  const stats = new Map<string, { additions: number; deletions: number }>();
  const lines = output.split(/\r?\n/).filter((line) => line.trim().length > 0);

  for (const line of lines) {
    const parts = line.split('\t');
    if (parts.length < 3) {
      continue;
    }
    const rawAdd = parts[0] ?? '0';
    const rawDel = parts[1] ?? '0';
    // Rename format in numstat can be "dir/{old => new}" or two path columns
    const rawPath = parts.length >= 4 ? parts[3]! : parts[2]!;
    const cleanedPath = toPosixPath(
      rawPath.replace(/\{([^{}]*?)\s=>\s([^{}]*?)\}/g, '$2'),
    );

    const additions = rawAdd === '-' ? 0 : Number.parseInt(rawAdd, 10) || 0;
    const deletions = rawDel === '-' ? 0 : Number.parseInt(rawDel, 10) || 0;

    const existing = stats.get(cleanedPath);
    if (existing) {
      existing.additions += additions;
      existing.deletions += deletions;
    } else {
      stats.set(cleanedPath, { additions, deletions });
    }
  }

  return stats;
}

async function gitExec(cwd: string, args: string[]): Promise<{ ok: boolean; stdout: string; stderr: string }> {
  const result = await runProcess({
    executable: 'git',
    args,
    cwd,
    timeoutMs: 15000,
  });
  return {
    ok: result.exitCode === 0,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

export async function inspectGitRepository(
  cwd: string,
  options: GitInspectOptions = {},
): Promise<GitRepositoryState> {
  const scope: ChangeScope = options.baseRef ? 'base' : (options.scope ?? 'working-tree');
  const warnings: string[] = [];

  const rootRes = await gitExec(cwd, ['rev-parse', '--show-toplevel']);
  if (!rootRes.ok || !rootRes.stdout.trim()) {
    return {
      isGitRepo: false,
      repoRoot: resolve(cwd),
      branch: null,
      detachedHead: false,
      isEmptyRepo: true,
      commitHash: null,
      shortCommitHash: null,
      scope,
      baseRef: options.baseRef,
      changedFiles: [],
      totalAdditions: 0,
      totalDeletions: 0,
      warnings: ['Directory is not inside a Git repository. Change detection is limited.'],
    };
  }

  const repoRoot = resolve(rootRes.stdout.trim());

  const headRes = await gitExec(repoRoot, ['rev-parse', '--verify', 'HEAD']);
  const isEmptyRepo = !headRes.ok || !headRes.stdout.trim();
  const commitHash = isEmptyRepo ? null : headRes.stdout.trim();
  const shortCommitHash = commitHash ? commitHash.slice(0, 7) : null;

  const branchRes = await gitExec(repoRoot, ['symbolic-ref', '--short', 'HEAD']);
  const detachedHead = !isEmptyRepo && (!branchRes.ok || !branchRes.stdout.trim());
  const branch = branchRes.ok && branchRes.stdout.trim() ? branchRes.stdout.trim() : null;

  if (isEmptyRepo) {
    warnings.push('Git repository has no commits yet.');
  }
  if (detachedHead) {
    warnings.push('Repository is in a detached HEAD state.');
  }

  const fileMap = new Map<string, ChangedFile>();

  const upsertFile = (
    entry: ParsedStatusEntry,
    flags: { staged?: boolean; unstaged?: boolean },
    stats?: { additions: number; deletions: number },
  ): void => {
    const existing = fileMap.get(entry.path);
    if (existing) {
      existing.staged = existing.staged || Boolean(flags.staged);
      existing.unstaged = existing.unstaged || Boolean(flags.unstaged);
      if (stats) {
        existing.additions += stats.additions;
        existing.deletions += stats.deletions;
      }
      if (entry.previousPath && !existing.previousPath) {
        existing.previousPath = entry.previousPath;
      }
      return;
    }

    fileMap.set(entry.path, {
      path: entry.path,
      previousPath: entry.previousPath,
      status: entry.status,
      staged: Boolean(flags.staged),
      unstaged: Boolean(flags.unstaged),
      additions: stats?.additions ?? 0,
      deletions: stats?.deletions ?? 0,
    });
  };

  if (scope === 'base' && options.baseRef) {
    if (isEmptyRepo) {
      warnings.push(`Cannot diff against base ref "${options.baseRef}" in an empty repository.`);
    } else {
      const range = `${options.baseRef}...HEAD`;
      let statusRes = await gitExec(repoRoot, ['diff', '--name-status', range]);
      let numstatRes = await gitExec(repoRoot, ['diff', '--numstat', range]);
      if (!statusRes.ok) {
        // Fallback to direct diff if merge-base fails (e.g. shallow clone)
        statusRes = await gitExec(repoRoot, ['diff', '--name-status', options.baseRef]);
        numstatRes = await gitExec(repoRoot, ['diff', '--numstat', options.baseRef]);
      }
      if (!statusRes.ok) {
        warnings.push(`Unable to diff against base ref "${options.baseRef}": ${statusRes.stderr.trim()}`);
      } else {
        const stats = parseNumstat(numstatRes.stdout);
        for (const entry of parseNameStatus(statusRes.stdout)) {
          upsertFile(entry, { staged: true }, stats.get(entry.path));
        }
      }
    }
  } else {
    // Staged changes
    if (scope === 'staged' || scope === 'working-tree' || scope === 'all') {
      const stagedStatus = await gitExec(repoRoot, ['diff', '--cached', '--name-status']);
      const stagedNumstat = await gitExec(repoRoot, ['diff', '--cached', '--numstat']);
      if (stagedStatus.ok) {
        const stats = parseNumstat(stagedNumstat.stdout);
        for (const entry of parseNameStatus(stagedStatus.stdout)) {
          upsertFile(entry, { staged: true }, stats.get(entry.path));
        }
      }
    }

    // Unstaged & untracked changes
    if (scope === 'working-tree' || scope === 'all') {
      const unstagedStatus = await gitExec(repoRoot, ['diff', '--name-status']);
      const unstagedNumstat = await gitExec(repoRoot, ['diff', '--numstat']);
      if (unstagedStatus.ok) {
        const stats = parseNumstat(unstagedNumstat.stdout);
        for (const entry of parseNameStatus(unstagedStatus.stdout)) {
          upsertFile(entry, { unstaged: true }, stats.get(entry.path));
        }
      }

      const untrackedRes = await gitExec(repoRoot, ['ls-files', '--others', '--exclude-standard']);
      if (untrackedRes.ok) {
        const lines = untrackedRes.stdout.split(/\r?\n/).filter((l) => l.trim().length > 0);
        for (const filePath of lines) {
          upsertFile(
            { path: toPosixPath(filePath), status: 'untracked' },
            { unstaged: true },
          );
        }
      }
    }
  }

  const changedFiles = Array.from(fileMap.values()).sort((a, b) => a.path.localeCompare(b.path));
  const totalAdditions = changedFiles.reduce((sum, f) => sum + f.additions, 0);
  const totalDeletions = changedFiles.reduce((sum, f) => sum + f.deletions, 0);

  return {
    isGitRepo: true,
    repoRoot,
    branch,
    detachedHead,
    isEmptyRepo,
    commitHash,
    shortCommitHash,
    scope,
    baseRef: options.baseRef,
    changedFiles,
    totalAdditions,
    totalDeletions,
    warnings,
  };
}

export async function getGitDiffText(
  repoRoot: string,
  options: GitInspectOptions = {},
): Promise<string> {
  const scope: ChangeScope = options.baseRef ? 'base' : (options.scope ?? 'working-tree');
  const chunks: string[] = [];

  if (scope === 'base' && options.baseRef) {
    const res = await gitExec(repoRoot, ['diff', `${options.baseRef}...HEAD`]);
    if (res.ok && res.stdout) {
      chunks.push(res.stdout);
    }
    return chunks.join('\n');
  }

  if (scope === 'staged' || scope === 'working-tree' || scope === 'all') {
    const staged = await gitExec(repoRoot, ['diff', '--cached']);
    if (staged.ok && staged.stdout) {
      chunks.push(staged.stdout);
    }
  }

  if (scope === 'working-tree' || scope === 'all') {
    const unstaged = await gitExec(repoRoot, ['diff']);
    if (unstaged.ok && unstaged.stdout) {
      chunks.push(unstaged.stdout);
    }
  }

  return chunks.join('\n');
}
