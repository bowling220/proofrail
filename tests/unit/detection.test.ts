import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { detectProjectAndChecks } from '../../src/detection/project-detector.js';
import { analyzeTestIntelligence } from '../../src/detection/test-intelligence.js';

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'proofrail-detect-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('Project, package manager, and command discovery', () => {
  it('detects pnpm monorepo workspaces and scripts without duplicates', () => {
    const dir = createTempDir();
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({
        name: 'my-mono',
        scripts: {
          test: 'vitest run',
          typecheck: 'tsc --noEmit',
          lint: 'eslint .',
          build: 'tsup',
          'format:check': 'prettier --check .',
        },
        devDependencies: {
          typescript: '^5.0.0',
          vitest: '^3.0.0',
          eslint: '^9.0.0',
        },
      }),
    );
    writeFileSync(join(dir, 'pnpm-lock.yaml'), 'lockfileVersion: 9.0\n');
    writeFileSync(join(dir, 'pnpm-workspace.yaml'), 'packages:\n  - "packages/*"\n');
    mkdirSync(join(dir, 'packages', 'core'), { recursive: true });
    writeFileSync(
      join(dir, 'packages', 'core', 'package.json'),
      JSON.stringify({ name: '@mono/core', scripts: { test: 'vitest run' } }),
    );

    const { project, discoveredChecks } = detectProjectAndChecks(dir);
    expect(project.packageManager).toBe('pnpm');
    expect(project.projectType).toBe('TypeScript Monorepo');
    expect(project.workspaces).toHaveLength(1);
    expect(project.workspaces[0]?.name).toBe('@mono/core');
    expect(project.tooling.testFrameworks).toContain('vitest');
    expect(project.tooling.typeCheckers).toContain('typescript');
    expect(project.tooling.linters).toContain('eslint');

    const commands = discoveredChecks.map((c) => c.displayCommand);
    expect(commands).toContain('pnpm run test');
    expect(commands).toContain('pnpm run typecheck');
    expect(commands).toContain('pnpm run lint');
    expect(commands).toContain('pnpm run build');
    expect(commands).toContain('pnpm run format:check');
    expect(new Set(commands).size).toBe(commands.length);
  });

  it('detects yarn and bun lockfiles properly', () => {
    const yarnDir = createTempDir();
    writeFileSync(join(yarnDir, 'package.json'), JSON.stringify({ name: 'yarn-app', scripts: { test: 'jest' } }));
    writeFileSync(join(yarnDir, 'yarn.lock'), '# yarn lockfile\n');
    const yarnRes = detectProjectAndChecks(yarnDir);
    expect(yarnRes.project.packageManager).toBe('yarn');
    expect(yarnRes.discoveredChecks[0]?.displayCommand).toBe('yarn test');

    const bunDir = createTempDir();
    writeFileSync(join(bunDir, 'package.json'), JSON.stringify({ name: 'bun-app', scripts: { test: 'bun test' } }));
    writeFileSync(join(bunDir, 'bun.lock'), '');
    const bunRes = detectProjectAndChecks(bunDir);
    expect(bunRes.project.packageManager).toBe('bun');
  });

  it('detects Python, Go, and Rust with experimental adapters and falls back to GenericAdapter for unknown repos', () => {
    const pyDir = createTempDir();
    writeFileSync(join(pyDir, 'pyproject.toml'), '[project]\nname = "demo-py"\n[tool.ruff]\n[tool.mypy]\n');
    mkdirSync(join(pyDir, 'tests'), { recursive: true });
    const pyRes = detectProjectAndChecks(pyDir);
    expect(pyRes.project.adapterId).toBe('python');
    expect(pyRes.project.supportTier).toBe('experimental');
    expect(pyRes.discoveredChecks.map((c) => c.displayCommand)).toContain('pytest');
    expect(pyRes.discoveredChecks.map((c) => c.displayCommand)).toContain('ruff check .');
    expect(pyRes.discoveredChecks.map((c) => c.displayCommand)).toContain('mypy .');

    const goDir = createTempDir();
    writeFileSync(join(goDir, 'go.mod'), 'module github.com/example/demo-go\n\ngo 1.23\n');
    const goRes = detectProjectAndChecks(goDir);
    expect(goRes.project.adapterId).toBe('go');
    expect(goRes.project.name).toBe('demo-go');
    expect(goRes.discoveredChecks.map((c) => c.displayCommand)).toContain('go test ./...');

    const rustDir = createTempDir();
    writeFileSync(join(rustDir, 'Cargo.toml'), '[package]\nname = "demo-rs"\nversion = "0.1.0"\n');
    const rustRes = detectProjectAndChecks(rustDir);
    expect(rustRes.project.adapterId).toBe('rust');
    expect(rustRes.project.name).toBe('demo-rs');
    expect(rustRes.discoveredChecks.map((c) => c.displayCommand)).toContain('cargo test');

    const unknownDir = createTempDir();
    writeFileSync(join(unknownDir, 'README.md'), '# empty\n');
    const unknownRes = detectProjectAndChecks(unknownDir);
    expect(unknownRes.project.adapterId).toBe('generic');
    expect(unknownRes.project.supportTier).toBe('fallback');
    expect(unknownRes.discoveredChecks).toEqual([]);
  });

  it('matches related tests via naming and imports and flags unmatched source files heuristically', () => {
    const dir = createTempDir();
    mkdirSync(join(dir, 'src'), { recursive: true });
    mkdirSync(join(dir, 'tests'), { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'app', scripts: { test: 'vitest run' } }));
    writeFileSync(join(dir, 'src', 'billing.ts'), 'export const charge = () => 1;');
    writeFileSync(join(dir, 'src', 'orphan.ts'), 'export const orphan = () => 2;');
    writeFileSync(join(dir, 'tests', 'billing.test.ts'), "import { charge } from '../src/billing.js';");

    const { project } = detectProjectAndChecks(dir);
    const plan = analyzeTestIntelligence(dir, project, [
      { path: 'src/billing.ts', status: 'modified', staged: true, unstaged: false, additions: 2, deletions: 0 },
      { path: 'src/orphan.ts', status: 'added', staged: true, unstaged: false, additions: 1, deletions: 0 },
    ]);

    expect(plan.relatedTestFiles).toContain('tests/billing.test.ts');
    expect(plan.potentiallyUntestedFiles).toContain('src/orphan.ts');
    expect(plan.strategy).toBe('full-suite');
  });
});
