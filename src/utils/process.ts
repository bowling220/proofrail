import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

export interface ProcessRunOptions {
  executable: string;
  args: string[];
  cwd: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  env?: NodeJS.ProcessEnv;
  maxOutputBytes?: number;
  /**
   * When false, inherits full process.env (default: true = minimal safe allowlist).
   */
  sanitizeEnv?: boolean;
}

export interface ProcessRunResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  durationMs: number;
  timedOut: boolean;
  cancelled: boolean;
  spawnError?: string;
}

/**
 * Pluggable execution backend abstraction.
 * Allows local host execution today and isolated/containerized backends without
 * rewriting adapters, policy evaluation, or evidence reporting.
 */
export interface ExecutionBackend {
  readonly id: string;
  readonly isolated: boolean;
  readonly description: string;
  run(options: ProcessRunOptions): Promise<ProcessRunResult>;
  isAvailable(executable: string, cwd: string): Promise<boolean>;
}

const DEFAULT_MAX_OUTPUT_BYTES = 512 * 1024;
const WINDOWS_SHELL_META = /[&|<>^%\r\n]/;

/**
 * Minimal allowlist of non-sensitive environment variables required for
 * cross-platform Node, Git, Python, Go, and Rust toolchains to function.
 */
const ENV_ALLOWLIST = new Set([
  'PATH',
  'Path',
  'HOME',
  'USER',
  'USERNAME',
  'USERPROFILE',
  'HOMEDRIVE',
  'HOMEPATH',
  'APPDATA',
  'LOCALAPPDATA',
  'PROGRAMDATA',
  'PROGRAMFILES',
  'PROGRAMFILES(X86)',
  'SYSTEMROOT',
  'SystemRoot',
  'COMSPEC',
  'ComSpec',
  'PATHEXT',
  'WINDIR',
  'OS',
  'TEMP',
  'TMP',
  'TMPDIR',
  'LANG',
  'LC_ALL',
  'LC_CTYPE',
  'TERM',
  'COLORTERM',
  'NO_COLOR',
  'FORCE_COLOR',
  'CI',
  'TZ',
  'NODE_ENV',
  'npm_execpath',
  'npm_node_execpath',
  'GOPATH',
  'GOROOT',
  'GOMODCACHE',
  'CARGO_HOME',
  'RUSTUP_HOME',
  'VIRTUAL_ENV',
  'PYTHONPATH',
  'GIT_TERMINAL_PROMPT',
]);

const SENSITIVE_ENV_NAME =
  /(TOKEN|SECRET|PASSWORD|PASSWD|API_KEY|APIKEY|PRIVATE_KEY|CREDENTIAL|AUTH|COOKIE|SESSION|AWS_|AZURE_|GCP_|GOOGLE_APPLICATION|GITHUB_|NPM_|STRIPE_|OPENAI_|ANTHROPIC_|GEMINI_)/i;

/**
 * Builds a minimal, sanitized environment for child processes so developer
 * shell credentials (AWS keys, GitHub/npm tokens, AI API keys, etc.) are not
 * exposed to project verification scripts.
 */
export function sanitizeProcessEnv(
  sourceEnv: NodeJS.ProcessEnv = process.env,
  overrides?: NodeJS.ProcessEnv,
): NodeJS.ProcessEnv {
  const clean: NodeJS.ProcessEnv = {};

  for (const [key, value] of Object.entries(sourceEnv)) {
    if (value === undefined) continue;
    if (SENSITIVE_ENV_NAME.test(key)) continue;
    if (ENV_ALLOWLIST.has(key) || ENV_ALLOWLIST.has(key.toUpperCase())) {
      clean[key] = value;
    }
  }

  // Always disable interactive Git credential prompts inside automated checks
  clean.GIT_TERMINAL_PROMPT = '0';

  if (overrides) {
    for (const [key, value] of Object.entries(overrides)) {
      if (value !== undefined) {
        clean[key] = value;
      }
    }
  }

  return clean;
}

/**
 * Splits a command string into argv tokens respecting quotes without invoking a shell.
 */
export function tokenizeCommand(command: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let escaping = false;

  for (let i = 0; i < command.length; i++) {
    const ch = command[i]!;
    if (escaping) {
      current += ch;
      escaping = false;
      continue;
    }

    if (ch === '\\' && !inSingle) {
      const next = command[i + 1];
      if (next === '"' || next === "'" || next === ' ' || next === '\\') {
        escaping = true;
        continue;
      }
    }

    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }

    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }

    if (/\s/.test(ch) && !inSingle && !inDouble) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }

    current += ch;
  }

  if (inSingle || inDouble) {
    throw new Error('Unterminated quote in command string');
  }

  if (current.length > 0) {
    tokens.push(current);
  }

  return tokens;
}

/**
 * Resolves `npm` to `node <npm-cli.js>` so npm commands run with `shell: false`
 * on all platforms including Windows.
 */
export function resolveNpmCliPath(): string | null {
  if (process.env.npm_execpath && existsSync(process.env.npm_execpath)) {
    if (process.env.npm_execpath.endsWith('.js')) {
      return process.env.npm_execpath;
    }
  }

  const nodeDir = dirname(process.execPath);
  const candidates = [
    join(nodeDir, 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    resolve(nodeDir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  return null;
}

function resolveExecutable(executable: string, args: string[]): {
  executable: string;
  args: string[];
  useWindowsCmd: boolean;
} {
  if (executable === 'npm') {
    const npmCli = resolveNpmCliPath();
    if (npmCli) {
      return {
        executable: process.execPath,
        args: [npmCli, ...args],
        useWindowsCmd: false,
      };
    }
  }

  if (executable === 'node') {
    return {
      executable: process.execPath,
      args,
      useWindowsCmd: false,
    };
  }

  if (process.platform === 'win32') {
    const lower = executable.toLowerCase();
    if (
      lower === 'pnpm' ||
      lower === 'yarn' ||
      lower === 'npx' ||
      lower === 'npm' ||
      lower.endsWith('.cmd') ||
      lower.endsWith('.bat')
    ) {
      return {
        executable,
        args,
        useWindowsCmd: true,
      };
    }
  }

  return {
    executable,
    args,
    useWindowsCmd: false,
  };
}

function terminateProcessTree(pid: number | undefined): void {
  if (!pid) {
    return;
  }

  if (process.platform === 'win32') {
    try {
      spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], {
        stdio: 'ignore',
        shell: false,
      });
    } catch {
      // Best-effort cleanup
    }
    return;
  }

  try {
    process.kill(pid, 'SIGTERM');
  } catch {
    // Process may already have exited
  }
}

function appendCapped(current: string, chunk: string, maxBytes: number): string {
  if (current.length >= maxBytes) {
    return current;
  }
  const remaining = maxBytes - current.length;
  if (chunk.length <= remaining) {
    return current + chunk;
  }
  return current + chunk.slice(0, remaining) + '\n... [output truncated]';
}

export async function runProcess(options: ProcessRunOptions): Promise<ProcessRunResult> {
  const start = performance.now();
  const maxBytes = options.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES;
  const resolved = resolveExecutable(options.executable, options.args);

  if (resolved.useWindowsCmd) {
    for (const part of [resolved.executable, ...resolved.args]) {
      if (WINDOWS_SHELL_META.test(part)) {
        return {
          exitCode: null,
          stdout: '',
          stderr: `Rejected argument containing unsafe shell metacharacters: ${part}`,
          durationMs: Math.round(performance.now() - start),
          timedOut: false,
          cancelled: false,
          spawnError: 'UNSAFE_ARGUMENT',
        };
      }
    }
  }

  const childEnv =
    options.sanitizeEnv === false
      ? { ...process.env, ...options.env }
      : sanitizeProcessEnv(process.env, options.env);

  return new Promise<ProcessRunResult>((resolvePromise) => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let cancelled = false;
    let settled = false;

    const finish = (exitCode: number | null, spawnError?: string): void => {
      if (settled) {
        return;
      }
      settled = true;
      if (timer) {
        clearTimeout(timer);
      }
      if (options.signal) {
        options.signal.removeEventListener('abort', onAbort);
      }
      resolvePromise({
        exitCode,
        stdout,
        stderr,
        durationMs: Math.round(performance.now() - start),
        timedOut,
        cancelled,
        spawnError,
      });
    };

    const spawnCmd = resolved.useWindowsCmd ? 'cmd.exe' : resolved.executable;
    const spawnArgs = resolved.useWindowsCmd
      ? ['/d', '/s', '/c', resolved.executable, ...resolved.args]
      : resolved.args;

    const child = spawn(spawnCmd, spawnArgs, {
      cwd: options.cwd,
      env: childEnv,
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const onAbort = (): void => {
      cancelled = true;
      terminateProcessTree(child.pid);
    };

    if (options.signal) {
      if (options.signal.aborted) {
        onAbort();
      } else {
        options.signal.addEventListener('abort', onAbort, { once: true });
      }
    }

    const timer =
      options.timeoutMs && options.timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            terminateProcessTree(child.pid);
          }, options.timeoutMs)
        : undefined;

    child.stdout?.on('data', (chunk: Buffer) => {
      stdout = appendCapped(stdout, chunk.toString('utf8'), maxBytes);
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      stderr = appendCapped(stderr, chunk.toString('utf8'), maxBytes);
    });

    child.on('error', (err: NodeJS.ErrnoException) => {
      finish(null, err.code ?? err.message);
    });

    child.on('close', (code) => {
      finish(code);
    });
  });
}

export async function isCommandAvailable(executable: string, cwd: string): Promise<boolean> {
  if (executable === 'node') {
    return true;
  }
  if (executable === 'npm' && resolveNpmCliPath()) {
    return true;
  }

  const probe = process.platform === 'win32' ? 'where' : 'which';
  const result = await runProcess({
    executable: probe,
    args: [executable],
    cwd,
    timeoutMs: 5000,
  });
  return result.exitCode === 0;
}

export class LocalHostExecutionBackend implements ExecutionBackend {
  readonly id = 'local-host';
  readonly isolated = false;
  readonly description =
    'Executes commands directly on the local host OS with sanitized environment variables (not a kernel/network sandbox).';

  run(options: ProcessRunOptions): Promise<ProcessRunResult> {
    return runProcess(options);
  }

  isAvailable(executable: string, cwd: string): Promise<boolean> {
    return isCommandAvailable(executable, cwd);
  }
}

export function createDefaultExecutionBackend(): ExecutionBackend {
  return new LocalHostExecutionBackend();
}
