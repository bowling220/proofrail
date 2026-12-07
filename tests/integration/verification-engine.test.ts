import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { getDefaultConfig } from '../../src/policies/config.js';
import { buildVerificationPlan, executeVerificationPlan } from '../../src/verification/engine.js';

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'proofrail-engine-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('Verification engine execution', () => {
  it('distinguishes passed, failed, timed-out, unavailable, and skipped checks and redacts secrets in output', async () => {
    const dir = createTempDir();
    const config = getDefaultConfig();
    config.trusted = true;
    config.verification.lint = false;
    config.customChecks = [
      {
        name: 'Passing check',
        command: 'node -e "console.log(\'ok AKIAIOSFODNN7EXAMPLE\')"',
        category: 'custom',
      },
      {
        name: 'Failing check',
        command: 'node -e "console.error(\'boom\'); process.exit(2)"',
        category: 'custom',
      },
      {
        name: 'Timeout check',
        command: 'node -e "setTimeout(() => {}, 10000)"',
        category: 'custom',
        timeout: 1,
      },
      {
        name: 'Missing binary',
        command: 'nonexistent-proofrail-tool-xyz --version',
        category: 'custom',
      },
    ];

    const plan = buildVerificationPlan(
      dir,
      [
        {
          id: 'lint:lint',
          name: 'Lint (lint)',
          category: 'lint',
          executable: 'npm',
          args: ['run', 'lint'],
          displayCommand: 'npm run lint',
          cwd: dir,
          source: 'discovered',
        },
      ],
      config,
    );

    expect(plan.skipped).toHaveLength(1);
    expect(plan.skipped[0]?.category).toBe('lint');

    const results = await executeVerificationPlan(plan, { config });
    expect(results).toHaveLength(4);

    const passRes = results.find((r) => r.name === 'Passing check');
    expect(passRes?.status).toBe('passed');
    expect(passRes?.exitCode).toBe(0);
    expect(passRes?.stdout).not.toContain('AKIAIOSFODNN7EXAMPLE');
    expect(passRes?.stdout).toContain('[REDACTED]');

    const failRes = results.find((r) => r.name === 'Failing check');
    expect(failRes?.status).toBe('failed');
    expect(failRes?.exitCode).toBe(2);

    const timeoutRes = results.find((r) => r.name === 'Timeout check');
    expect(timeoutRes?.status).toBe('timed_out');
    expect(timeoutRes?.timedOut).toBe(true);

    const unavailableRes = results.find((r) => r.name === 'Missing binary');
    expect(unavailableRes?.status).toBe('unavailable');
  });

  it('supports parallel execution while preserving check order', async () => {
    const dir = createTempDir();
    const config = getDefaultConfig();
    config.trusted = true;
    config.execution.parallel = true;
    config.execution.maxConcurrency = 2;
    config.customChecks = [
      { name: 'First', command: 'node -e "setTimeout(() => console.log(1), 50)"', category: 'custom' },
      { name: 'Second', command: 'node -e "console.log(2)"', category: 'custom' },
    ];

    const plan = buildVerificationPlan(dir, [], config);
    const results = await executeVerificationPlan(plan, { config });

    expect(results.map((r) => r.name)).toEqual(['First', 'Second']);
    expect(results.every((r) => r.status === 'passed')).toBe(true);
  });
});
