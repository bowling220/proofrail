import { SITE } from '../config/site';
import type { TerminalLine, TerminalScenario } from './scenarios';

export interface CommandEvaluation {
  clear?: boolean;
  lines: TerminalLine[];
}

export const SUGGESTED_COMMANDS = [
  'proofrail check',
  'proofrail check --all',
  'proofrail ci init',
  'proofrail status',
  'proofrail explain',
  'proofrail report',
  'proofrail history',
  'proofrail doctor',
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

  const lower = input.toLowerCase();

  if (lower === 'clear') {
    return { clear: true, lines: [] };
  }

  if (lower === 'help') {
    return {
      lines: [
        { text: 'Proofrail Interactive Terminal Simulation — Available Commands:', tone: 'info' },
        { text: '  proofrail                 Show interactive home summary', tone: 'default' },
        { text: '  proofrail init            Preview .proofrail.yml initialization', tone: 'default' },
        { text: '  proofrail check           Verify changed files in active scenario', tone: 'default' },
        { text: '  proofrail check --all     Run full repository verification', tone: 'default' },
        { text: '  proofrail check --dry-run Preview plan without running commands', tone: 'default' },
        { text: '  proofrail check --json    Output simulated JSON evidence report', tone: 'default' },
        { text: '  proofrail status          Show repo, branch, and trust status', tone: 'default' },
        { text: '  proofrail history         View saved local verification history', tone: 'default' },
        { text: '  proofrail report          Inspect latest evidence report JSON', tone: 'default' },
        { text: '  proofrail explain         Deterministic explanation & next steps', tone: 'default' },
        { text: '  proofrail doctor          Check local environment health', tone: 'default' },
        { text: '  proofrail --version       Display CLI version', tone: 'default' },
        { text: '  clear                     Clear terminal output', tone: 'default' },
      ],
    };
  }

  if (lower === 'proofrail --version' || lower === 'proofrail -v') {
    return {
      lines: [{ text: `${SITE.version} (simulated browser demo)`, tone: 'info' }],
    };
  }

  if (lower === 'proofrail' || lower === 'proofrail status') {
    return {
      lines: [
        { text: `PROOFRAIL v${SITE.version}  —  Trust the evidence, not the agent.`, tone: 'info' },
        { text: '------------------------------------------------------------', tone: 'muted' },
        { text: `Repository    : ${scenario.repoName} (simulated)`, tone: 'default' },
        { text: `Git branch    : ${scenario.branch} (${scenario.commit})`, tone: 'default' },
        { text: `Project type  : ${scenario.projectType}`, tone: 'default' },
        { text: `Changes       : ${scenario.changedFilesCount} file(s)`, tone: 'default' },
        { text: 'Configuration : .proofrail.yml found [TRUSTED]', tone: 'pass' },
        { text: `Last run      : [${scenario.summaryStatus}]`, tone: scenario.exitCode === 0 ? 'pass' : 'fail' },
      ],
    };
  }

  if (lower === 'proofrail init') {
    return {
      lines: [
        { text: `Created ${scenario.repoName}/.proofrail.yml (simulated)`, tone: 'pass', delayMs: 80 },
        { text: 'Updated .gitignore to exclude .proofrail/ local reports', tone: 'muted', delayMs: 80 },
        { text: 'Tip: Review discovered scripts and set trusted: true or pass --trust.', tone: 'info', delayMs: 60 },
      ],
    };
  }

  if (lower === 'proofrail ci init') {
    return {
      lines: [
        { text: `Created GitHub Actions workflow: ${scenario.repoName}/.github/workflows/proofrail.yml (simulated)`, tone: 'pass', delayMs: 80 },
        { text: 'Security note: Uses least-privilege "contents: read" and "pull_request" trigger.', tone: 'info', delayMs: 70 },
        { text: 'Uploads .proofrail/reports/ and Markdown summary as workflow artifacts.', tone: 'muted', delayMs: 60 },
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
        { text: 'PROOFRAIL DOCTOR (simulated)', tone: 'info' },
        { text: '[OK] Node.js         : v22.14.0 (requires >= 22)', tone: 'pass' },
        { text: '[OK] Git binary      : available', tone: 'pass' },
        { text: `[OK] Git repository  : ${scenario.repoName} (${scenario.branch})`, tone: 'pass' },
        { text: `[OK] Project         : ${scenario.projectType}`, tone: 'pass' },
        { text: '[OK] Configuration   : valid (.proofrail.yml)', tone: 'pass' },
        { text: '[OK] .gitignore      : .proofrail/ is ignored', tone: 'pass' },
      ],
    };
  }

  return {
    lines: [
      {
        text: `Command not supported in browser simulation: "${input}". Type "help" to list supported Proofrail commands.`,
        tone: 'warn',
      },
    ],
  };
}
