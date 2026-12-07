import { join } from 'node:path';
import picomatch from 'picomatch';
import YAML from 'yaml';
import { z } from 'zod';
import type { ChangedFile, ProofrailConfig } from '../core/types.js';
import { fileExists, readTextFileSafe } from '../utils/fs.js';
import { toPosixPath } from '../utils/paths.js';

export const CONFIG_FILENAME = '.proofrail.yml';

const RiskSeveritySchema = z.enum(['info', 'low', 'medium', 'high']);
const SecuritySeveritySchema = z.enum(['low', 'medium', 'high', 'critical']);
const CheckCategorySchema = z.enum([
  'tests',
  'unit-tests',
  'integration-tests',
  'typecheck',
  'lint',
  'build',
  'format',
  'security',
  'custom',
]);

const PolicyRuleSchema = z.object({
  name: z.string().min(1, 'Policy name must not be empty'),
  paths: z.array(z.string().min(1)).min(1, 'Policy must include at least one path pattern'),
  require: z.array(z.string().min(1)).min(1, 'Policy must require at least one check'),
  severity: RiskSeveritySchema.default('medium'),
  description: z.string().optional(),
});

const CustomCheckSchema = z.object({
  name: z.string().min(1, 'Custom check name must not be empty'),
  command: z.string().min(1, 'Custom check command must not be empty'),
  category: CheckCategorySchema.default('custom'),
  timeout: z.number().int().positive().max(3600).optional(),
  cwd: z.string().min(1).optional(),
});

export const ProofrailConfigSchema = z.object({
  version: z.literal(1).default(1),
  trusted: z.boolean().default(false),
  verification: z
    .object({
      tests: z.boolean().default(true),
      typecheck: z.boolean().default(true),
      lint: z.boolean().default(true),
      build: z.boolean().default(true),
      format: z.boolean().default(false),
    })
    .prefault({}),
  execution: z
    .object({
      timeout: z.number().int().min(1).max(3600).default(300),
      parallel: z.boolean().default(false),
      maxConcurrency: z.number().int().min(1).max(16).default(4),
    })
    .prefault({}),
  ignore: z.array(z.string()).default(['.proofrail/**', 'dist/**', 'node_modules/**']),
  policies: z.array(PolicyRuleSchema).default([]),
  customChecks: z.array(CustomCheckSchema).default([]),
  security: z
    .object({
      detectSecrets: z.boolean().default(true),
      redactSecrets: z.boolean().default(true),
      failOnSeverity: z.union([SecuritySeveritySchema, z.literal('none')]).default('high'),
      allowlistPaths: z.array(z.string()).default([]),
      allowlistPatterns: z.array(z.string()).default([]),
    })
    .prefault({}),
  thresholds: z
    .object({
      failOnPolicySeverity: z.union([RiskSeveritySchema, z.literal('none')]).default('medium'),
    })
    .prefault({}),
  reports: z
    .object({
      format: z.enum(['json', 'text', 'markdown', 'html']).default('json'),
      saveHistory: z.boolean().default(true),
      retentionLimit: z.number().int().min(1).max(1000).default(50),
    })
    .prefault({}),
  ai: z
    .object({
      provider: z.enum(['none', 'ollama']).default('none'),
      model: z.string().optional(),
      endpoint: z.string().url().optional(),
    })
    .prefault({}),
});

export class ConfigValidationError extends Error {
  readonly issues: string[];

  constructor(message: string, issues: string[]) {
    super(message);
    this.name = 'ConfigValidationError';
    this.issues = issues;
  }
}

export function getDefaultConfig(): ProofrailConfig {
  return ProofrailConfigSchema.parse({});
}

export function parseConfigYaml(rawYaml: string, sourceLabel = CONFIG_FILENAME): ProofrailConfig {
  let parsed: unknown;
  try {
    parsed = YAML.parse(rawYaml);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new ConfigValidationError(`Failed to parse YAML in ${sourceLabel}: ${msg}`, [msg]);
  }

  if (parsed === null || parsed === undefined) {
    return getDefaultConfig();
  }

  const result = ProofrailConfigSchema.safeParse(parsed);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join('.') : '(root)';
      return `${path}: ${issue.message}`;
    });
    throw new ConfigValidationError(
      `Invalid Proofrail configuration in ${sourceLabel}:\n  - ${issues.join('\n  - ')}`,
      issues,
    );
  }

  return result.data;
}

export interface LoadedConfigResult {
  config: ProofrailConfig;
  configPath: string;
  exists: boolean;
}

export function loadProjectConfig(rootDir: string): LoadedConfigResult {
  const configPath = join(rootDir, CONFIG_FILENAME);
  if (!fileExists(configPath)) {
    return {
      config: getDefaultConfig(),
      configPath,
      exists: false,
    };
  }

  const raw = readTextFileSafe(configPath);
  if (raw === null) {
    throw new ConfigValidationError(`Unable to read configuration file at ${configPath}`, [
      'File could not be read as UTF-8 text.',
    ]);
  }

  return {
    config: parseConfigYaml(raw, configPath),
    configPath,
    exists: true,
  };
}

export function filterIgnoredFiles(files: ChangedFile[], ignorePatterns: string[]): ChangedFile[] {
  if (ignorePatterns.length === 0) {
    return files;
  }
  const matchers = ignorePatterns.map((pattern) => picomatch(pattern, { dot: true }));
  return files.filter((file) => {
    const normalized = toPosixPath(file.path);
    return !matchers.some((isMatch) => isMatch(normalized));
  });
}

export function generateDefaultConfigYaml(options: { trusted?: boolean } = {}): string {
  const doc = {
    version: 1,
    trusted: options.trusted ?? false,
    verification: {
      tests: true,
      typecheck: true,
      lint: true,
      build: true,
      format: false,
    },
    execution: {
      timeout: 300,
      parallel: false,
      maxConcurrency: 4,
    },
    ignore: ['.proofrail/**', 'dist/**', 'node_modules/**'],
    policies: [
      {
        name: 'Authentication changes',
        paths: ['src/auth/**', '**/auth/**'],
        require: ['tests', 'typecheck'],
        severity: 'high',
      },
      {
        name: 'Dependency changes',
        paths: ['package.json', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock'],
        require: ['build'],
        severity: 'medium',
      },
    ],
    security: {
      detectSecrets: true,
      redactSecrets: true,
      failOnSeverity: 'high',
      allowlistPaths: [],
      allowlistPatterns: [],
    },
    thresholds: {
      failOnPolicySeverity: 'medium',
    },
    reports: {
      format: 'json',
      saveHistory: true,
      retentionLimit: 50,
    },
    ai: {
      provider: 'none',
    },
  };

  return `# Proofrail configuration (https://github.com/bowling220/proofrail)\n# Set trusted: true once you have reviewed this repository's scripts.\n${YAML.stringify(doc)}`;
}
