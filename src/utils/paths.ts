import { isAbsolute, relative, resolve, sep } from 'node:path';

/**
 * Normalizes any file path to POSIX-style forward slashes for consistent
 * glob matching, diff comparisons, and cross-platform evidence reports.
 */
export function toPosixPath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/^\.\//, '');
}

/**
 * Returns a repository-relative POSIX path, or the normalized path if outside.
 */
export function toRepoRelativePath(rootDir: string, targetPath: string): string {
  const absRoot = resolve(rootDir);
  const absTarget = isAbsolute(targetPath) ? resolve(targetPath) : resolve(absRoot, targetPath);
  return toPosixPath(relative(absRoot, absTarget));
}

/**
 * Verifies that `targetPath` resolves inside `rootDir` (prevents path traversal).
 */
export function isPathInside(rootDir: string, targetPath: string): boolean {
  const absRoot = resolve(rootDir);
  const absTarget = resolve(absRoot, targetPath);
  const rel = relative(absRoot, absTarget);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel) && !rel.startsWith(`..${sep}`));
}
