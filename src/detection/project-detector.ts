import type { CheckCommand, ProjectInfo } from '../core/types.js';
import { AdapterRegistry } from '../adapters/adapter.js';
import { GenericAdapter } from '../adapters/generic-adapter.js';
import { JsTsAdapter } from '../adapters/js-ts-adapter.js';

export function createDefaultAdapterRegistry(): AdapterRegistry {
  const registry = new AdapterRegistry();
  registry.register(new JsTsAdapter());
  registry.register(new GenericAdapter());
  return registry;
}

export interface ProjectDetectionResult {
  project: ProjectInfo;
  discoveredChecks: CheckCommand[];
}

export function detectProjectAndChecks(
  rootDir: string,
  registry: AdapterRegistry = createDefaultAdapterRegistry(),
): ProjectDetectionResult {
  const adapter = registry.resolve(rootDir);
  const project = adapter.detectProject(rootDir);
  const discoveredChecks = adapter.discoverChecks(project);
  return { project, discoveredChecks };
}
