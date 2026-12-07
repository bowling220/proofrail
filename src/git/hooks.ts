import { chmodSync, mkdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileExists, isDirectory, readTextFileSafe, writeFileAtomic } from '../utils/fs.js';

export const PROOFRAIL_HOOK_MARKER = '# proofrail-managed-hook';

export function buildPreCommitHookScript(): string {
  return `#!/bin/sh
${PROOFRAIL_HOOK_MARKER}
# Installed by Proofrail (https://bowling220.github.io/proofrail/)
# Runs independent verification on staged changes before committing.

if command -v proofrail >/dev/null 2>&1; then
  proofrail check --staged --trust --quiet
  exit $?
fi

if command -v npx >/dev/null 2>&1; then
  npx --no-install proofrail check --staged --trust --quiet
  exit $?
fi

echo "[proofrail] CLI not found on PATH; skipping pre-commit hook." >&2
exit 0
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
    const isManaged = existing.includes(PROOFRAIL_HOOK_MARKER);
    if (!isManaged && !options.force) {
      return {
        ok: false,
        hookPath,
        message: `Existing non-Proofrail pre-commit hook found at ${hookPath}. Pass --force to overwrite it.`,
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
    message: `Installed Proofrail pre-commit hook at ${hookPath}.`,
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
  if (!content.includes(PROOFRAIL_HOOK_MARKER)) {
    return {
      ok: false,
      hookPath,
      message: `Refusing to remove ${hookPath} because it was not created by Proofrail.`,
    };
  }

  unlinkSync(hookPath);
  return {
    ok: true,
    hookPath,
    message: `Removed Proofrail pre-commit hook from ${hookPath}.`,
  };
}
