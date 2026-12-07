import { basename, join } from 'node:path';
import type { CheckCommand, DetectedTooling, ProjectInfo } from '../core/types.js';
import { fileExists, readTextFileSafe } from '../utils/fs.js';
import type { LanguageAdapter } from './adapter.js';

export class GoAdapter implements LanguageAdapter {
  readonly id = 'go';
  readonly displayName = 'Go (experimental)';

  canHandle(rootDir: string): boolean {
    return fileExists(join(rootDir, 'go.mod'));
  }

  detectProject(rootDir: string): ProjectInfo {
    const goMod = readTextFileSafe(join(rootDir, 'go.mod')) ?? '';
    const modMatch = goMod.match(/^\s*module\s+(\S+)/m);
    const projectName = modMatch?.[1]?.split('/').pop() ?? basename(rootDir);

    const tooling: DetectedTooling = {
      testFrameworks: ['go test'],
      typeCheckers: ['go vet'],
      linters: [],
      formatters: ['gofmt'],
      buildTools: ['go build'],
      securityTools: [],
    };

    if (
      fileExists(join(rootDir, '.golangci.yml')) ||
      fileExists(join(rootDir, '.golangci.yaml'))
    ) {
      tooling.linters.push('golangci-lint');
    }

    const warnings: string[] = [
      'Go adapter is experimental in 0.1.0-beta.1. Proofrail checks local Go toolchain availability and will not install Go or modules automatically.',
    ];

    return {
      rootDir,
      name: projectName,
      adapterId: this.id,
      supportTier: 'experimental',
      projectType: 'Go (experimental)',
      language: 'Go',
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
    const checks: CheckCommand[] = [
      {
        id: 'tests:go-test',
        name: 'Go tests (go test ./...)',
        category: 'tests',
        executable: 'go',
        args: ['test', './...'],
        displayCommand: 'go test ./...',
        cwd: project.rootDir,
        source: 'adapter',
      },
      {
        id: 'typecheck:go-vet',
        name: 'Go static check (go vet ./...)',
        category: 'typecheck',
        executable: 'go',
        args: ['vet', './...'],
        displayCommand: 'go vet ./...',
        cwd: project.rootDir,
        source: 'adapter',
      },
      {
        id: 'build:go-build',
        name: 'Go build (go build ./...)',
        category: 'build',
        executable: 'go',
        args: ['build', './...'],
        displayCommand: 'go build ./...',
        cwd: project.rootDir,
        source: 'adapter',
      },
    ];

    if (project.tooling.linters.includes('golangci-lint')) {
      checks.push({
        id: 'lint:golangci-lint',
        name: 'Go lint (golangci-lint)',
        category: 'lint',
        executable: 'golangci-lint',
        args: ['run'],
        displayCommand: 'golangci-lint run',
        cwd: project.rootDir,
        source: 'adapter',
      });
    }

    return checks;
  }
}
