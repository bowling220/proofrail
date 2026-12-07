import { basename, join } from 'node:path';
import type { CheckCommand, DetectedTooling, ProjectInfo } from '../core/types.js';
import { fileExists, readTextFileSafe } from '../utils/fs.js';
import type { LanguageAdapter } from './adapter.js';

export class RustAdapter implements LanguageAdapter {
  readonly id = 'rust';
  readonly displayName = 'Rust (experimental)';

  canHandle(rootDir: string): boolean {
    return fileExists(join(rootDir, 'Cargo.toml'));
  }

  detectProject(rootDir: string): ProjectInfo {
    const cargoToml = readTextFileSafe(join(rootDir, 'Cargo.toml')) ?? '';
    const nameMatch = cargoToml.match(/^\s*name\s*=\s*"([^"]+)"/m);
    const isWorkspace = /^\s*\[workspace\]/m.test(cargoToml);
    const projectName = nameMatch?.[1] ?? basename(rootDir);

    const tooling: DetectedTooling = {
      testFrameworks: ['cargo test'],
      typeCheckers: ['cargo check'],
      linters: ['cargo clippy'],
      formatters: ['cargo fmt'],
      buildTools: ['cargo build'],
      securityTools: [],
    };

    const warnings: string[] = [
      'Rust adapter is experimental in 0.1.0-beta.1. Proofrail checks local Cargo toolchain availability and will not install Rust toolchains automatically.',
    ];

    return {
      rootDir,
      name: projectName,
      adapterId: this.id,
      supportTier: 'experimental',
      projectType: isWorkspace ? 'Rust Workspace (experimental)' : 'Rust (experimental)',
      language: 'Rust',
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
    return [
      {
        id: 'tests:cargo-test',
        name: 'Rust tests (cargo test)',
        category: 'tests',
        executable: 'cargo',
        args: ['test'],
        displayCommand: 'cargo test',
        cwd: project.rootDir,
        source: 'adapter',
      },
      {
        id: 'typecheck:cargo-check',
        name: 'Rust check (cargo check)',
        category: 'typecheck',
        executable: 'cargo',
        args: ['check'],
        displayCommand: 'cargo check',
        cwd: project.rootDir,
        source: 'adapter',
      },
      {
        id: 'lint:cargo-clippy',
        name: 'Rust lint (cargo clippy)',
        category: 'lint',
        executable: 'cargo',
        args: ['clippy', '--all-targets'],
        displayCommand: 'cargo clippy --all-targets',
        cwd: project.rootDir,
        source: 'adapter',
      },
      {
        id: 'format:cargo-fmt',
        name: 'Rust format check (cargo fmt --check)',
        category: 'format',
        executable: 'cargo',
        args: ['fmt', '--check'],
        displayCommand: 'cargo fmt --check',
        cwd: project.rootDir,
        source: 'adapter',
      },
      {
        id: 'build:cargo-build',
        name: 'Rust build (cargo build)',
        category: 'build',
        executable: 'cargo',
        args: ['build'],
        displayCommand: 'cargo build',
        cwd: project.rootDir,
        source: 'adapter',
      },
    ];
  }
}
