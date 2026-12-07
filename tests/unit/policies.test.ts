import { describe, expect, it } from 'vitest';
import { ConfigValidationError, parseConfigYaml } from '../../src/policies/config.js';
import { evaluatePolicies, hasBlockingPolicyViolation } from '../../src/policies/evaluator.js';
import type { CheckResult } from '../../src/core/types.js';

describe('Configuration validation and policy evaluation', () => {
  it('validates valid .proofrail.yml with defaults', () => {
    const config = parseConfigYaml(`
version: 1
verification:
  tests: true
  lint: false
execution:
  timeout: 120
  parallel: true
policies:
  - name: Auth changes
    paths:
      - "src/auth/**"
    require:
      - tests
      - typecheck
    severity: high
`);

    expect(config.version).toBe(1);
    expect(config.trusted).toBeUndefined();
    expect(config.verification.lint).toBe(false);
    expect(config.execution.timeout).toBe(120);
    expect(config.execution.parallel).toBe(true);
    expect(config.policies).toHaveLength(1);
  });

  it('rejects invalid configuration with clear field-level errors', () => {
    expect(() =>
      parseConfigYaml(`
version: 2
execution:
  timeout: -10
`),
    ).toThrow(ConfigValidationError);
  });

  it('flags policy violations when required checks fail, are skipped, or were not run', () => {
    const policies = [
      {
        name: 'Auth changes',
        paths: ['src/auth/**'],
        require: ['tests', 'typecheck'],
        severity: 'high' as const,
      },
    ];

    const changedFiles = [
      {
        path: 'src/auth/login.ts',
        status: 'modified' as const,
        staged: true,
        unstaged: false,
        additions: 5,
        deletions: 2,
      },
    ];

    const skippedOrFailed: CheckResult[] = [
      {
        id: 'tests:test',
        name: 'Test suite',
        category: 'tests',
        displayCommand: 'npm run test',
        status: 'skipped',
        exitCode: null,
        durationMs: 0,
        stdout: '',
        stderr: '',
        startedAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
      },
      {
        id: 'typecheck:typecheck',
        name: 'Type check',
        category: 'typecheck',
        displayCommand: 'npm run typecheck',
        status: 'passed',
        exitCode: 0,
        durationMs: 100,
        stdout: '',
        stderr: '',
        startedAt: new Date().toISOString(),
        finishedAt: new Date().toISOString(),
      },
    ];

    const violations = evaluatePolicies(policies, changedFiles, skippedOrFailed);
    expect(violations).toHaveLength(1);
    expect(violations[0]?.policyName).toBe('Auth changes');
    expect(violations[0]?.missingOrFailedChecks[0]).toContain('tests');
    expect(hasBlockingPolicyViolation(violations, 'medium')).toBe(true);
  });
});
