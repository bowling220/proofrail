import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { EXIT_CODES } from '../../src/core/exit-codes.js';
import { runProcess } from '../../src/utils/process.js';

const CLI_TS = resolve(process.cwd(), 'src', 'cli', 'index.ts');
const TSX_CLI = resolve(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'proofrail-cli-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

async function runCli(args: string[], cwd: string, env?: NodeJS.ProcessEnv) {
  return runProcess({
    executable: process.execPath,
    args: [TSX_CLI, CLI_TS, ...args],
    cwd,
    env: { ...env, NO_COLOR: '1', PROOFVOW_CONFIG_DIR: join(cwd, '.tmp-user-cfg') },
    timeoutMs: 15000,
    sanitizeEnv: false,
  });
}

describe('CLI binary non-interactive execution and exit codes', () => {
  it('prints version and help cleanly', async () => {
    const dir = createTempDir();
    const ver = await runCli(['--version'], dir);
    expect(ver.exitCode).toBe(0);
    expect(ver.stdout.trim()).toMatch(/^\d+\.\d+\.\d+/);

    const help = await runCli(['--help'], dir);
    expect(help.exitCode).toBe(0);
    expect(help.stdout).toContain('proofvow');
    expect(help.stdout).toContain('check');
  });

  it('returns exit code 5 for untrusted project and exit code 2 for invalid config', async () => {
    const dir = createTempDir();
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'cli-test', scripts: { test: 'node -e "process.exit(0)"' } }),
    );

    const untrusted = await runCli(['check', '--json'], dir);
    expect(untrusted.exitCode).toBe(EXIT_CODES.UNTRUSTED_EXECUTION);
    const parsed = JSON.parse(untrusted.stdout) as { overallStatus: string };
    expect(parsed.overallStatus).toBe('incomplete');

    // Dry run succeeds with exit 0
    const dry = await runCli(['check', '--dry-run', '--json'], dir);
    expect(dry.exitCode).toBe(EXIT_CODES.SUCCESS);
    expect(JSON.parse(dry.stdout).overallStatus).toBe('dry_run');

    // Invalid config returns exit 2
    writeFileSync(join(dir, '.proofrail.yml'), 'version: 999\n');
    const badCfg = await runCli(['check', '--json'], dir);
    expect(badCfg.exitCode).toBe(EXIT_CODES.CONFIG_ERROR);
  });

  it('runs init, status, doctor, check --trust, report, history, and explain non-interactively', async () => {
    const dir = createTempDir();
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'cli-flow', scripts: { test: 'node -e "console.log(\'ok\')"' } }),
    );

    const initRes = await runCli(['init', '--trust', '--yes'], dir);
    expect(initRes.exitCode).toBe(0);

    const doctorRes = await runCli(['doctor', '--json'], dir);
    expect(doctorRes.exitCode).toBe(0);
    expect(JSON.parse(doctorRes.stdout).configTrusted).toBe(true);

    const checkRes = await runCli(['check', '--plain'], dir);
    expect(checkRes.exitCode).toBe(0);
    expect(checkRes.stdout).toContain('[PASSED]');

    const reportRes = await runCli(['report', '--json'], dir);
    expect(reportRes.exitCode).toBe(0);
    expect(JSON.parse(reportRes.stdout).overallStatus).toBe('passed');

    const historyRes = await runCli(['history', '--json'], dir);
    expect(historyRes.exitCode).toBe(0);
    expect(JSON.parse(historyRes.stdout).entries).toHaveLength(1);

    const explainRes = await runCli(['explain', '--plain'], dir);
    expect(explainRes.exitCode).toBe(0);
    expect(explainRes.stdout).toContain('PROOFVOW EXPLANATION');

    const mdRes = await runCli(['report', '--format', 'markdown'], dir);
    expect(mdRes.exitCode).toBe(0);
    expect(mdRes.stdout).toContain('# ProofVow Verification Report');

    const htmlPath = join(dir, 'report.html');
    const htmlRes = await runCli(['report', '--format', 'html', '--out', htmlPath], dir);
    expect(htmlRes.exitCode).toBe(0);

    const ciRes = await runCli(['ci', 'init'], dir);
    expect(ciRes.exitCode).toBe(0);
    expect(ciRes.stdout).toContain('Created GitHub Actions workflow');

    const sarifRes = await runCli(['report', '--format', 'sarif'], dir);
    expect(sarifRes.exitCode).toBe(0);
    expect(JSON.parse(sarifRes.stdout).version).toBe('2.1.0');

    const quietRes = await runCli(['check', '--quiet'], dir);
    expect(quietRes.exitCode).toBe(0);
    expect(quietRes.stdout.trim()).toMatch(/^\[PASSED\]/);
  });
});
