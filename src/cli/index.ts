#!/usr/bin/env node
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Command } from 'commander';
import ora from 'ora';
import { generateGitHubActionsWorkflow } from '../ci/github-workflow.js';
import { EXIT_CODES } from '../core/exit-codes.js';
import { runVerification } from '../core/orchestrator.js';
import type { ChangeScope } from '../core/types.js';
import { getProofrailVersion } from '../core/version.js';
import { detectProjectAndChecks } from '../detection/project-detector.js';
import { renderHtmlReport, renderMarkdownReport } from '../evidence/formatters.js';
import { renderSarifReport } from '../evidence/sarif.js';
import { inspectGitRepository } from '../git/git-client.js';
import { installPreCommitHook, uninstallPreCommitHook } from '../git/hooks.js';
import {
  compareReports,
  findRecurringFailures,
  listHistory,
  loadReportById,
} from '../history/history-store.js';
import {
  CONFIG_FILENAME,
  ConfigValidationError,
  filterIgnoredFiles,
  generateDefaultConfigYaml,
  loadProjectConfig,
} from '../policies/config.js';
import { DeterministicExplainer } from '../providers/ai-provider.js';
import { OllamaProvider } from '../providers/ollama-provider.js';
import {
  renderComparison,
  renderEvidenceReport,
  renderExplanation,
  renderHistoryList,
  renderHomeScreen,
  renderQuietSummary,
} from '../ui/terminal.js';
import { fileExists, readTextFileSafe, writeFileAtomic } from '../utils/fs.js';
import { computeWorkingTreeFingerprint } from '../utils/hash.js';
import { isCommandAvailable } from '../utils/process.js';

function isInteractiveTerminal(): boolean {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

async function promptYesNo(question: string, defaultNo = true): Promise<boolean> {
  if (!isInteractiveTerminal()) {
    return false;
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const hint = defaultNo ? '[y/N]' : '[Y/n]';
    const answer = (await rl.question(`${question} ${hint} `)).trim().toLowerCase();
    if (!answer) return !defaultNo;
    return answer === 'y' || answer === 'yes';
  } finally {
    rl.close();
  }
}

async function getCurrentFingerprint(cwd: string): Promise<string | undefined> {
  try {
    const git = await inspectGitRepository(cwd);
    const { config } = loadProjectConfig(git.repoRoot);
    const filtered = filterIgnoredFiles(git.changedFiles, config.ignore);
    return computeWorkingTreeFingerprint(git.repoRoot, git.commitHash, filtered).value;
  } catch {
    return undefined;
  }
}

async function handleCheckCommand(opts: {
  staged?: boolean;
  all?: boolean;
  base?: string;
  affected?: boolean;
  json?: boolean;
  format?: string;
  out?: string;
  dryRun?: boolean;
  trust?: boolean;
  parallel?: boolean;
  timeout?: string;
  plain?: boolean;
  quiet?: boolean;
}): Promise<number> {
  const cwd = process.cwd();
  let scope: ChangeScope = 'working-tree';
  if (opts.base) {
    scope = 'base';
  } else if (opts.staged) {
    scope = 'staged';
  } else if (opts.all) {
    scope = 'all';
  }

  let timeoutSeconds: number | undefined;
  if (opts.timeout !== undefined) {
    const parsed = Number.parseInt(opts.timeout, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      console.error('Error: --timeout must be a positive integer (seconds).');
      return EXIT_CODES.CONFIG_ERROR;
    }
    timeoutSeconds = parsed;
  }

  const abortController = new AbortController();
  const onSigInt = (): void => {
    abortController.abort();
  };
  process.once('SIGINT', onSigInt);

  const useSpinner =
    isInteractiveTerminal() && !opts.json && !opts.plain && !opts.quiet && process.env.NO_COLOR === undefined;
  const spinner = useSpinner ? ora({ text: 'Inspecting repository...', stream: process.stderr }) : null;

  try {
    spinner?.start();

    const outcome = await runVerification({
      cwd,
      scope,
      baseRef: opts.base,
      affected: Boolean(opts.affected),
      dryRun: Boolean(opts.dryRun),
      trust: Boolean(opts.trust),
      parallel: opts.parallel ? true : undefined,
      timeoutSeconds,
      signal: abortController.signal,
      requestApproval: isInteractiveTerminal() && !opts.json
        ? async (commands) => {
            spinner?.stop();
            console.log('\nProofrail discovered the following project commands to execute:');
            for (const cmd of commands) {
              console.log(`  - ${cmd}`);
            }
            const ok = await promptYesNo(
              'Approve executing these commands for this run? (Set trusted: true in .proofrail.yml to remember)',
              true,
            );
            if (ok) spinner?.start('Running verification checks...');
            return ok;
          }
        : undefined,
      hooks: {
        onCheckStart: (check) => {
          if (spinner) {
            spinner.text = `Running ${check.name} (${check.displayCommand})...`;
          }
        },
        onCheckComplete: () => {
          // Handled in final summary
        },
      },
    });

    spinner?.stop();

    const format = opts.json ? 'json' : (opts.format?.toLowerCase() ?? 'text');
    let rendered: string;
    if (format === 'json') {
      rendered = JSON.stringify(outcome.report, null, 2);
    } else if (format === 'sarif') {
      rendered = renderSarifReport(outcome.report);
    } else if (format === 'markdown' || format === 'md') {
      rendered = renderMarkdownReport(outcome.report, { stale: false });
    } else if (format === 'html') {
      rendered = renderHtmlReport(outcome.report, { stale: false });
    } else if (opts.quiet) {
      rendered = renderQuietSummary(outcome.report);
    } else {
      rendered = renderEvidenceReport(outcome.report, { plain: opts.plain });
    }

    if (opts.out) {
      writeFileAtomic(opts.out, rendered + (rendered.endsWith('\n') ? '' : '\n'));
      if (!opts.json && !opts.quiet) {
        console.log(`Exported ${format} report to: ${opts.out}`);
      }
    } else {
      console.log(rendered);
      if (format === 'text' && !opts.quiet && outcome.savedReportPath) {
        console.log(`Saved evidence report: ${outcome.savedReportPath}`);
      }
    }

    return outcome.exitCode;
  } catch (err) {
    spinner?.stop();
    if (err instanceof ConfigValidationError) {
      if (opts.json) {
        console.log(JSON.stringify({ error: 'CONFIG_ERROR', message: err.message, issues: err.issues }, null, 2));
      } else {
        console.error(err.message);
      }
      return EXIT_CODES.CONFIG_ERROR;
    }
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Verification runtime error: ${msg}`);
    return EXIT_CODES.RUNTIME_ERROR;
  } finally {
    process.removeListener('SIGINT', onSigInt);
  }
}

async function handleInitCommand(opts: { force?: boolean; trust?: boolean; yes?: boolean }): Promise<number> {
  const cwd = process.cwd();
  const git = await inspectGitRepository(cwd);
  const rootDir = git.repoRoot;
  const { project, discoveredChecks } = detectProjectAndChecks(rootDir);
  const configPath = join(rootDir, CONFIG_FILENAME);

  console.log('\nPROOFRAIL GUIDED SETUP');
  console.log('='.repeat(64));
  console.log(`Project detected : ${project.name} (${project.projectType})`);
  console.log(`Package manager  : ${project.packageManager}`);
  console.log(`Discovered checks: ${discoveredChecks.length}`);
  for (const check of discoveredChecks) {
    console.log(`  - [${check.category}] ${check.displayCommand}`);
  }
  console.log('');

  if (fileExists(configPath) && !opts.force) {
    console.log(`${CONFIG_FILENAME} already exists at ${configPath}. Use --force to overwrite.`);
    return EXIT_CODES.SUCCESS;
  }

  let trusted = Boolean(opts.trust);
  if (!trusted && isInteractiveTerminal() && !opts.yes) {
    trusted = await promptYesNo(
      'Mark this repository as trusted in .proofrail.yml so discovered checks can run without prompting?',
      true,
    );
  }

  const yamlContent = generateDefaultConfigYaml({ trusted });
  writeFileAtomic(configPath, yamlContent);
  console.log(`Created ${configPath}`);
  console.log('  - Security heuristics : detectSecrets=true, redactSecrets=true');
  console.log('  - Report storage      : .proofrail/reports/ (local JSON history, retention=50)');

  // Propose adding .proofrail/ to .gitignore when approved
  const gitignorePath = join(rootDir, '.gitignore');
  const existingIgnore = readTextFileSafe(gitignorePath) ?? '';
  const alreadyIgnored = /^\.proofrail\/?$/m.test(existingIgnore);

  if (!alreadyIgnored) {
    const shouldUpdateIgnore = opts.yes
      ? true
      : await promptYesNo('Add ".proofrail/" to .gitignore to keep local reports and logs out of Git?', false);
    if (shouldUpdateIgnore) {
      const prefix = existingIgnore.length > 0 && !existingIgnore.endsWith('\n') ? '\n' : '';
      appendFileSync(gitignorePath, `${prefix}# Proofrail local verification reports\n.proofrail/\n`, 'utf8');
      console.log(`Updated ${gitignorePath} to ignore .proofrail/`);
    } else {
      console.log('Tip: Add ".proofrail/" to .gitignore so local verification reports are not committed.');
    }
  }

  console.log('\nNext steps:');
  console.log('  1. Preview plan: proofrail check --dry-run');
  console.log(`  2. Run checks  : proofrail check${trusted ? '' : ' --trust'}`);
  console.log('  3. Add CI gate : proofrail ci init');
  return EXIT_CODES.SUCCESS;
}

async function handleCiInitCommand(opts: { force?: boolean; branch?: string }): Promise<number> {
  const cwd = process.cwd();
  const git = await inspectGitRepository(cwd);
  const rootDir = git.repoRoot;
  const { project } = detectProjectAndChecks(rootDir);
  const workflowPath = join(rootDir, '.github', 'workflows', 'proofrail.yml');

  if (fileExists(workflowPath) && !opts.force) {
    console.log(`Workflow already exists at ${workflowPath}. Use --force to overwrite.`);
    return EXIT_CODES.SUCCESS;
  }

  const workflowYaml = generateGitHubActionsWorkflow({
    project,
    branch: opts.branch ?? git.branch ?? 'main',
  });
  writeFileAtomic(workflowPath, workflowYaml);
  console.log(`Created GitHub Actions workflow: ${workflowPath}`);
  console.log('Security note: Uses least-privilege "contents: read" and "pull_request" trigger.');
  console.log('Review the workflow file before committing or pushing to GitHub.');
  return EXIT_CODES.SUCCESS;
}

async function handleStatusCommand(opts: { json?: boolean; plain?: boolean }): Promise<number> {
  const cwd = process.cwd();
  const git = await inspectGitRepository(cwd);
  const { project } = detectProjectAndChecks(git.repoRoot);
  const { config, exists } = loadProjectConfig(git.repoRoot);
  const currentFp = await getCurrentFingerprint(cwd);
  const history = listHistory(git.repoRoot, currentFp);
  const lastRun = history.entries[0] ?? null;

  if (opts.json) {
    console.log(
      JSON.stringify(
        {
          version: getProofrailVersion(),
          git,
          project,
          configExists: exists,
          configTrusted: config.trusted,
          lastRun,
        },
        null,
        2,
      ),
    );
    return EXIT_CODES.SUCCESS;
  }

  console.log(
    renderHomeScreen({
      version: getProofrailVersion(),
      git,
      project,
      configExists: exists,
      configTrusted: config.trusted,
      lastRun,
      options: { plain: opts.plain },
    }),
  );
  return EXIT_CODES.SUCCESS;
}

async function handleHomeCommand(opts: { plain?: boolean }): Promise<number> {
  const cwd = process.cwd();
  const git = await inspectGitRepository(cwd);
  const { project } = detectProjectAndChecks(git.repoRoot);
  const { config, exists } = loadProjectConfig(git.repoRoot);
  const currentFp = await getCurrentFingerprint(cwd);
  const history = listHistory(git.repoRoot, currentFp);
  const lastRun = history.entries[0] ?? null;

  console.log(
    renderHomeScreen({
      version: getProofrailVersion(),
      git,
      project,
      configExists: exists,
      configTrusted: config.trusted,
      lastRun,
      options: { plain: opts.plain },
    }),
  );

  if (!isInteractiveTerminal() || opts.plain) {
    return EXIT_CODES.SUCCESS;
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const choice = (
      await rl.question(
        'Select an action [1=check, 2=check --dry-run, 3=init, 4=history, 5=doctor, q=quit]: ',
      )
    )
      .trim()
      .toLowerCase();
    rl.close();

    switch (choice) {
      case '1':
        return handleCheckCommand({ plain: opts.plain });
      case '2':
        return handleCheckCommand({ dryRun: true, plain: opts.plain });
      case '3':
        return handleInitCommand({});
      case '4':
        return handleHistoryCommand({ plain: opts.plain });
      case '5':
        return handleDoctorCommand({});
      default:
        return EXIT_CODES.SUCCESS;
    }
  } catch {
    rl.close();
    return EXIT_CODES.SUCCESS;
  }
}

async function handleHistoryCommand(opts: {
  limit?: string;
  compare?: boolean;
  json?: boolean;
  plain?: boolean;
}): Promise<number> {
  const cwd = process.cwd();
  const git = await inspectGitRepository(cwd);
  const currentFp = await getCurrentFingerprint(cwd);
  const { entries, corruptFiles } = listHistory(git.repoRoot, currentFp);
  const limit = opts.limit ? Math.max(1, Number.parseInt(opts.limit, 10) || 20) : 20;
  const sliced = entries.slice(0, limit);
  const recurring = findRecurringFailures(git.repoRoot);

  if (opts.compare) {
    if (entries.length < 2) {
      console.log('Need at least 2 saved verification reports to compare.');
      return EXIT_CODES.SUCCESS;
    }
    const newer = loadReportById(git.repoRoot, entries[0]!.reportId);
    const older = loadReportById(git.repoRoot, entries[1]!.reportId);
    if (!older || !newer) {
      console.error('Unable to load reports for comparison.');
      return EXIT_CODES.RUNTIME_ERROR;
    }
    const cmp = compareReports(older, newer);
    if (opts.json) {
      console.log(JSON.stringify(cmp, null, 2));
    } else {
      console.log(renderComparison(cmp, { plain: opts.plain }));
    }
    return EXIT_CODES.SUCCESS;
  }

  if (opts.json) {
    console.log(JSON.stringify({ entries: sliced, recurringFailures: recurring, corruptFiles }, null, 2));
  } else {
    console.log(renderHistoryList(sliced, corruptFiles, recurring, { plain: opts.plain }));
  }

  return EXIT_CODES.SUCCESS;
}

async function handleReportCommand(
  reportId: string | undefined,
  opts: { json?: boolean; format?: string; out?: string; plain?: boolean },
): Promise<number> {
  const cwd = process.cwd();
  const git = await inspectGitRepository(cwd);
  const report = loadReportById(git.repoRoot, reportId ?? 'latest');
  if (!report) {
    console.error(
      reportId
        ? `Report "${reportId}" not found.`
        : 'No verification reports found. Run "proofrail check" first.',
    );
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const currentFp = await getCurrentFingerprint(cwd);
  const stale = currentFp ? report.fingerprint.value !== currentFp : undefined;
  const format = opts.json ? 'json' : (opts.format?.toLowerCase() ?? 'text');

  let rendered: string;
  if (format === 'json') {
    rendered = JSON.stringify(report, null, 2);
  } else if (format === 'sarif') {
    rendered = renderSarifReport(report);
  } else if (format === 'markdown' || format === 'md') {
    rendered = renderMarkdownReport(report, { stale });
  } else if (format === 'html') {
    rendered = renderHtmlReport(report, { stale });
  } else {
    rendered = renderEvidenceReport(report, { plain: opts.plain });
  }

  if (opts.out) {
    writeFileAtomic(opts.out, rendered + (rendered.endsWith('\n') ? '' : '\n'));
    console.log(`Exported ${format} report to: ${opts.out}`);
  } else {
    console.log(rendered);
  }
  return EXIT_CODES.SUCCESS;
}

async function handleExplainCommand(
  reportId: string | undefined,
  opts: { ai?: boolean; json?: boolean; plain?: boolean },
): Promise<number> {
  const cwd = process.cwd();
  const git = await inspectGitRepository(cwd);
  const { config } = loadProjectConfig(git.repoRoot);
  const report = loadReportById(git.repoRoot, reportId ?? 'latest');

  if (!report) {
    console.error('No verification report found to explain. Run "proofrail check" first.');
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const deterministic = new DeterministicExplainer();
  let explanation = await deterministic.explainReport(report);

  if (opts.ai || config.ai.provider === 'ollama') {
    if (config.ai.provider === 'ollama' || opts.ai) {
      const ollama = new OllamaProvider({
        endpoint: config.ai.endpoint,
        model: config.ai.model,
      });
      if (await ollama.isAvailable()) {
        try {
          explanation = await ollama.explainReport(report);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error(`[WARN] Local Ollama provider failed (${msg}); falling back to deterministic explanation.`);
        }
      } else if (opts.ai) {
        console.error('[WARN] Local Ollama service is not reachable; falling back to deterministic explanation.');
      }
    }
  }

  if (opts.json) {
    console.log(JSON.stringify(explanation, null, 2));
  } else {
    console.log(renderExplanation(explanation, { plain: opts.plain }));
  }
  return EXIT_CODES.SUCCESS;
}

async function handleConfigCommand(opts: { json?: boolean }): Promise<number> {
  const cwd = process.cwd();
  const git = await inspectGitRepository(cwd);
  try {
    const loaded = loadProjectConfig(git.repoRoot);
    if (opts.json) {
      console.log(JSON.stringify(loaded, null, 2));
    } else {
      console.log(`Config file : ${loaded.configPath} (${loaded.exists ? 'loaded' : 'using defaults'})`);
      console.log(JSON.stringify(loaded.config, null, 2));
    }
    return EXIT_CODES.SUCCESS;
  } catch (err) {
    if (err instanceof ConfigValidationError) {
      console.error(err.message);
      return EXIT_CODES.CONFIG_ERROR;
    }
    throw err;
  }
}

async function handleDoctorCommand(opts: { json?: boolean }): Promise<number> {
  const cwd = process.cwd();
  const nodeMajor = Number.parseInt(process.versions.node.split('.')[0] ?? '0', 10);
  const gitAvailable = await isCommandAvailable('git', cwd);
  const git = await inspectGitRepository(cwd);
  const { project, discoveredChecks } = detectProjectAndChecks(git.repoRoot);

  let configStatus: 'valid' | 'default' | 'invalid' = 'default';
  let configError: string | undefined;
  let configTrusted = false;
  let ollamaConfigured = false;
  try {
    const loaded = loadProjectConfig(git.repoRoot);
    configStatus = loaded.exists ? 'valid' : 'default';
    configTrusted = loaded.config.trusted;
    ollamaConfigured = loaded.config.ai.provider === 'ollama';
  } catch (err) {
    configStatus = 'invalid';
    configError = err instanceof Error ? err.message : String(err);
  }

  const gitignore = readTextFileSafe(join(git.repoRoot, '.gitignore')) ?? '';
  const ignoresProofrail = /^\.proofrail\/?$/m.test(gitignore);

  const ollamaAvailable = ollamaConfigured ? await new OllamaProvider().isAvailable() : false;

  const diagnostics = {
    proofrailVersion: getProofrailVersion(),
    nodeVersion: process.versions.node,
    nodeSupported: nodeMajor >= 22,
    platform: process.platform,
    gitAvailable,
    isGitRepo: git.isGitRepo,
    branch: git.branch,
    detachedHead: git.detachedHead,
    projectType: project.projectType,
    packageManager: project.packageManager,
    hasNodeModules: project.hasNodeModules,
    discoveredChecksCount: discoveredChecks.length,
    configStatus,
    configTrusted,
    configError,
    ignoresProofrail,
    ollamaConfigured,
    ollamaAvailable,
  };

  if (opts.json) {
    console.log(JSON.stringify(diagnostics, null, 2));
  } else {
    console.log('\nPROOFRAIL DOCTOR');
    console.log('='.repeat(64));
    console.log(`[${diagnostics.nodeSupported ? 'OK' : 'WARN'}] Node.js         : v${diagnostics.nodeVersion} (requires >= 22)`);
    console.log(`[${gitAvailable ? 'OK' : 'FAIL'}] Git binary      : ${gitAvailable ? 'available' : 'not found on PATH'}`);
    console.log(`[${git.isGitRepo ? 'OK' : 'WARN'}] Git repository  : ${git.isGitRepo ? git.repoRoot : 'not a Git repo'}`);
    console.log(`[OK] Project         : ${project.projectType} (${project.packageManager})`);
    console.log(`[${project.hasNodeModules || !project.hasPackageJson ? 'OK' : 'WARN'}] Dependencies    : ${project.hasNodeModules ? 'node_modules present' : 'node_modules missing'}`);
    console.log(`[OK] Discovered      : ${discoveredChecks.length} check command(s)`);
    console.log(`[${configStatus === 'invalid' ? 'FAIL' : 'OK'}] Configuration   : ${configStatus}${configTrusted ? ' (trusted)' : ' (untrusted)'}`);
    if (configError) {
      console.log(`       ${configError}`);
    }
    console.log(`[${ignoresProofrail ? 'OK' : 'INFO'}] .gitignore      : ${ignoresProofrail ? '.proofrail/ is ignored' : '.proofrail/ not listed in .gitignore'}`);
    if (ollamaConfigured) {
      console.log(`[${ollamaAvailable ? 'OK' : 'WARN'}] Ollama (local)  : ${ollamaAvailable ? 'reachable' : 'not reachable'}`);
    }
    console.log('');
  }

  return configStatus === 'invalid' ? EXIT_CODES.CONFIG_ERROR : EXIT_CODES.SUCCESS;
}

export function createCliProgram(): Command {
  const program = new Command();

  program
    .name('proofrail')
    .description('Independent local-first CLI verification layer for code changes. Trust the evidence, not the agent.')
    .version(getProofrailVersion(), '-v, --version', 'Display Proofrail version')
    .option('--plain', 'Plain-text, screen-reader-friendly output without colors or spinners')
    .action(async (opts: { plain?: boolean }) => {
      const code = await handleHomeCommand(opts);
      process.exitCode = code;
    });

  program
    .command('init')
    .description('Initialize .proofrail.yml in the current repository')
    .option('-f, --force', 'Overwrite existing .proofrail.yml')
    .option('--trust', 'Mark the generated configuration as trusted')
    .option('-y, --yes', 'Accept default non-interactive prompts (e.g. .gitignore update)')
    .action(async (opts) => {
      process.exitCode = await handleInitCommand(opts);
    });

  program
    .command('check')
    .description('Run independent verification checks, risk analysis, security scan, and policy evaluation')
    .option('--staged', 'Inspect staged changes only')
    .option('--all', 'Run full verification across the repository')
    .option('--base <ref>', 'Diff changes against a base Git ref (e.g. main)')
    .option('--affected', 'In monorepos, run checks scoped to affected workspace packages only')
    .option('--json', 'Output machine-readable JSON evidence report')
    .option('--format <format>', 'Output format: text, json, markdown, html, or sarif', 'text')
    .option('--out <file>', 'Write formatted report to a file path')
    .option('--dry-run', 'Preview planned checks, risks, and security findings without executing commands')
    .option('--trust', 'Explicitly approve executing discovered project commands for this run')
    .option('--parallel', 'Execute independent verification checks in parallel')
    .option('--timeout <seconds>', 'Override per-check command timeout in seconds')
    .option('--plain', 'Plain-text output without colors or spinners')
    .option('-q, --quiet', 'Single-line compact summary output')
    .action(async (opts) => {
      process.exitCode = await handleCheckCommand(opts);
    });

  const hookCmd = program
    .command('hook')
    .description('Manage optional local Git hooks for Proofrail');

  hookCmd
    .command('install')
    .description('Install a non-destructive pre-commit hook (.git/hooks/pre-commit)')
    .option('-f, --force', 'Overwrite an existing non-Proofrail pre-commit hook')
    .action(async (opts: { force?: boolean }) => {
      const git = await inspectGitRepository(process.cwd());
      const res = installPreCommitHook(git.repoRoot, { force: Boolean(opts.force) });
      if (res.ok) {
        console.log(res.message);
        process.exitCode = EXIT_CODES.SUCCESS;
      } else {
        console.error(res.message);
        process.exitCode = EXIT_CODES.RUNTIME_ERROR;
      }
    });

  hookCmd
    .command('uninstall')
    .description('Remove the Proofrail-managed pre-commit hook')
    .action(async () => {
      const git = await inspectGitRepository(process.cwd());
      const res = uninstallPreCommitHook(git.repoRoot);
      if (res.ok) {
        console.log(res.message);
        process.exitCode = EXIT_CODES.SUCCESS;
      } else {
        console.error(res.message);
        process.exitCode = EXIT_CODES.RUNTIME_ERROR;
      }
    });

  const ciCmd = program
    .command('ci')
    .description('Generate optional CI integration workflows');

  ciCmd
    .command('init')
    .description('Generate a least-privilege GitHub Actions PR verification workflow (.github/workflows/proofrail.yml)')
    .option('-f, --force', 'Overwrite existing workflow file')
    .option('--branch <name>', 'Target branch for pull_request trigger (defaults to current branch or main)')
    .action(async (opts) => {
      process.exitCode = await handleCiInitCommand(opts);
    });

  program
    .command('status')
    .description('Show repository state, detected project type, configuration status, and latest verification result')
    .option('--json', 'Output JSON')
    .option('--plain', 'Plain-text output')
    .action(async (opts) => {
      process.exitCode = await handleStatusCommand(opts);
    });

  program
    .command('history')
    .description('View previous local verification runs, staleness, and recurring failures')
    .option('-n, --limit <count>', 'Maximum number of runs to display', '20')
    .option('--compare', 'Compare the two most recent verification reports')
    .option('--json', 'Output JSON')
    .option('--plain', 'Plain-text output')
    .action(async (opts) => {
      process.exitCode = await handleHistoryCommand(opts);
    });

  program
    .command('report [id]')
    .description('Display or export a saved verification evidence report (defaults to latest)')
    .option('--json', 'Output raw JSON report')
    .option('--format <format>', 'Output format: text, json, markdown, html, or sarif', 'text')
    .option('--out <file>', 'Write formatted report to a file path')
    .option('--plain', 'Plain-text output')
    .action(async (id: string | undefined, opts) => {
      process.exitCode = await handleReportCommand(id, opts);
    });

  program
    .command('explain [id]')
    .description('Explain verification results and recommended next steps')
    .option('--ai', 'Use configured local Ollama provider if available (advisory only)')
    .option('--json', 'Output JSON')
    .option('--plain', 'Plain-text output')
    .action(async (id: string | undefined, opts) => {
      process.exitCode = await handleExplainCommand(id, opts);
    });

  program
    .command('config')
    .description('Validate and display the resolved Proofrail configuration')
    .option('--json', 'Output JSON')
    .action(async (opts) => {
      process.exitCode = await handleConfigCommand(opts);
    });

  program
    .command('doctor')
    .description('Check local environment, Git state, tooling, and configuration health')
    .option('--json', 'Output JSON')
    .action(async (opts) => {
      process.exitCode = await handleDoctorCommand(opts);
    });

  return program;
}

const program = createCliProgram();
program.parseAsync(process.argv).catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = EXIT_CODES.RUNTIME_ERROR;
});
