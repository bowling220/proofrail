#!/usr/bin/env node
import { Command } from 'commander';
import { EXIT_CODES } from '../core/exit-codes.js';
import type { ChangeScope } from '../core/types.js';
import { getProofvowVersion } from '../core/version.js';

function isInteractiveTerminal(): boolean {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

async function promptYesNo(question: string, defaultNo = true): Promise<boolean> {
  if (!isInteractiveTerminal()) {
    return false;
  }
  const { createInterface } = await import('node:readline/promises');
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
    const [{ inspectGitRepository }, { filterIgnoredFiles, loadProjectConfig }, { computeWorkingTreeFingerprint }] =
      await Promise.all([
        import('../git/git-client.js'),
        import('../policies/config.js'),
        import('../utils/hash.js'),
      ]);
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
  allowPolicyChange?: boolean;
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
    isInteractiveTerminal() &&
    !opts.json &&
    !opts.plain &&
    !opts.quiet &&
    process.env.NO_COLOR === undefined;
  const spinner = useSpinner
    ? (await import('ora')).default({ text: 'Inspecting repository...', stream: process.stderr })
    : null;

  try {
    spinner?.start();
    const [{ runVerification }, { ConfigValidationError }] = await Promise.all([
      import('../core/orchestrator.js'),
      import('../policies/config.js'),
    ]);

    try {
      const outcome = await runVerification({
        cwd,
        scope,
        baseRef: opts.base,
        affected: Boolean(opts.affected),
        dryRun: Boolean(opts.dryRun),
        trust: Boolean(opts.trust),
        rememberTrust: isInteractiveTerminal() && !opts.json,
        allowPolicyChange: Boolean(opts.allowPolicyChange),
        parallel: opts.parallel ? true : undefined,
        timeoutSeconds,
        signal: abortController.signal,
        requestApproval:
          isInteractiveTerminal() && !opts.json
            ? async (commands, reason) => {
                spinner?.stop();
                console.log(`\nTrust approval required: ${reason}`);
                console.log('ProofVow discovered the following project commands to execute:');
                for (const cmd of commands) {
                  console.log(`  - ${cmd}`);
                }
                const ok = await promptYesNo(
                  'Approve executing these commands and record approval in your user-local trust store?',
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
        },
      });

      spinner?.stop();

      const format = opts.json ? 'json' : (opts.format?.toLowerCase() ?? 'text');
      let rendered: string;
      if (format === 'json') {
        rendered = JSON.stringify(outcome.report, null, 2);
      } else if (format === 'sarif') {
        const { renderSarifReport } = await import('../evidence/sarif.js');
        rendered = renderSarifReport(outcome.report);
      } else if (format === 'markdown' || format === 'md') {
        const { renderMarkdownReport } = await import('../evidence/formatters.js');
        rendered = renderMarkdownReport(outcome.report, { stale: false });
      } else if (format === 'html') {
        const { renderHtmlReport } = await import('../evidence/formatters.js');
        rendered = renderHtmlReport(outcome.report, { stale: false });
      } else if (opts.quiet) {
        const { renderQuietSummary } = await import('../ui/terminal.js');
        rendered = renderQuietSummary(outcome.report);
      } else {
        const { renderEvidenceReport } = await import('../ui/terminal.js');
        rendered = renderEvidenceReport(outcome.report, { plain: opts.plain });
      }

      if (opts.out) {
        const { writeFileAtomic } = await import('../utils/fs.js');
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
          console.log(
            JSON.stringify({ error: 'CONFIG_ERROR', message: err.message, issues: err.issues }, null, 2),
          );
        } else {
          console.error(err.message);
        }
        return EXIT_CODES.CONFIG_ERROR;
      }
      throw err;
    }
  } catch (err) {
    spinner?.stop();
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Verification runtime error: ${msg}`);
    return EXIT_CODES.RUNTIME_ERROR;
  } finally {
    process.removeListener('SIGINT', onSigInt);
  }
}

async function handleInitCommand(opts: { force?: boolean; trust?: boolean; yes?: boolean }): Promise<number> {
  const [{ appendFileSync }, { join }, { inspectGitRepository }, { detectProjectAndChecks }, cfgMod, fsMod, trustMod, verifMod] =
    await Promise.all([
      import('node:fs'),
      import('node:path'),
      import('../git/git-client.js'),
      import('../detection/project-detector.js'),
      import('../policies/config.js'),
      import('../utils/fs.js'),
      import('../security/trust-store.js'),
      import('../verification/engine.js'),
    ]);

  const cwd = process.cwd();
  const git = await inspectGitRepository(cwd);
  const rootDir = git.repoRoot;
  const { project, discoveredChecks } = detectProjectAndChecks(rootDir);
  const configPath = join(rootDir, cfgMod.CONFIG_FILENAME);

  console.log('\nPROOFVOW GUIDED SETUP');
  console.log('='.repeat(64));
  console.log(`Project detected : ${project.name} (${project.projectType})`);
  console.log(`Package manager  : ${project.packageManager}`);
  console.log(`Discovered checks: ${discoveredChecks.length}`);
  for (const check of discoveredChecks) {
    console.log(`  - [${check.category}] ${check.displayCommand}`);
  }
  console.log('');

  let yamlContent: string;
  if (fsMod.fileExists(configPath) && !opts.force) {
    console.log(`${cfgMod.CONFIG_FILENAME} already exists at ${configPath}. Use --force to overwrite.`);
    yamlContent = fsMod.readTextFileSafe(configPath) ?? '';
  } else {
    yamlContent = cfgMod.generateDefaultConfigYaml();
    fsMod.writeFileAtomic(configPath, yamlContent);
    console.log(`Created ${configPath}`);
    console.log('  - Trust model         : User-local trust store outside this repository');
    console.log('  - Security heuristics : detectSecrets=true, redactSecrets=true');
    console.log('  - Report storage      : User-local directory (storeInUserDir=true, retention=50)');
  }

  let shouldTrust = Boolean(opts.trust);
  if (!shouldTrust && isInteractiveTerminal() && !opts.yes) {
    shouldTrust = await promptYesNo(
      'Approve the discovered commands in your user-local trust store (~/.config/proofvow/trust.json)?',
      true,
    );
  }

  if (shouldTrust) {
    const parsed = cfgMod.parseConfigYaml(yamlContent, configPath);
    const plan = verifMod.buildVerificationPlan(rootDir, discoveredChecks, parsed);
    const hash = trustMod.computeExecutionConfigHash(rootDir, plan.commands, yamlContent);
    trustMod.saveRepositoryTrust(rootDir, hash, plan.commands);
    console.log(`Saved trust approval in user-local store: ${trustMod.getTrustStorePath()}`);
  }

  const gitignorePath = join(rootDir, '.gitignore');
  const existingIgnore = fsMod.readTextFileSafe(gitignorePath) ?? '';
  const alreadyIgnored = /^\.proofvow\/?$/m.test(existingIgnore);

  if (!alreadyIgnored) {
    const shouldUpdateIgnore = opts.yes
      ? true
      : await promptYesNo('Add ".proofvow/" to .gitignore to keep local reports out of Git?', false);
    if (shouldUpdateIgnore) {
      const prefix = existingIgnore.length > 0 && !existingIgnore.endsWith('\n') ? '\n' : '';
      appendFileSync(gitignorePath, `${prefix}# ProofVow local verification artifacts\n.proofvow/\n`, 'utf8');
      console.log(`Updated ${gitignorePath} to ignore .proofvow/`);
    } else {
      console.log('Tip: Add ".proofvow/" to .gitignore so local artifacts are not committed.');
    }
  }

  console.log('\nNext steps:');
  console.log('  1. Preview plan: proofvow check --dry-run');
  console.log(`  2. Run checks  : proofvow check${shouldTrust ? '' : ' --trust'}`);
  console.log('  3. Add CI gate : proofvow ci init');
  return EXIT_CODES.SUCCESS;
}

async function handleTrustCommand(revoke = false): Promise<number> {
  const [{ inspectGitRepository }, { detectProjectAndChecks }, cfgMod, trustMod, verifMod] =
    await Promise.all([
      import('../git/git-client.js'),
      import('../detection/project-detector.js'),
      import('../policies/config.js'),
      import('../security/trust-store.js'),
      import('../verification/engine.js'),
    ]);

  const git = await inspectGitRepository(process.cwd());
  const rootDir = git.repoRoot;

  if (revoke) {
    const removed = trustMod.revokeRepositoryTrust(rootDir);
    console.log(
      removed
        ? `Revoked user-local trust approval for ${rootDir}.`
        : `No user-local trust approval found for ${rootDir}.`,
    );
    return EXIT_CODES.SUCCESS;
  }

  const loaded = cfgMod.loadProjectConfig(rootDir);
  const { discoveredChecks } = detectProjectAndChecks(rootDir);
  const plan = verifMod.buildVerificationPlan(rootDir, discoveredChecks, loaded.config);
  const hash = trustMod.computeExecutionConfigHash(rootDir, plan.commands, loaded.rawText);
  trustMod.saveRepositoryTrust(rootDir, hash, plan.commands);
  console.log(`Approved ${plan.commands.length} command(s) for ${rootDir}.`);
  console.log(`Trust store: ${trustMod.getTrustStorePath()}`);
  console.log('Note: Approval automatically invalidates if scripts, commands, or config change.');
  return EXIT_CODES.SUCCESS;
}

async function handleCiInitCommand(opts: { force?: boolean; branch?: string }): Promise<number> {
  const [{ join }, { inspectGitRepository }, { detectProjectAndChecks }, { generateGitHubActionsWorkflow }, fsMod] =
    await Promise.all([
      import('node:path'),
      import('../git/git-client.js'),
      import('../detection/project-detector.js'),
      import('../ci/github-workflow.js'),
      import('../utils/fs.js'),
    ]);

  const git = await inspectGitRepository(process.cwd());
  const rootDir = git.repoRoot;
  const { project } = detectProjectAndChecks(rootDir);
  const workflowPath = join(rootDir, '.github', 'workflows', 'proofvow.yml');

  if (fsMod.fileExists(workflowPath) && !opts.force) {
    console.log(`Workflow already exists at ${workflowPath}. Use --force to overwrite.`);
    return EXIT_CODES.SUCCESS;
  }

  const workflowYaml = generateGitHubActionsWorkflow({
    project,
    branch: opts.branch ?? git.branch ?? 'main',
  });
  fsMod.writeFileAtomic(workflowPath, workflowYaml);
  console.log(`Created GitHub Actions workflow: ${workflowPath}`);
  console.log('Security note: Uses least-privilege "contents: read" and "pull_request" trigger.');
  console.log('Review the workflow file before committing or pushing to GitHub.');
  return EXIT_CODES.SUCCESS;
}

async function handleStatusCommand(opts: { json?: boolean; plain?: boolean }): Promise<number> {
  const [{ inspectGitRepository }, { detectProjectAndChecks }, cfgMod, trustMod, verifMod, histMod, uiMod] =
    await Promise.all([
      import('../git/git-client.js'),
      import('../detection/project-detector.js'),
      import('../policies/config.js'),
      import('../security/trust-store.js'),
      import('../verification/engine.js'),
      import('../history/history-store.js'),
      import('../ui/terminal.js'),
    ]);

  const cwd = process.cwd();
  const git = await inspectGitRepository(cwd);
  const { project, discoveredChecks } = detectProjectAndChecks(git.repoRoot);
  const loaded = cfgMod.loadProjectConfig(git.repoRoot);
  const plan = verifMod.buildVerificationPlan(git.repoRoot, discoveredChecks, loaded.config);
  const cfgHash = trustMod.computeExecutionConfigHash(git.repoRoot, plan.commands, loaded.rawText);
  const trustCheck = trustMod.checkRepositoryTrust(git.repoRoot, cfgHash);

  const currentFp = await getCurrentFingerprint(cwd);
  const history = histMod.listHistory(git.repoRoot, currentFp, loaded.config.reports.storeInUserDir);
  const lastRun = history.entries[0] ?? null;

  if (opts.json) {
    console.log(
      JSON.stringify(
        {
          version: getProofvowVersion(),
          git,
          project,
          configExists: loaded.exists,
          configTrusted: trustCheck.trusted,
          trustReason: trustCheck.reason,
          lastRun,
        },
        null,
        2,
      ),
    );
    return EXIT_CODES.SUCCESS;
  }

  console.log(
    uiMod.renderHomeScreen({
      version: getProofvowVersion(),
      git,
      project,
      configExists: loaded.exists,
      configTrusted: trustCheck.trusted,
      lastRun,
      options: { plain: opts.plain },
    }),
  );
  return EXIT_CODES.SUCCESS;
}

async function handleHomeCommand(opts: { plain?: boolean }): Promise<number> {
  await handleStatusCommand({ plain: opts.plain });
  if (!isInteractiveTerminal() || opts.plain) {
    return EXIT_CODES.SUCCESS;
  }

  const { createInterface } = await import('node:readline/promises');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const choice = (
      await rl.question(
        'Select an action [1=check, 2=check --dry-run, 3=init, 4=trust, 5=history, 6=doctor, q=quit]: ',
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
        return handleTrustCommand(false);
      case '5':
        return handleHistoryCommand({ plain: opts.plain });
      case '6':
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
  const [{ inspectGitRepository }, cfgMod, histMod, uiMod] = await Promise.all([
    import('../git/git-client.js'),
    import('../policies/config.js'),
    import('../history/history-store.js'),
    import('../ui/terminal.js'),
  ]);

  const cwd = process.cwd();
  const git = await inspectGitRepository(cwd);
  const { config } = cfgMod.loadProjectConfig(git.repoRoot);
  const useUserDir = config.reports.storeInUserDir;
  const currentFp = await getCurrentFingerprint(cwd);
  const { entries, corruptFiles } = histMod.listHistory(git.repoRoot, currentFp, useUserDir);
  const limit = opts.limit ? Math.max(1, Number.parseInt(opts.limit, 10) || 20) : 20;
  const sliced = entries.slice(0, limit);
  const recurring = histMod.findRecurringFailures(git.repoRoot, 20, useUserDir);

  if (opts.compare) {
    if (entries.length < 2) {
      console.log('Need at least 2 saved verification reports to compare.');
      return EXIT_CODES.SUCCESS;
    }
    const newer = histMod.loadReportById(git.repoRoot, entries[0]!.reportId, useUserDir);
    const older = histMod.loadReportById(git.repoRoot, entries[1]!.reportId, useUserDir);
    if (!older || !newer) {
      console.error('Unable to load reports for comparison.');
      return EXIT_CODES.RUNTIME_ERROR;
    }
    const cmp = histMod.compareReports(older, newer);
    if (opts.json) {
      console.log(JSON.stringify(cmp, null, 2));
    } else {
      console.log(uiMod.renderComparison(cmp, { plain: opts.plain }));
    }
    return EXIT_CODES.SUCCESS;
  }

  if (opts.json) {
    console.log(JSON.stringify({ entries: sliced, recurringFailures: recurring, corruptFiles }, null, 2));
  } else {
    console.log(uiMod.renderHistoryList(sliced, corruptFiles, recurring, { plain: opts.plain }));
  }
  return EXIT_CODES.SUCCESS;
}

async function handleReportCommand(
  reportId: string | undefined,
  opts: { json?: boolean; format?: string; out?: string; plain?: boolean },
): Promise<number> {
  const [{ inspectGitRepository }, cfgMod, histMod] = await Promise.all([
    import('../git/git-client.js'),
    import('../policies/config.js'),
    import('../history/history-store.js'),
  ]);

  const cwd = process.cwd();
  const git = await inspectGitRepository(cwd);
  const { config } = cfgMod.loadProjectConfig(git.repoRoot);
  const report = histMod.loadReportById(git.repoRoot, reportId ?? 'latest', config.reports.storeInUserDir);
  if (!report) {
    console.error(
      reportId
        ? `Report "${reportId}" not found.`
        : 'No verification reports found. Run "proofvow check" first.',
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
    const { renderSarifReport } = await import('../evidence/sarif.js');
    rendered = renderSarifReport(report);
  } else if (format === 'markdown' || format === 'md') {
    const { renderMarkdownReport } = await import('../evidence/formatters.js');
    rendered = renderMarkdownReport(report, { stale });
  } else if (format === 'html') {
    const { renderHtmlReport } = await import('../evidence/formatters.js');
    rendered = renderHtmlReport(report, { stale });
  } else {
    const { renderEvidenceReport } = await import('../ui/terminal.js');
    rendered = renderEvidenceReport(report, { plain: opts.plain });
  }

  if (opts.out) {
    const { writeFileAtomic } = await import('../utils/fs.js');
    writeFileAtomic(opts.out, rendered + (rendered.endsWith('\n') ? '' : '\n'));
    console.log(`Exported ${format} report to: ${opts.out}`);
  } else {
    console.log(rendered);
  }
  return EXIT_CODES.SUCCESS;
}

async function handleExplainCommand(
  reportId: string | undefined,
  opts: { ai?: boolean; allowRemoteAi?: boolean; json?: boolean; plain?: boolean },
): Promise<number> {
  const [{ inspectGitRepository }, cfgMod, histMod, trustMod, aiMod, ollamaMod, uiMod] =
    await Promise.all([
      import('../git/git-client.js'),
      import('../policies/config.js'),
      import('../history/history-store.js'),
      import('../security/trust-store.js'),
      import('../providers/ai-provider.js'),
      import('../providers/ollama-provider.js'),
      import('../ui/terminal.js'),
    ]);

  const cwd = process.cwd();
  const git = await inspectGitRepository(cwd);
  const { config } = cfgMod.loadProjectConfig(git.repoRoot);
  const userSettings = trustMod.loadUserSettings();
  const report = histMod.loadReportById(git.repoRoot, reportId ?? 'latest', config.reports.storeInUserDir);

  if (!report) {
    console.error('No verification report found to explain. Run "proofvow check" first.');
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const deterministic = new aiMod.DeterministicExplainer();
  let explanation = await deterministic.explainReport(report);

  // Only user-controlled settings or explicit --ai flag can activate Ollama;
  // repository .proofvow.yml `ai.endpoint` is NEVER trusted for remote calls.
  const useAi = Boolean(opts.ai || userSettings.ai.provider === 'ollama');
  if (useAi) {
    const endpoint = userSettings.ai.endpoint ?? 'http://127.0.0.1:11434';
    const allowRemote = Boolean(opts.allowRemoteAi || userSettings.ai.allowRemoteEndpoint);
    const ollama = new ollamaMod.OllamaProvider({
      endpoint,
      model: userSettings.ai.model ?? config.ai.model,
      allowRemoteEndpoint: allowRemote,
    });

    if (await ollama.isAvailable()) {
      try {
        explanation = await ollama.explainReport(report);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[WARN] Ollama provider failed (${msg}); falling back to deterministic explanation.`);
      }
    } else if (opts.ai) {
      console.error('[WARN] Local Ollama service is not reachable or endpoint blocked; falling back to deterministic explanation.');
    }
  }

  if (opts.json) {
    console.log(JSON.stringify(explanation, null, 2));
  } else {
    console.log(uiMod.renderExplanation(explanation, { plain: opts.plain }));
  }
  return EXIT_CODES.SUCCESS;
}

async function handleConfigCommand(opts: { json?: boolean }): Promise<number> {
  const [{ inspectGitRepository }, cfgMod] = await Promise.all([
    import('../git/git-client.js'),
    import('../policies/config.js'),
  ]);

  const git = await inspectGitRepository(process.cwd());
  try {
    const loaded = cfgMod.loadProjectConfig(git.repoRoot);
    if (opts.json) {
      console.log(JSON.stringify(loaded, null, 2));
    } else {
      console.log(`Config file : ${loaded.configPath} (${loaded.exists ? 'loaded' : 'using defaults'})`);
      for (const w of loaded.warnings) {
        console.log(`[WARN] ${w}`);
      }
      console.log(JSON.stringify(loaded.config, null, 2));
    }
    return EXIT_CODES.SUCCESS;
  } catch (err) {
    if (err instanceof cfgMod.ConfigValidationError) {
      console.error(err.message);
      return EXIT_CODES.CONFIG_ERROR;
    }
    throw err;
  }
}

async function handleDoctorCommand(opts: { json?: boolean }): Promise<number> {
  const [{ join }, { inspectGitRepository }, { detectProjectAndChecks }, cfgMod, trustMod, verifMod, fsMod, procMod] =
    await Promise.all([
      import('node:path'),
      import('../git/git-client.js'),
      import('../detection/project-detector.js'),
      import('../policies/config.js'),
      import('../security/trust-store.js'),
      import('../verification/engine.js'),
      import('../utils/fs.js'),
      import('../utils/process.js'),
    ]);

  const cwd = process.cwd();
  const nodeMajor = Number.parseInt(process.versions.node.split('.')[0] ?? '0', 10);
  const gitAvailable = await procMod.isCommandAvailable('git', cwd);
  const git = await inspectGitRepository(cwd);
  const { project, discoveredChecks } = detectProjectAndChecks(git.repoRoot);

  let configStatus: 'valid' | 'default' | 'invalid' = 'default';
  let configError: string | undefined;
  let configTrusted = false;
  let trustReason = '';
  try {
    const loaded = cfgMod.loadProjectConfig(git.repoRoot);
    configStatus = loaded.exists ? 'valid' : 'default';
    const plan = verifMod.buildVerificationPlan(git.repoRoot, discoveredChecks, loaded.config);
    const hash = trustMod.computeExecutionConfigHash(git.repoRoot, plan.commands, loaded.rawText);
    const trustCheck = trustMod.checkRepositoryTrust(git.repoRoot, hash);
    configTrusted = trustCheck.trusted;
    trustReason = trustCheck.reason;
  } catch (err) {
    configStatus = 'invalid';
    configError = err instanceof Error ? err.message : String(err);
  }

  const gitignore = fsMod.readTextFileSafe(join(git.repoRoot, '.gitignore')) ?? '';
  const ignoresProofvow = /^\.proofvow\/?$/m.test(gitignore);

  const diagnostics = {
    proofvowVersion: getProofvowVersion(),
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
    trustReason,
    trustStorePath: trustMod.getTrustStorePath(),
    configError,
    ignoresProofvow,
  };

  if (opts.json) {
    console.log(JSON.stringify(diagnostics, null, 2));
  } else {
    console.log('\nPROOFVOW DOCTOR');
    console.log('='.repeat(64));
    console.log(`[${diagnostics.nodeSupported ? 'OK' : 'WARN'}] Node.js         : v${diagnostics.nodeVersion} (requires >= 22)`);
    console.log(`[${gitAvailable ? 'OK' : 'FAIL'}] Git binary      : ${gitAvailable ? 'available' : 'not found on PATH'}`);
    console.log(`[${git.isGitRepo ? 'OK' : 'WARN'}] Git repository  : ${git.isGitRepo ? git.repoRoot : 'not a Git repo'}`);
    console.log(`[OK] Project         : ${project.projectType} (${project.packageManager})`);
    console.log(`[${project.hasNodeModules || !project.hasPackageJson ? 'OK' : 'WARN'}] Dependencies    : ${project.hasNodeModules ? 'node_modules present' : 'node_modules missing'}`);
    console.log(`[OK] Discovered      : ${discoveredChecks.length} check command(s)`);
    console.log(`[${configStatus === 'invalid' ? 'FAIL' : 'OK'}] Configuration   : ${configStatus}`);
    console.log(`[${configTrusted ? 'OK' : 'INFO'}] User Trust      : ${configTrusted ? 'approved in user-local store' : 'not yet approved (run "proofvow trust")'}`);
    if (configError) {
      console.log(`       ${configError}`);
    }
    console.log(`[${ignoresProofvow ? 'OK' : 'INFO'}] .gitignore      : ${ignoresProofvow ? '.proofvow/ is ignored' : '.proofvow/ not listed in .gitignore'}`);
    console.log('');
  }

  return configStatus === 'invalid' ? EXIT_CODES.CONFIG_ERROR : EXIT_CODES.SUCCESS;
}

export function createCliProgram(): Command {
  const program = new Command();

  program
    .name('proofvow')
    .description('Independent local-first CLI verification layer for AI-assisted and human development. Trust the evidence, not the agent.')
    .version(getProofvowVersion(), '-v, --version', 'Display ProofVow version')
    .option('--plain', 'Plain-text, screen-reader-friendly output without colors or spinners')
    .action(async (opts: { plain?: boolean }) => {
      process.exitCode = await handleHomeCommand(opts);
    });

  program
    .command('init')
    .description('Initialize .proofvow.yml in the current repository')
    .option('-f, --force', 'Overwrite existing .proofvow.yml')
    .option('--trust', 'Approve discovered commands in your user-local trust store')
    .option('-y, --yes', 'Accept default non-interactive prompts (e.g. .gitignore update)')
    .action(async (opts) => {
      process.exitCode = await handleInitCommand(opts);
    });

  program
    .command('trust')
    .description('Approve the current repository execution configuration in your user-local trust store')
    .action(async () => {
      process.exitCode = await handleTrustCommand(false);
    });

  program
    .command('untrust')
    .description('Revoke user-local trust approval for the current repository')
    .action(async () => {
      process.exitCode = await handleTrustCommand(true);
    });

  program
    .command('check')
    .description('Run independent verification checks, tamper/risk analysis, security scan, and policy evaluation')
    .option('--staged', 'Verify exact staged Git index snapshot')
    .option('--all', 'Run full verification across the repository')
    .option('--base <ref>', 'Diff changes against a base Git ref (e.g. main)')
    .option('--affected', 'In monorepos, run checks scoped to affected workspace packages only')
    .option('--json', 'Output machine-readable JSON evidence report')
    .option('--format <format>', 'Output format: text, json, markdown, html, or sarif', 'text')
    .option('--out <file>', 'Write formatted report to a file path')
    .option('--dry-run', 'Preview planned checks, risks, and security findings without executing commands')
    .option('--trust', 'Explicitly approve executing discovered project commands for this run')
    .option('--allow-policy-change', 'Acknowledge and allow modified .proofvow.yml / CI / script tamper findings')
    .option('--parallel', 'Execute independent verification checks in parallel')
    .option('--timeout <seconds>', 'Override per-check command timeout in seconds')
    .option('--plain', 'Plain-text output without colors or spinners')
    .option('-q, --quiet', 'Single-line compact summary output')
    .action(async (opts) => {
      process.exitCode = await handleCheckCommand(opts);
    });

  const hookCmd = program
    .command('hook')
    .description('Manage optional local Git hooks for ProofVow');

  hookCmd
    .command('install')
    .description('Install a non-destructive pre-commit hook (.git/hooks/pre-commit)')
    .option('-f, --force', 'Overwrite an existing non-ProofVow pre-commit hook')
    .action(async (opts: { force?: boolean }) => {
      const [{ inspectGitRepository }, { installPreCommitHook }] = await Promise.all([
        import('../git/git-client.js'),
        import('../git/hooks.js'),
      ]);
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
    .description('Remove the ProofVow-managed pre-commit hook')
    .action(async () => {
      const [{ inspectGitRepository }, { uninstallPreCommitHook }] = await Promise.all([
        import('../git/git-client.js'),
        import('../git/hooks.js'),
      ]);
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
    .description('Generate a least-privilege GitHub Actions PR verification workflow (.github/workflows/proofvow.yml)')
    .option('-f, --force', 'Overwrite existing workflow file')
    .option('--branch <name>', 'Target branch for pull_request trigger (defaults to current branch or main)')
    .action(async (opts) => {
      process.exitCode = await handleCiInitCommand(opts);
    });

  program
    .command('status')
    .description('Show repository state, detected project type, trust status, and latest verification result')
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
    .option('--allow-remote-ai', 'Explicitly allow non-loopback AI endpoint configured in user settings')
    .option('--json', 'Output JSON')
    .option('--plain', 'Plain-text output')
    .action(async (id: string | undefined, opts) => {
      process.exitCode = await handleExplainCommand(id, opts);
    });

  program
    .command('config')
    .description('Validate and display the resolved ProofVow configuration')
    .option('--json', 'Output JSON')
    .action(async (opts) => {
      process.exitCode = await handleConfigCommand(opts);
    });

  program
    .command('doctor')
    .description('Check local environment, Git state, tooling, trust store, and configuration health')
    .option('--json', 'Output JSON')
    .action(async (opts) => {
      process.exitCode = await handleDoctorCommand(opts);
    });

  const teamsCmd = program
    .command('teams')
    .description('Optional ProofVow Teams integration (never required for free local CLI use)');

  teamsCmd
    .command('login')
    .description('Authenticate with a scoped ProofVow Teams API credential (stored outside the repo)')
    .option('--token <token>', 'Scoped API credential (or set PROOFVOW_TEAMS_TOKEN)')
    .option('--endpoint <url>', 'Teams API endpoint (HTTPS or localhost dev URL)')
    .option('--json', 'Output JSON')
    .action(async (opts) => {
      const { handleTeamsLogin } = await import('../teams/commands.js');
      process.exitCode = await handleTeamsLogin(opts);
    });

  teamsCmd
    .command('status')
    .description('Show ProofVow Teams authentication and repository connection status')
    .option('--json', 'Output JSON')
    .action(async (opts) => {
      const { handleTeamsStatus } = await import('../teams/commands.js');
      process.exitCode = await handleTeamsStatus(opts);
    });

  teamsCmd
    .command('logout')
    .description('Remove saved ProofVow Teams API credentials from user-local config')
    .action(async () => {
      const { handleTeamsLogout } = await import('../teams/commands.js');
      process.exitCode = await handleTeamsLogout();
    });

  teamsCmd
    .command('connect')
    .description('Bind the current repository to a registered ProofVow Teams repository ID')
    .option('--repo <repoId>', 'Registered Teams repository ID or owner/repo')
    .option('--json', 'Output JSON')
    .action(async (opts) => {
      const { handleTeamsConnect } = await import('../teams/commands.js');
      process.exitCode = await handleTeamsConnect(opts);
    });

  teamsCmd
    .command('upload [reportId]')
    .description('Explicitly upload a saved verification report (metadata only, no source code)')
    .option('--repo <repoId>', 'Override connected Teams repository ID')
    .option('--developer <label>', 'Developer display label for the uploaded run')
    .option('--json', 'Output JSON')
    .action(async (reportId: string | undefined, opts) => {
      const { handleTeamsUpload } = await import('../teams/commands.js');
      process.exitCode = await handleTeamsUpload(reportId, opts);
    });

  return program;
}

const program = createCliProgram();
program.parseAsync(process.argv).catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = EXIT_CODES.RUNTIME_ERROR;
});
