import { chmodSync } from 'node:fs';
import { join } from 'node:path';
import { getUserConfigDir } from '../security/trust-store.js';
import { readJsonFileSafe, writeFileAtomic } from '../utils/fs.js';
import { resolveCanonicalPath } from '../utils/paths.js';

export interface TeamsCredentialProfile {
  endpoint: string;
  token: string;
  orgId?: string;
  orgSlug?: string;
  credentialName?: string;
  savedAt: string;
}

export interface TeamsRepoLink {
  repoPath: string;
  repoId: string;
  repoFullName?: string;
  connectedAt: string;
}

interface TeamsConfigStore {
  schemaVersion: 1;
  profile: TeamsCredentialProfile | null;
  links: Record<string, TeamsRepoLink>;
}

export function getTeamsStorePath(): string {
  return join(getUserConfigDir(), 'teams.json');
}

export function isAllowedTeamsEndpoint(endpoint: string): { valid: boolean; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    return { valid: false, reason: 'Invalid endpoint URL.' };
  }
  if (parsed.protocol === 'https:') {
    return { valid: true };
  }
  if (
    parsed.protocol === 'http:' &&
    (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost' || parsed.hostname === '::1')
  ) {
    return { valid: true };
  }
  return {
    valid: false,
    reason: 'Endpoint must use HTTPS (plain HTTP is allowed only for localhost / 127.0.0.1 development).',
  };
}

function loadStore(): TeamsConfigStore {
  const parsed = readJsonFileSafe<TeamsConfigStore>(getTeamsStorePath());
  if (parsed && parsed.schemaVersion === 1 && typeof parsed.links === 'object') {
    return parsed;
  }
  return { schemaVersion: 1, profile: null, links: {} };
}

function saveStore(store: TeamsConfigStore): void {
  const path = getTeamsStorePath();
  writeFileAtomic(path, `${JSON.stringify(store, null, 2)}\n`);
  if (process.platform !== 'win32') {
    try {
      chmodSync(path, 0o600);
    } catch {
      // Best-effort POSIX permission hardening
    }
  }
}

export function getTeamsProfile(): TeamsCredentialProfile | null {
  return loadStore().profile;
}

export function saveTeamsProfile(profile: TeamsCredentialProfile): void {
  const store = loadStore();
  store.profile = {
    ...profile,
    endpoint: profile.endpoint.replace(/\/+$/, ''),
  };
  saveStore(store);
}

export function clearTeamsProfile(): void {
  const store = loadStore();
  store.profile = null;
  saveStore(store);
}

export function connectRepoToTeams(repoRoot: string, repoId: string, repoFullName?: string): TeamsRepoLink {
  const canonical = resolveCanonicalPath(repoRoot);
  const store = loadStore();
  const link: TeamsRepoLink = {
    repoPath: canonical,
    repoId,
    repoFullName,
    connectedAt: new Date().toISOString(),
  };
  store.links[canonical] = link;
  saveStore(store);
  return link;
}

export function getConnectedTeamsRepo(repoRoot: string): TeamsRepoLink | null {
  const canonical = resolveCanonicalPath(repoRoot);
  return loadStore().links[canonical] ?? null;
}
