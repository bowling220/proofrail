import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

let cachedVersion: string | undefined;

export function getProofvowVersion(): string {
  if (cachedVersion) {
    return cachedVersion;
  }

  const currentDir = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(currentDir, '../../package.json'),
    resolve(currentDir, '../../../package.json'),
  ];

  for (const candidate of candidates) {
    try {
      const raw = readFileSync(candidate, 'utf8');
      const parsed = JSON.parse(raw) as { name?: string; version?: string };
      if (
        (parsed.name === 'proofvow' || parsed.name === 'proofrail') &&
        typeof parsed.version === 'string'
      ) {
        cachedVersion = parsed.version;
        return cachedVersion;
      }
    } catch {
      // Try next candidate
    }
  }

  cachedVersion = '0.1.0-beta.1';
  return cachedVersion;
}

/** @deprecated Use getProofvowVersion */
export const getProofrailVersion = getProofvowVersion;
