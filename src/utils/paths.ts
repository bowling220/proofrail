import { existsSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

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
 * Resolves the canonical real path of an existing path, or walks up to the
 * nearest existing ancestor so symlinks in parent directories are resolved too.
 */
export function resolveCanonicalPath(targetPath: string): string {
  const abs = resolve(targetPath);
  if (existsSync(abs)) {
    try {
      return realpathSync(abs);
    } catch {
      return abs;
    }
  }

  const parent = dirname(abs);
  if (parent === abs) {
    return abs;
  }
  const canonicalParent = resolveCanonicalPath(parent);
  const leaf = abs.slice(parent.length).replace(/^[/\\]+/, '');
  return resolve(canonicalParent, leaf);
}

/**
 * Verifies that `targetPath` resolves strictly inside `rootDir`, resolving
 * filesystem symlinks so symlinked directories or files cannot escape `rootDir`.
 */
export function isPathInside(rootDir: string, targetPath: string): boolean {
  const canonicalRoot = resolveCanonicalPath(rootDir);
  const canonicalTarget = resolveCanonicalPath(targetPath);
  const rel = relative(canonicalRoot, canonicalTarget);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel) && !rel.startsWith(`..${sep}`));
}
