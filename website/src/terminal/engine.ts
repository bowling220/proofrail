import { SITE } from '../config/site';
import type { TerminalLine, TerminalScenario } from './scenarios';

export interface CommandEvaluation {
  clear?: boolean;
  lines: TerminalLine[];
}

export const SUGGESTED_COMMANDS = [
  'proofvow check',
  'proofvow check --all',
  'proofvow trust',
  'proofvow ci init',
  'proofvow status',
  'proofvow explain',
  'proofvow report',
  'proofvow history',
  'proofvow doctor',
  'help',
] as const;

export function evaluateTerminalCommand(
  rawInput: string,
  scenario: TerminalScenario,
): CommandEvaluation {
  const input = rawInput.trim().replace(/\s+/g, ' ');
  if (!input) {
    return { lines: [] };
  }

  // Accept both proofvow and legacy proofrail command prefixes in the demo
  const lower = input.toLowerCase().replace(/^proofvow\b/, 'proofrail');

  if (lower === 'clear') {
    return { clear: true, lines: [] };
  }

  if (lower === 'help') {
    return {
      lines: [
        { text: 'ProofVow Interactive Terminal Simulation — Available Commands:', tone: 'info' },
        { text: '  proofvow                  Show interactive home summary', tone: 'default' },
        { text: '  proofvow init             Preview .proofvow.yml initialization', tone: 'default' },
        { text: '  proofvow trust            Preview out-of-repo trust approval', tone: 'default' },
        { text: '  proofvow check            Verify changed files in active scenario', tone: 'default' },
        { text: '  proofvow check --all      Run full repository verification', tone: 'default' },
        { text: '  proofvow check --dry-run  Preview plan without running commands', tone: 'default' },
        { text: '  proofvow check --json     Output simulated JSON evidence report', tone: 'default' },
        { text: '  proofvow status           Show repo, branch, and trust status', tone: 'default' },
        { text: '  proofvow history          View saved local verification history', tone: 'default' },
        { text: '  proofvow report           Inspect latest evidence report JSON', tone: 'default' },
        { text: '  proofvow explain          Deterministic explanation & next steps', tone: 'default' },
        { text: '  proofvow doctor           Check local environment health', tone: 'default' },
        { text: '  proofvow --version        Display CLI version', tone: 'default' },
        { text: '  clear                     Clear terminal output', tone: 'default' },
      ],
    };
  }

  if (lower === 'proofrail --version' || lower === 'proofrail -v') {
    return {
      lines: [{ text: `${SITE.version}`, tone: 'info' }],
    };
  }

  if (lower === 'proofrail' || lower === 'proofrail status') {
    return {
      lines: [
        { text: `PROOFVOW v${SITE.version}  —  Trust the evidence, not the agent.`, tone: 'info' },
        { text: '------------------------------------------------------------', tone: 'muted' },
        { text: `Repository    : ${scenario.repoName}`, tone: 'default' },
        { text: `Git branch    : ${scenario.branch} (${scenario.commit})`, tone: 'default' },
        { text: `Project type  : ${scenario.projectType}`, tone: 'default' },
        { text: `Changes       : ${scenario.changedFilesCount} file(s)`, tone: 'default' },
        { text: `Last run      : [${scenario.summaryStatus}]`, tone: scenario.exitCode === 0 ? 'pass' : 'fail' },
        { text: `Reproduce     : ${scenario.reproduceCommand}`, tone: 'muted' },
      ],
    };
  }

  if (lower === 'proofrail trust') {
    return {
      lines: [
        { text: `Approved commands for ${scenario.repoName} in user-local trust store (~/.config/proofvow/trust.json).`, tone: 'pass' },
        { text: 'Note: Approval automatically invalidates if scripts, commands, or .proofvow.yml change.', tone: 'muted' },
      ],
    };
  }

  if (lower === 'proofrail init') {
    return {
      lines: [
        { text: `Created ${scenario.repoName}/.proofvow.yml (simulated)`, tone: 'pass', delayMs: 80 },
        { text: 'Updated .gitignore to exclude .proofvow/ local reports', tone: 'muted', delayMs: 80 },
        { text: 'Tip: Review discovered scripts, then run "proofvow trust" or pass --trust.', tone: 'info', delayMs: 60 },
      ],
    };
  }

  if (lower === 'proofrail ci init') {
    return {
      lines: [
        { text: `Created GitHub Actions workflow: ${scenario.repoName}/.github/workflows/proofvow.yml (simulated)`, tone: 'pass', delayMs: 80 },
        { text: 'Security note: Uses least-privilege "contents: read" and "pull_request" trigger.', tone: 'info', delayMs: 70 },
        { text: 'Uploads .proofvow/reports/ and Markdown summary as workflow artifacts.', tone: 'muted', delayMs: 60 },
      ],
    };
  }

  if (lower === 'proofrail check --dry-run') {
    return {
      lines: [
        { text: `Dry run for ${scenario.repoName} (${scenario.branch}) — no commands executed.`, tone: 'info', delayMs: 80 },
        { text: 'SKIP  TypeScript compilation (dry run)', tone: 'warn', delayMs: 70 },
        { text: 'SKIP  Automated test suite (dry run)', tone: 'warn', delayMs: 70 },
        { text: 'SKIP  Production build (dry run)', tone: 'warn', delayMs: 70 },
        { text: 'Overall Status: [DRY RUN] (exit code 0)', tone: 'pass', delayMs: 60 },
      ],
    };
  }

  if (lower === 'proofrail check --json' || lower === 'proofrail report') {
    const formatted = JSON.stringify(scenario.reportJson, null, 2).split('\n');
    return {
      lines: formatted.map((line) => ({ text: line, tone: 'default' as const })),
    };
  }

  if (
    lower === 'proofrail check' ||
    lower === 'proofrail check --all' ||
    lower === 'proofrail check --staged'
  ) {
    const prefix: TerminalLine[] =
      lower === 'proofrail check --all'
        ? [{ text: 'Scope: full repository verification (--all)', tone: 'muted', delayMs: 60 }]
        : lower === 'proofrail check --staged'
          ? [{ text: 'Scope: staged changes only (--staged)', tone: 'muted', delayMs: 60 }]
          : [];
    return {
      lines: [...prefix, ...scenario.checkLines],
    };
  }

  if (lower === 'proofrail history') {
    return {
      lines: [
        { text: 'PROOFRAIL VERIFICATION HISTORY (simulated)', tone: 'info' },
        { text: '------------------------------------------------------------', tone: 'muted' },
        ...scenario.historyLines,
      ],
    };
  }

  if (lower === 'proofrail explain') {
    return { lines: scenario.explainLines };
  }

  if (lower === 'proofrail doctor') {
    return {
      lines: [
        { text: 'PROOFVOW DOCTOR (recorded from bowling220/proofvow)', tone: 'info' },
        { text: '[OK] Node.js         : v24.11.1 (requires >= 22)', tone: 'pass' },
        { text: '[OK] Git binary      : available', tone: 'pass' },
        { text: `[OK] Git repository  : ${scenario.repoName} (${scenario.branch})`, tone: 'pass' },
        { text: `[OK] Project         : ${scenario.projectType}`, tone: 'pass' },
        { text: '[OK] Configuration   : valid (.proofvow.yml)', tone: 'pass' },
        { text: '[OK] .gitignore      : .proofvow/ is ignored', tone: 'pass' },
      ],
    };
  }

  return {
    lines: [
      {
        text: `Command not supported in browser simulation: "${input}". Type "help" to list supported ProofVow commands.`,
        tone: 'warn',
      },
    ],
  };
}
