import { homedir } from 'node:os';
import { join } from 'node:path';
import type { CheckCommand } from '../core/types.js';
import { readJsonFileSafe, readTextFileSafe, writeFileAtomic } from '../utils/fs.js';
import { sha256String } from '../utils/hash.js';
import { resolveCanonicalPath } from '../utils/paths.js';

export interface TrustRecord {
  repoPath: string;
  configHash: string;
  approvedAt: string;
  approvedCommands: string[];
}

interface TrustStoreFile {
  schemaVersion: 1;
  records: Record<string, TrustRecord>;
}

export interface UserSettings {
  schemaVersion: 1;
  ai: {
    provider: 'none' | 'ollama';
    model?: string;
    endpoint?: string;
    allowRemoteEndpoint?: boolean;
  };
}

/**
 * Returns the user-controlled ProofVow state directory OUTSIDE any repository.
 * Note: Under the same OS user account, another local process with the same user
 * privileges could still access this directory; kernel/container isolation is
 * required for defense against hostile local processes running as the same user.
 */
export function getUserConfigDir(): string {
  if (process.env.PROOFVOW_CONFIG_DIR) {
    return resolveCanonicalPath(process.env.PROOFVOW_CONFIG_DIR);
  }
  if (process.platform === 'win32' && process.env.APPDATA) {
    return join(process.env.APPDATA, 'proofvow');
  }
  if (process.env.XDG_CONFIG_HOME) {
    return join(process.env.XDG_CONFIG_HOME, 'proofvow');
  }
  return join(homedir(), '.config', 'proofvow');
}

export function getTrustStorePath(): string {
  return join(getUserConfigDir(), 'trust.json');
}

export function getUserSettingsPath(): string {
  return join(getUserConfigDir(), 'settings.json');
}

export function getUserEvidenceDir(repoRoot: string): string {
  const canonical = resolveCanonicalPath(repoRoot);
  const repoKey = sha256String(canonical).slice(0, 16);
  return join(getUserConfigDir(), 'reports', repoKey);
}

/**
 * Computes a deterministic SHA-256 fingerprint of all executable configuration
 * for a repository (canonical path, planned commands, package.json scripts,
 * and .proofvow.yml / .proofrail.yml contents). Any edit invalidates trust.
 */
export function computeExecutionConfigHash(
  repoRoot: string,
  commands: CheckCommand[],
  configRawText: string | null,
): string {
  const canonicalRoot = resolveCanonicalPath(repoRoot);
  const pkgRaw = readTextFileSafe(join(canonicalRoot, 'package.json')) ?? '';
  let scriptsSection = '';
  try {
    const parsed = JSON.parse(pkgRaw) as { scripts?: Record<string, string> };
    scriptsSection = JSON.stringify(parsed.scripts ?? {});
  } catch {
    scriptsSection = pkgRaw;
  }

  const commandList = commands
    .map((c) => `${c.id}|${c.executable}|${c.args.join('\u0000')}|${resolveCanonicalPath(c.cwd)}`)
    .sort()
    .join('\n');

  return sha256String(
    [
      `root:${canonicalRoot}`,
      `commands:\n${commandList}`,
      `scripts:${scriptsSection}`,
      `config:${configRawText ?? ''}`,
    ].join('\n---\n'),
  );
}

function loadTrustStore(): TrustStoreFile {
  const parsed = readJsonFileSafe<TrustStoreFile>(getTrustStorePath());
  if (!parsed || parsed.schemaVersion !== 1 || typeof parsed.records !== 'object') {
    return { schemaVersion: 1, records: {} };
  }
  return parsed;
}

export function checkRepositoryTrust(
  repoRoot: string,
  configHash: string,
): { trusted: boolean; reason: string; record?: TrustRecord } {
  const canonical = resolveCanonicalPath(repoRoot);
  const store = loadTrustStore();
  const record = store.records[canonical];

  if (!record) {
    return {
      trusted: false,
      reason: 'Repository has not been approved in your user-local ProofVow trust store.',
    };
  }

  if (record.configHash !== configHash) {
    return {
      trusted: false,
      reason:
        'Previously approved execution configuration changed (scripts, commands, or config modified). Re-approval required.',
      record,
    };
  }

  return {
    trusted: true,
    reason: `Approved on ${record.approvedAt} in user-local trust store.`,
    record,
  };
}

export function saveRepositoryTrust(
  repoRoot: string,
  configHash: string,
  commands: CheckCommand[],
): TrustRecord {
  const canonical = resolveCanonicalPath(repoRoot);
  const store = loadTrustStore();
  const record: TrustRecord = {
    repoPath: canonical,
    configHash,
    approvedAt: new Date().toISOString(),
    approvedCommands: commands.map((c) => c.displayCommand),
  };
  store.records[canonical] = record;
  writeFileAtomic(getTrustStorePath(), JSON.stringify(store, null, 2) + '\n');
  return record;
}

export function revokeRepositoryTrust(repoRoot: string): boolean {
  const canonical = resolveCanonicalPath(repoRoot);
  const store = loadTrustStore();
  if (!store.records[canonical]) {
    return false;
  }
  delete store.records[canonical];
  writeFileAtomic(getTrustStorePath(), JSON.stringify(store, null, 2) + '\n');
  return true;
}

export function loadUserSettings(): UserSettings {
  const parsed = readJsonFileSafe<UserSettings>(getUserSettingsPath());
  if (!parsed || parsed.schemaVersion !== 1 || !parsed.ai) {
    return {
      schemaVersion: 1,
      ai: { provider: 'none' },
    };
  }
  return parsed;
}

export function saveUserSettings(settings: UserSettings): void {
  writeFileAtomic(getUserSettingsPath(), JSON.stringify(settings, null, 2) + '\n');
}
