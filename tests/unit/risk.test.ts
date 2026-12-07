import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { analyzeChangeRisk } from '../../src/risk/risk-analyzer.js';

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'proofrail-risk-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('Deterministic change-risk analysis', () => {
  it('classifies auth, migrations, CI/CD, deleted tests, and destructive SQL accurately', () => {
    const dir = createTempDir();
    mkdirSync(join(dir, 'src', 'auth'), { recursive: true });
    mkdirSync(join(dir, 'migrations'), { recursive: true });
    mkdirSync(join(dir, '.github', 'workflows'), { recursive: true });

    writeFileSync(join(dir, 'src', 'auth', 'jwt.ts'), '// @ts-nocheck\nexport const secret = process.env.JWT_SECRET;\n');
    writeFileSync(join(dir, 'migrations', '001.sql'), 'DROP TABLE legacy_users;\n');
    writeFileSync(join(dir, '.github', 'workflows', 'deploy.yml'), 'name: deploy\n');

    const findings = analyzeChangeRisk({
      rootDir: dir,
      changedFiles: [
        { path: 'src/auth/jwt.ts', status: 'modified', staged: true, unstaged: false, additions: 10, deletions: 2 },
        { path: 'migrations/001.sql', status: 'added', staged: true, unstaged: false, additions: 1, deletions: 0 },
        { path: '.github/workflows/deploy.yml', status: 'modified', staged: true, unstaged: false, additions: 3, deletions: 1 },
        { path: 'tests/auth.test.ts', status: 'deleted', staged: true, unstaged: false, additions: 0, deletions: 50 },
      ],
    });

    const categories = findings.map((f) => f.category);
    expect(categories).toContain('authentication');
    expect(categories).toContain('database-migrations');
    expect(categories).toContain('ci-cd');
    expect(categories).toContain('deleted-tests');
    expect(categories).toContain('disabled-security-checks');
    expect(categories).toContain('destructive-operations');
    expect(findings.every((f) => f.evidenceType === 'heuristic')).toBe(true);
  });
});
