import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import YAML from 'yaml';
import type {
  CheckCategory,
  CheckCommand,
  DetectedTooling,
  PackageManagerName,
  ProjectInfo,
  WorkspacePackage,
} from '../core/types.js';
import { fileExists, isDirectory, readJsonFileSafe, readTextFileSafe } from '../utils/fs.js';
import { toPosixPath } from '../utils/paths.js';
import type { LanguageAdapter } from './adapter.js';

interface PackageJsonShape {
  name?: string;
  packageManager?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  workspaces?: string[] | { packages?: string[] };
}

export function detectPackageManager(rootDir: string, pkg: PackageJsonShape | null): PackageManagerName {
  if (typeof pkg?.packageManager === 'string') {
    const pm = pkg.packageManager.toLowerCase();
    if (pm.startsWith('pnpm')) return 'pnpm';
    if (pm.startsWith('yarn')) return 'yarn';
    if (pm.startsWith('bun')) return 'bun';
    if (pm.startsWith('npm')) return 'npm';
  }

  if (fileExists(join(rootDir, 'pnpm-lock.yaml')) || fileExists(join(rootDir, 'pnpm-workspace.yaml'))) {
    return 'pnpm';
  }
  if (fileExists(join(rootDir, 'yarn.lock'))) {
    return 'yarn';
  }
  if (fileExists(join(rootDir, 'bun.lock')) || fileExists(join(rootDir, 'bun.lockb'))) {
    return 'bun';
  }
  if (fileExists(join(rootDir, 'package-lock.json')) || fileExists(join(rootDir, 'npm-shrinkwrap.json'))) {
    return 'npm';
  }

  return pkg ? 'npm' : 'unknown';
}

function getAllDependencies(pkg: PackageJsonShape | null): Set<string> {
  const deps = new Set<string>();
  if (!pkg) return deps;
  for (const key of Object.keys(pkg.dependencies ?? {})) {
    deps.add(key);
  }
  for (const key of Object.keys(pkg.devDependencies ?? {})) {
    deps.add(key);
  }
  return deps;
}

function detectWorkspaces(rootDir: string, pkg: PackageJsonShape | null): WorkspacePackage[] {
  const patterns: string[] = [];

  if (Array.isArray(pkg?.workspaces)) {
    patterns.push(...pkg.workspaces);
  } else if (pkg?.workspaces && Array.isArray(pkg.workspaces.packages)) {
    patterns.push(...pkg.workspaces.packages);
  }

  const pnpmWorkspacePath = join(rootDir, 'pnpm-workspace.yaml');
  if (fileExists(pnpmWorkspacePath)) {
    const raw = readTextFileSafe(pnpmWorkspacePath);
    if (raw) {
      try {
        const parsed = YAML.parse(raw) as { packages?: string[] } | null;
        if (Array.isArray(parsed?.packages)) {
          patterns.push(...parsed.packages);
        }
      } catch {
        // Ignore malformed workspace file
      }
    }
  }

  const workspaces: WorkspacePackage[] = [];
  const seenPaths = new Set<string>();

  for (const rawPattern of patterns) {
    const pattern = rawPattern.replace(/\\/g, '/').replace(/\/+$/, '');
    if (pattern.startsWith('!')) continue;

    if (pattern.endsWith('/*')) {
      const parentRel = pattern.slice(0, -2);
      const parentDir = join(rootDir, parentRel);
      if (!isDirectory(parentDir)) continue;
      try {
        for (const entry of readdirSync(parentDir, { withFileTypes: true })) {
          if (!entry.isDirectory()) continue;
          const relPath = toPosixPath(join(parentRel, entry.name));
          if (seenPaths.has(relPath)) continue;
          const wsPkg = readJsonFileSafe<PackageJsonShape>(join(rootDir, relPath, 'package.json'));
          if (wsPkg) {
            seenPaths.add(relPath);
            workspaces.push({
              name: wsPkg.name ?? entry.name,
              path: relPath,
              scripts: wsPkg.scripts ?? {},
            });
          }
        }
      } catch {
        // Skip unreadable workspace directory
      }
    } else {
      const relPath = toPosixPath(pattern);
      if (seenPaths.has(relPath)) continue;
      const wsPkg = readJsonFileSafe<PackageJsonShape>(join(rootDir, relPath, 'package.json'));
      if (wsPkg) {
        seenPaths.add(relPath);
        workspaces.push({
          name: wsPkg.name ?? basename(relPath),
          path: relPath,
          scripts: wsPkg.scripts ?? {},
        });
      }
    }
  }

  return workspaces;
}

function detectTooling(rootDir: string, pkg: PackageJsonShape | null): DetectedTooling {
  const deps = getAllDependencies(pkg);
  const tooling: DetectedTooling = {
    testFrameworks: [],
    typeCheckers: [],
    linters: [],
    formatters: [],
    buildTools: [],
    securityTools: [],
  };

  if (deps.has('vitest') || fileExists(join(rootDir, 'vitest.config.ts')) || fileExists(join(rootDir, 'vitest.config.js'))) {
    tooling.testFrameworks.push('vitest');
  }
  if (deps.has('jest') || fileExists(join(rootDir, 'jest.config.js')) || fileExists(join(rootDir, 'jest.config.ts'))) {
    tooling.testFrameworks.push('jest');
  }
  if (deps.has('mocha')) tooling.testFrameworks.push('mocha');
  if (deps.has('@playwright/test') || deps.has('playwright')) tooling.testFrameworks.push('playwright');
  if (deps.has('cypress')) tooling.testFrameworks.push('cypress');
  if (pkg?.scripts?.test?.includes('node --test')) tooling.testFrameworks.push('node:test');

  if (deps.has('typescript') || fileExists(join(rootDir, 'tsconfig.json'))) {
    tooling.typeCheckers.push('typescript');
  }

  if (
    deps.has('eslint') ||
    fileExists(join(rootDir, 'eslint.config.mjs')) ||
    fileExists(join(rootDir, 'eslint.config.js')) ||
    fileExists(join(rootDir, '.eslintrc.json')) ||
    fileExists(join(rootDir, '.eslintrc.js'))
  ) {
    tooling.linters.push('eslint');
  }
  if (deps.has('@biomejs/biome') || fileExists(join(rootDir, 'biome.json'))) {
    tooling.linters.push('biome');
    tooling.formatters.push('biome');
  }
  if (deps.has('oxlint')) tooling.linters.push('oxlint');

  if (
    deps.has('prettier') ||
    fileExists(join(rootDir, '.prettierrc')) ||
    fileExists(join(rootDir, '.prettierrc.json')) ||
    fileExists(join(rootDir, 'prettier.config.js'))
  ) {
    tooling.formatters.push('prettier');
  }

  if (deps.has('vite')) tooling.buildTools.push('vite');
  if (deps.has('next')) tooling.buildTools.push('next');
  if (deps.has('tsup')) tooling.buildTools.push('tsup');
  if (deps.has('webpack')) tooling.buildTools.push('webpack');
  if (deps.has('rollup')) tooling.buildTools.push('rollup');
  if (deps.has('esbuild')) tooling.buildTools.push('esbuild');
  if (deps.has('typescript') && pkg?.scripts?.build?.includes('tsc')) {
    tooling.buildTools.push('tsc');
  }

  if (pkg) {
    tooling.securityTools.push('npm-audit (optional)');
  }

  return tooling;
}

function buildRunScriptCommand(
  pm: PackageManagerName,
  scriptName: string,
): { executable: string; args: string[]; displayCommand: string } {
  const executable = pm === 'unknown' ? 'npm' : pm;
  if (executable === 'yarn') {
    return {
      executable: 'yarn',
      args: [scriptName],
      displayCommand: `yarn ${scriptName}`,
    };
  }
  return {
    executable,
    args: ['run', scriptName],
    displayCommand: `${executable} run ${scriptName}`,
  };
}

export class JsTsAdapter implements LanguageAdapter {
  readonly id = 'js-ts';
  readonly displayName = 'JavaScript / TypeScript';

  canHandle(rootDir: string): boolean {
    return (
      fileExists(join(rootDir, 'package.json')) ||
      fileExists(join(rootDir, 'tsconfig.json')) ||
      fileExists(join(rootDir, 'pnpm-workspace.yaml'))
    );
  }

  detectProject(rootDir: string): ProjectInfo {
    const pkgPath = join(rootDir, 'package.json');
    const pkg = readJsonFileSafe<PackageJsonShape>(pkgPath);
    const hasPackageJson = pkg !== null;
    const hasNodeModules = isDirectory(join(rootDir, 'node_modules'));
    const packageManager = detectPackageManager(rootDir, pkg);
    const tooling = detectTooling(rootDir, pkg);
    const workspaces = detectWorkspaces(rootDir, pkg);
    const warnings: string[] = [];

    const isTypeScript =
      tooling.typeCheckers.includes('typescript') || fileExists(join(rootDir, 'tsconfig.json'));
    const projectType = workspaces.length > 0
      ? isTypeScript
        ? 'TypeScript Monorepo'
        : 'JavaScript Monorepo'
      : isTypeScript
        ? 'TypeScript'
        : 'JavaScript';

    if (hasPackageJson && !hasNodeModules) {
      const depCount =
        Object.keys(pkg.dependencies ?? {}).length + Object.keys(pkg.devDependencies ?? {}).length;
      if (depCount > 0) {
        warnings.push(
          'node_modules directory was not found. Verification commands that rely on installed dependencies may fail. Proofrail will not install dependencies automatically.',
        );
      }
    }

    return {
      rootDir,
      name: pkg?.name ?? basename(rootDir),
      adapterId: this.id,
      supportTier: 'supported',
      projectType,
      language: isTypeScript ? 'TypeScript' : 'JavaScript',
      packageManager,
      hasPackageJson,
      hasNodeModules,
      scripts: pkg?.scripts ?? {},
      workspaces,
      tooling,
      warnings,
    };
  }

  discoverChecks(project: ProjectInfo): CheckCommand[] {
    const checks: CheckCommand[] = [];
    const seenCommands = new Set<string>();

    const addScriptCheck = (
      scriptName: string,
      category: CheckCategory,
      label: string,
    ): void => {
      const scriptBody = project.scripts[scriptName];
      if (!scriptBody) return;
      // Skip default npm init placeholder test script
      if (
        scriptName === 'test' &&
        scriptBody.includes('no test specified') &&
        scriptBody.includes('exit 1')
      ) {
        return;
      }

      const cmd = buildRunScriptCommand(project.packageManager, scriptName);
      const dedupeKey = `${project.rootDir}::${cmd.displayCommand}`;
      if (seenCommands.has(dedupeKey)) return;
      seenCommands.add(dedupeKey);

      checks.push({
        id: `${category}:${scriptName}`,
        name: label,
        category,
        executable: cmd.executable,
        args: cmd.args,
        displayCommand: cmd.displayCommand,
        cwd: project.rootDir,
        source: 'discovered',
      });
    };

    // Tests
    if (project.scripts['test:unit']) {
      addScriptCheck('test:unit', 'unit-tests', 'Unit tests (test:unit)');
    }
    if (project.scripts['test:integration']) {
      addScriptCheck('test:integration', 'integration-tests', 'Integration tests (test:integration)');
    }
    if (!project.scripts['test:unit'] && project.scripts.test) {
      addScriptCheck('test', 'tests', 'Test suite (test)');
    } else if (project.scripts.test && !project.scripts['test:integration']) {
      // Avoid duplicating if `test` is already covered or keep `test` only if distinct
      const testScript = project.scripts.test;
      if (testScript !== project.scripts['test:unit']) {
        addScriptCheck('test', 'tests', 'Test suite (test)');
      }
    }

    // Typecheck
    const typecheckScripts = ['typecheck', 'type-check', 'check-types', 'tsc'];
    let foundTypecheck = false;
    for (const name of typecheckScripts) {
      if (project.scripts[name]) {
        addScriptCheck(name, 'typecheck', `Type check (${name})`);
        foundTypecheck = true;
        break;
      }
    }
    if (!foundTypecheck && project.tooling.typeCheckers.includes('typescript')) {
      const tscJs = join(project.rootDir, 'node_modules', 'typescript', 'bin', 'tsc');
      if (fileExists(tscJs)) {
        const displayCommand = 'node node_modules/typescript/bin/tsc --noEmit';
        const dedupeKey = `${project.rootDir}::${displayCommand}`;
        if (!seenCommands.has(dedupeKey)) {
          seenCommands.add(dedupeKey);
          checks.push({
            id: 'typecheck:tsc',
            name: 'Type check (tsc --noEmit)',
            category: 'typecheck',
            executable: 'node',
            args: [tscJs, '--noEmit'],
            displayCommand,
            cwd: project.rootDir,
            source: 'adapter',
          });
        }
      }
    }

    // Lint
    const lintScripts = ['lint', 'lint:check'];
    for (const name of lintScripts) {
      if (project.scripts[name]) {
        addScriptCheck(name, 'lint', `Lint (${name})`);
        break;
      }
    }

    // Format check (prefer non-mutating check scripts only!)
    const formatCheckScripts = ['format:check', 'fmt:check', 'check:format'];
    for (const name of formatCheckScripts) {
      if (project.scripts[name]) {
        addScriptCheck(name, 'format', `Format check (${name})`);
        break;
      }
    }

    // Build
    if (project.scripts.build) {
      addScriptCheck('build', 'build', 'Production build (build)');
    }

    return checks;
  }
}
