import { basename, join } from 'node:path';
import type { CheckCommand, ProjectInfo } from '../core/types.js';
import { fileExists } from '../utils/fs.js';
import type { LanguageAdapter } from './adapter.js';

export class GenericAdapter implements LanguageAdapter {
  readonly id = 'generic';
  readonly displayName = 'Generic Project';

  canHandle(_rootDir: string): boolean {
    return true;
  }

  detectProject(rootDir: string): ProjectInfo {
    let projectType = 'Unknown';
    let language = 'Unknown';
    const warnings: string[] = [];

    if (fileExists(join(rootDir, 'pyproject.toml')) || fileExists(join(rootDir, 'requirements.txt'))) {
      projectType = 'Python (adapter planned)';
      language = 'Python';
      warnings.push(
        'Detected Python project. Phase 1 built-in command discovery targets JavaScript/TypeScript; configure customChecks in .proofrail.yml to verify this project.',
      );
    } else if (fileExists(join(rootDir, 'Cargo.toml'))) {
      projectType = 'Rust (adapter planned)';
      language = 'Rust';
      warnings.push(
        'Detected Rust project. Phase 1 built-in command discovery targets JavaScript/TypeScript; configure customChecks in .proofrail.yml to verify this project.',
      );
    } else if (fileExists(join(rootDir, 'go.mod'))) {
      projectType = 'Go (adapter planned)';
      language = 'Go';
      warnings.push(
        'Detected Go project. Phase 1 built-in command discovery targets JavaScript/TypeScript; configure customChecks in .proofrail.yml to verify this project.',
      );
    } else {
      warnings.push(
        'No supported project manifest detected. Add customChecks to .proofrail.yml to run verification commands.',
      );
    }

    return {
      rootDir,
      name: basename(rootDir),
      adapterId: this.id,
      supportTier: 'fallback',
      projectType,
      language,
      packageManager: 'unknown',
      hasPackageJson: false,
      hasNodeModules: false,
      scripts: {},
      workspaces: [],
      tooling: {
        testFrameworks: [],
        typeCheckers: [],
        linters: [],
        formatters: [],
        buildTools: [],
        securityTools: [],
      },
      warnings,
    };
  }

  discoverChecks(_project: ProjectInfo): CheckCommand[] {
    return [];
  }
}
