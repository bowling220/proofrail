import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export function fileExists(filePath: string): boolean {
  try {
    return existsSync(filePath);
  } catch {
    return false;
  }
}

export function isDirectory(dirPath: string): boolean {
  try {
    return statSync(dirPath).isDirectory();
  } catch {
    return false;
  }
}

export function readTextFileSafe(filePath: string, maxBytes = 1024 * 1024): string | null {
  try {
    const stats = statSync(filePath);
    if (!stats.isFile() || stats.size > maxBytes) {
      return null;
    }
    const buf = readFileSync(filePath);
    // Skip binary files containing null bytes in the first 4KB
    const inspectLen = Math.min(buf.length, 4096);
    for (let i = 0; i < inspectLen; i++) {
      if (buf[i] === 0) {
        return null;
      }
    }
    return buf.toString('utf8');
  } catch {
    return null;
  }
}

export function readJsonFileSafe<T>(filePath: string): T | null {
  const content = readTextFileSafe(filePath);
  if (content === null) {
    return null;
  }
  try {
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

export function writeFileAtomic(filePath: string, content: string): void {
  const parent = dirname(filePath);
  mkdirSync(parent, { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tempPath, content, 'utf8');
  renameSync(tempPath, filePath);
}
