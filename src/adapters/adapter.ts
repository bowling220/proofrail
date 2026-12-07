import type { CheckCommand, ProjectInfo } from '../core/types.js';

/**
 * Modular language/ecosystem adapter interface.
 * Phase 1 ships a full JavaScript/TypeScript adapter plus a generic fallback
 * that recognizes Python, Rust, and Go repositories for future extension.
 */
export interface LanguageAdapter {
  readonly id: string;
  readonly displayName: string;
  canHandle(rootDir: string): boolean;
  detectProject(rootDir: string): ProjectInfo;
  discoverChecks(project: ProjectInfo): CheckCommand[];
}

export class AdapterRegistry {
  private readonly adapters: LanguageAdapter[] = [];

  register(adapter: LanguageAdapter): void {
    this.adapters.push(adapter);
  }

  resolve(rootDir: string): LanguageAdapter {
    for (const adapter of this.adapters) {
      if (adapter.canHandle(rootDir)) {
        return adapter;
      }
    }
    throw new Error('No registered adapter could handle the target directory.');
  }

  list(): LanguageAdapter[] {
    return [...this.adapters];
  }
}
