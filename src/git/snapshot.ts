import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { isDirectory } from '../utils/fs.js';
import { runProcess } from '../utils/process.js';

export interface SnapshotContext {
  dir: string;
  kind: 'staged-index' | 'working-tree';
  isTemporary: boolean;
  note: string;
  cleanup: () => void;
}

/**
 * Reads a file blob directly from Git (`git show <refSpec>`), such as:
 * - `:path/to/file` (exact staged index content)
 * - `HEAD:package.json` or `main:.proofvow.yml` (trusted baseline content)
 */
export async function readGitBlob(repoRoot: string, refSpec: string): Promise<string | null> {
  const res = await runProcess({
    executable: 'git',
    args: ['show', refSpec],
    cwd: repoRoot,
    timeoutMs: 10000,
  });
  if (res.exitCode !== 0) {
    return null;
  }
  return res.stdout;
}

/**
 * Materializes the exact staged Git index into a temporary directory using
 * `git checkout-index --all --prefix=<tmp>/`.
 *
 * IMPORTANT: A temporary Git snapshot guarantees index fidelity (testing staged
 * contents rather than dirty working-tree edits), but is NOT a security sandbox.
 */
export async function createStagedSnapshot(repoRoot: string): Promise<SnapshotContext> {
  const tempDir = mkdtempSync(join(tmpdir(), 'proofvow-staged-'));
  const prefix = tempDir.endsWith(sep) ? tempDir : `${tempDir}${sep}`;

  const res = await runProcess({
    executable: 'git',
    args: ['checkout-index', '--all', '--force', `--prefix=${prefix}`],
    cwd: repoRoot,
    timeoutMs: 30000,
  });

  if (res.exitCode !== 0) {
    rmSync(tempDir, { recursive: true, force: true });
    throw new Error(`Failed to materialize staged Git index snapshot: ${res.stderr.trim()}`);
  }

  // Link existing node_modules if present in repoRoot so local JS/TS checks can resolve installed deps
  const hostNodeModules = join(repoRoot, 'node_modules');
  const snapNodeModules = join(tempDir, 'node_modules');
  if (isDirectory(hostNodeModules) && !isDirectory(snapNodeModules)) {
    try {
      symlinkSync(
        hostNodeModules,
        snapNodeModules,
        process.platform === 'win32' ? 'junction' : 'dir',
      );
    } catch {
      // Best effort; verification will report missing dependencies honestly if unavailable
    }
  }

  return {
    dir: tempDir,
    kind: 'staged-index',
    isTemporary: true,
    note: 'Verified against temporary Git staged-index snapshot (guarantees index fidelity; not a security sandbox).',
    cleanup: () => {
      try {
        rmSync(tempDir, { recursive: true, force: true });
      } catch {
        // Best-effort cleanup
      }
    },
  };
}
