import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ChangedFile } from '../core/types.js';
import { toPosixPath } from './paths.js';

export function sha256String(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

export function sha256File(filePath: string): string | null {
  try {
    const stats = statSync(filePath);
    if (!stats.isFile()) {
      return null;
    }
    const content = readFileSync(filePath);
    return createHash('sha256').update(content).digest('hex');
  } catch {
    return null;
  }
}

/**
 * Computes a deterministic SHA-256 fingerprint of the current repository state:
 * HEAD commit + sorted changed files and their current on-disk content hashes.
 * Used to detect whether repository contents changed after verification.
 */
export function computeWorkingTreeFingerprint(
  rootDir: string,
  commitHash: string | null,
  changedFiles: ChangedFile[],
): { value: string; fileCount: number } {
  const hash = createHash('sha256');
  hash.update(`head:${commitHash ?? 'none'}\n`);

  const sorted = [...changedFiles].sort((a, b) => a.path.localeCompare(b.path));
  for (const file of sorted) {
    const normalized = toPosixPath(file.path);
    hash.update(`file:${normalized}|status:${file.status}|staged:${file.staged}|unstaged:${file.unstaged}\n`);
    if (file.status !== 'deleted') {
      const fullPath = resolve(rootDir, file.path);
      const fileHash = sha256File(fullPath);
      hash.update(`content:${fileHash ?? 'unreadable'}\n`);
    }
  }

  return {
    value: hash.digest('hex'),
    fileCount: sorted.length,
  };
}
