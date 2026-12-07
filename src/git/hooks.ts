import { chmodSync, mkdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileExists, isDirectory, readTextFileSafe, writeFileAtomic } from '../utils/fs.js';

export const PROOFVOW_HOOK_MARKER = '# proofvow-managed-hook';
/** @deprecated Kept for uninstalling legacy Proofrail hooks */
export const PROOFRAIL_HOOK_MARKER = '# proofrail-managed-hook';

export function buildPreCommitHookScript(): string {
  return `#!/bin/sh
${PROOFVOW_HOOK_MARKER}
# Installed by ProofVow
# Runs independent staged-snapshot verification before committing.

if command -v proofvow >/dev/null 2>&1; then
  proofvow check --staged --quiet
  exit $?
fi

if command -v npx >/dev/null 2>&1; then
  npx --no-install proofvow check --staged --quiet
  exit $?
fi

echo "[proofvow] CLI not found on PATH; failing closed. Install proofvow or remove this hook with 'proofvow hook uninstall'." >&2
exit 1
`;
}

export interface HookActionResult {
  ok: boolean;
  hookPath: string;
  message: string;
}

export function installPreCommitHook(
  repoRoot: string,
  options: { force?: boolean } = {},
): HookActionResult {
  const gitDir = join(repoRoot, '.git');
  const hooksDir = join(gitDir, 'hooks');
  const hookPath = join(hooksDir, 'pre-commit');

  if (!isDirectory(gitDir)) {
    return {
      ok: false,
      hookPath,
      message: 'Cannot install Git hook: directory is not a Git repository (.git folder not found).',
    };
  }

  if (fileExists(hookPath)) {
    const existing = readTextFileSafe(hookPath) ?? '';
    const isManaged =
      existing.includes(PROOFVOW_HOOK_MARKER) || existing.includes(PROOFRAIL_HOOK_MARKER);
    if (!isManaged && !options.force) {
      return {
        ok: false,
        hookPath,
        message: `Existing non-ProofVow pre-commit hook found at ${hookPath}. Pass --force to overwrite it.`,
      };
    }
  }

  mkdirSync(hooksDir, { recursive: true });
  writeFileAtomic(hookPath, buildPreCommitHookScript());

  try {
    chmodSync(hookPath, 0o755);
  } catch {
    // chmod is a no-op on some Windows filesystems
  }

  return {
    ok: true,
    hookPath,
    message: `Installed ProofVow pre-commit hook at ${hookPath}.`,
  };
}

export function uninstallPreCommitHook(repoRoot: string): HookActionResult {
  const hookPath = join(repoRoot, '.git', 'hooks', 'pre-commit');
  if (!fileExists(hookPath)) {
    return {
      ok: true,
      hookPath,
      message: 'No pre-commit hook found to remove.',
    };
  }

  const content = readTextFileSafe(hookPath) ?? '';
  if (!content.includes(PROOFVOW_HOOK_MARKER) && !content.includes(PROOFRAIL_HOOK_MARKER)) {
    return {
      ok: false,
      hookPath,
      message: `Refusing to remove ${hookPath} because it was not created by ProofVow.`,
    };
  }

  unlinkSync(hookPath);
  return {
    ok: true,
    hookPath,
    message: `Removed ProofVow pre-commit hook from ${hookPath}.`,
  };
}
