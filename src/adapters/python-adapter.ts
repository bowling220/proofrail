import { basename, join } from 'node:path';
import type { CheckCommand, DetectedTooling, ProjectInfo } from '../core/types.js';
import { fileExists, isDirectory, readTextFileSafe } from '../utils/fs.js';
import type { LanguageAdapter } from './adapter.js';

export class PythonAdapter implements LanguageAdapter {
  readonly id = 'python';
  readonly displayName = 'Python (experimental)';

  canHandle(rootDir: string): boolean {
    return (
      fileExists(join(rootDir, 'pyproject.toml')) ||
      fileExists(join(rootDir, 'requirements.txt')) ||
      fileExists(join(rootDir, 'setup.py')) ||
      fileExists(join(rootDir, 'Pipfile'))
    );
  }

  detectProject(rootDir: string): ProjectInfo {
    const pyproject = readTextFileSafe(join(rootDir, 'pyproject.toml')) ?? '';
    const requirements = readTextFileSafe(join(rootDir, 'requirements.txt')) ?? '';
    const combined = `${pyproject}\n${requirements}`.toLowerCase();

    const tooling: DetectedTooling = {
      testFrameworks: [],
      typeCheckers: [],
      linters: [],
      formatters: [],
      buildTools: [],
      securityTools: [],
    };

    const hasTestsDir = isDirectory(join(rootDir, 'tests')) || isDirectory(join(rootDir, 'test'));
    if (
      combined.includes('pytest') ||
      fileExists(join(rootDir, 'pytest.ini')) ||
      fileExists(join(rootDir, 'conftest.py')) ||
      hasTestsDir
    ) {
      tooling.testFrameworks.push('pytest');
    }

    if (
      combined.includes('mypy') ||
      fileExists(join(rootDir, 'mypy.ini')) ||
      fileExists(join(rootDir, '.mypy.ini'))
    ) {
      tooling.typeCheckers.push('mypy');
    }

    if (
      combined.includes('ruff') ||
      fileExists(join(rootDir, 'ruff.toml')) ||
      fileExists(join(rootDir, '.ruff.toml'))
    ) {
      tooling.linters.push('ruff');
      tooling.formatters.push('ruff');
    } else if (combined.includes('flake8') || fileExists(join(rootDir, '.flake8'))) {
      tooling.linters.push('flake8');
    }

    if (combined.includes('bandit')) {
      tooling.securityTools.push('bandit (optional)');
    }

    const nameMatch = pyproject.match(/^\s*name\s*=\s*["']([^"']+)["']/m);
    const projectName = nameMatch?.[1] ?? basename(rootDir);

    const warnings: string[] = [
      'Python adapter is experimental in 0.1.0-beta.1. Proofrail checks local tool availability and will not install Python runtimes or dependencies automatically.',
    ];

    return {
      rootDir,
      name: projectName,
      adapterId: this.id,
      supportTier: 'experimental',
      projectType: 'Python (experimental)',
      language: 'Python',
      packageManager: 'unknown',
      hasPackageJson: false,
      hasNodeModules: false,
      scripts: {},
      workspaces: [],
      tooling,
      warnings,
    };
  }

  discoverChecks(project: ProjectInfo): CheckCommand[] {
    const checks: CheckCommand[] = [];

    if (project.tooling.testFrameworks.includes('pytest')) {
      checks.push({
        id: 'tests:pytest',
        name: 'Python tests (pytest)',
        category: 'tests',
        executable: 'pytest',
        args: [],
        displayCommand: 'pytest',
        cwd: project.rootDir,
        source: 'adapter',
      });
    }

    if (project.tooling.typeCheckers.includes('mypy')) {
      checks.push({
        id: 'typecheck:mypy',
        name: 'Python type check (mypy)',
        category: 'typecheck',
        executable: 'mypy',
        args: ['.'],
        displayCommand: 'mypy .',
        cwd: project.rootDir,
        source: 'adapter',
      });
    }

    if (project.tooling.linters.includes('ruff')) {
      checks.push({
        id: 'lint:ruff',
        name: 'Python lint (ruff)',
        category: 'lint',
        executable: 'ruff',
        args: ['check', '.'],
        displayCommand: 'ruff check .',
        cwd: project.rootDir,
        source: 'adapter',
      });
      checks.push({
        id: 'format:ruff',
        name: 'Python format check (ruff)',
        category: 'format',
        executable: 'ruff',
        args: ['format', '--check', '.'],
        displayCommand: 'ruff format --check .',
        cwd: project.rootDir,
        source: 'adapter',
      });
    } else if (project.tooling.linters.includes('flake8')) {
      checks.push({
        id: 'lint:flake8',
        name: 'Python lint (flake8)',
        category: 'lint',
        executable: 'flake8',
        args: [],
        displayCommand: 'flake8',
        cwd: project.rootDir,
        source: 'adapter',
      });
    }

    return checks;
  }
}
