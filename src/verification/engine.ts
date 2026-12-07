import { resolve } from 'node:path';
import type {
  CheckCategory,
  CheckCommand,
  CheckResult,
  ProofrailConfig,
} from '../core/types.js';
import { redactSecretsInText } from '../security/security-scanner.js';
import { isPathInside } from '../utils/paths.js';
import { isCommandAvailable, runProcess, tokenizeCommand } from '../utils/process.js';

export interface PlannedVerification {
  commands: CheckCommand[];
  skipped: Array<{ id: string; name: string; category: CheckCategory; reason: string }>;
}

function isCategoryEnabled(category: CheckCategory, config: ProofrailConfig): boolean {
  switch (category) {
    case 'tests':
    case 'unit-tests':
    case 'integration-tests':
      return config.verification.tests;
    case 'typecheck':
      return config.verification.typecheck;
    case 'lint':
      return config.verification.lint;
    case 'build':
      return config.verification.build;
    case 'format':
      return config.verification.format;
    case 'security':
    case 'custom':
      return true;
  }
}

export function buildVerificationPlan(
  rootDir: string,
  discoveredChecks: CheckCommand[],
  config: ProofrailConfig,
): PlannedVerification {
  const commands: CheckCommand[] = [];
  const skipped: Array<{ id: string; name: string; category: CheckCategory; reason: string }> = [];
  const seenKeys = new Set<string>();

  for (const check of discoveredChecks) {
    const key = `${check.cwd}::${check.displayCommand}`;
    if (seenKeys.has(key)) {
      continue;
    }

    if (!isCategoryEnabled(check.category, config)) {
      skipped.push({
        id: check.id,
        name: check.name,
        category: check.category,
        reason: `Disabled in configuration (verification.${check.category === 'unit-tests' || check.category === 'integration-tests' ? 'tests' : check.category} = false).`,
      });
      continue;
    }

    seenKeys.add(key);
    commands.push(check);
  }

  // Add custom checks from .proofrail.yml
  for (let i = 0; i < config.customChecks.length; i++) {
    const custom = config.customChecks[i]!;
    const checkCwd = custom.cwd ? resolve(rootDir, custom.cwd) : rootDir;
    if (!isPathInside(rootDir, checkCwd)) {
      skipped.push({
        id: `custom:${i}`,
        name: custom.name,
        category: custom.category ?? 'custom',
        reason: `Rejected custom check working directory "${custom.cwd}" outside repository root.`,
      });
      continue;
    }

    let tokens: string[];
    try {
      tokens = tokenizeCommand(custom.command);
    } catch (err) {
      skipped.push({
        id: `custom:${i}`,
        name: custom.name,
        category: custom.category ?? 'custom',
        reason: `Invalid command syntax: ${err instanceof Error ? err.message : String(err)}`,
      });
      continue;
    }

    const executable = tokens[0];
    if (!executable) {
      skipped.push({
        id: `custom:${i}`,
        name: custom.name,
        category: custom.category ?? 'custom',
        reason: 'Empty custom command.',
      });
      continue;
    }

    const displayCommand = custom.command.trim();
    const key = `${checkCwd}::${displayCommand}`;
    if (seenKeys.has(key)) {
      continue;
    }
    seenKeys.add(key);

    commands.push({
      id: `custom:${custom.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: custom.name,
      category: custom.category ?? 'custom',
      executable,
      args: tokens.slice(1),
      displayCommand,
      cwd: checkCwd,
      source: 'config',
      timeoutSeconds: custom.timeout,
    });
  }

  return { commands, skipped };
}

export interface ExecutionHooks {
  onCheckStart?: (check: CheckCommand) => void;
  onCheckComplete?: (result: CheckResult) => void;
}

export interface ExecutePlanOptions {
  config: ProofrailConfig;
  signal?: AbortSignal;
  hooks?: ExecutionHooks;
}

async function executeSingleCheck(
  check: CheckCommand,
  config: ProofrailConfig,
  signal?: AbortSignal,
): Promise<CheckResult> {
  const startedAt = new Date().toISOString();
  const timeoutSec = check.timeoutSeconds ?? config.execution.timeout;

  if (signal?.aborted) {
    return {
      id: check.id,
      name: check.name,
      category: check.category,
      displayCommand: check.displayCommand,
      status: 'cancelled',
      exitCode: null,
      durationMs: 0,
      stdout: '',
      stderr: '',
      reason: 'Cancelled before execution.',
      startedAt,
      finishedAt: new Date().toISOString(),
    };
  }

  const available = await isCommandAvailable(check.executable, check.cwd);
  if (!available) {
    return {
      id: check.id,
      name: check.name,
      category: check.category,
      displayCommand: check.displayCommand,
      status: 'unavailable',
      exitCode: null,
      durationMs: 0,
      stdout: '',
      stderr: '',
      reason: `Executable "${check.executable}" was not found on PATH.`,
      startedAt,
      finishedAt: new Date().toISOString(),
    };
  }

  const runResult = await runProcess({
    executable: check.executable,
    args: check.args,
    cwd: check.cwd,
    timeoutMs: timeoutSec * 1000,
    signal,
  });

  const finishedAt = new Date().toISOString();
  const redact = config.security.redactSecrets;
  const stdout = redact ? redactSecretsInText(runResult.stdout) : runResult.stdout;
  const stderr = redact ? redactSecretsInText(runResult.stderr) : runResult.stderr;

  if (runResult.cancelled) {
    return {
      id: check.id,
      name: check.name,
      category: check.category,
      displayCommand: check.displayCommand,
      status: 'cancelled',
      exitCode: runResult.exitCode,
      durationMs: runResult.durationMs,
      stdout,
      stderr,
      reason: 'Check cancelled.',
      startedAt,
      finishedAt,
    };
  }

  if (runResult.timedOut) {
    return {
      id: check.id,
      name: check.name,
      category: check.category,
      displayCommand: check.displayCommand,
      status: 'timed_out',
      exitCode: runResult.exitCode,
      durationMs: runResult.durationMs,
      stdout,
      stderr,
      timedOut: true,
      reason: `Check exceeded timeout of ${timeoutSec}s.`,
      startedAt,
      finishedAt,
    };
  }

  if (runResult.spawnError === 'ENOENT') {
    return {
      id: check.id,
      name: check.name,
      category: check.category,
      displayCommand: check.displayCommand,
      status: 'unavailable',
      exitCode: null,
      durationMs: runResult.durationMs,
      stdout,
      stderr,
      reason: `Command executable "${check.executable}" could not be spawned (ENOENT).`,
      startedAt,
      finishedAt,
    };
  }

  if (runResult.spawnError) {
    return {
      id: check.id,
      name: check.name,
      category: check.category,
      displayCommand: check.displayCommand,
      status: 'failed',
      exitCode: runResult.exitCode,
      durationMs: runResult.durationMs,
      stdout,
      stderr,
      reason: `Process execution error: ${runResult.spawnError}`,
      startedAt,
      finishedAt,
    };
  }

  const passed = runResult.exitCode === 0;
  return {
    id: check.id,
    name: check.name,
    category: check.category,
    displayCommand: check.displayCommand,
    status: passed ? 'passed' : 'failed',
    exitCode: runResult.exitCode,
    durationMs: runResult.durationMs,
    stdout,
    stderr,
    reason: passed ? undefined : `Exited with code ${runResult.exitCode ?? 'unknown'}.`,
    startedAt,
    finishedAt,
  };
}

export async function executeVerificationPlan(
  plan: PlannedVerification,
  options: ExecutePlanOptions,
): Promise<CheckResult[]> {
  const { config, signal, hooks } = options;
  const results: CheckResult[] = [];

  if (!config.execution.parallel || plan.commands.length <= 1) {
    for (const check of plan.commands) {
      hooks?.onCheckStart?.(check);
      const result = await executeSingleCheck(check, config, signal);
      results.push(result);
      hooks?.onCheckComplete?.(result);
    }
    return results;
  }

  // Parallel execution with bounded concurrency
  const concurrency = Math.max(1, Math.min(config.execution.maxConcurrency, plan.commands.length));
  const orderedResults = new Array<CheckResult>(plan.commands.length);
  let nextIndex = 0;

  const worker = async (): Promise<void> => {
    while (true) {
      const idx = nextIndex++;
      if (idx >= plan.commands.length) {
        return;
      }
      const check = plan.commands[idx]!;
      hooks?.onCheckStart?.(check);
      const result = await executeSingleCheck(check, config, signal);
      orderedResults[idx] = result;
      hooks?.onCheckComplete?.(result);
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return orderedResults;
}
