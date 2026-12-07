export interface DocSection {
  id: string;
  title: string;
  summary: string;
  paragraphs: string[];
  codeBlocks?: Array<{ title: string; code: string }>;
  bullets?: string[];
  callout?: { label: string; text: string };
}

export const DOC_SECTIONS: DocSection[] = [
  {
    id: 'introduction',
    title: 'Introduction',
    summary: 'What Proofrail is, why it exists, and its core guarantees.',
    paragraphs: [
      'Proofrail is a local-first, open-source command-line verification tool for code changes produced by AI coding agents and human developers. It is not an AI coding assistant—it is an independent verification layer.',
      'All core capabilities run locally on Node.js 22+ with zero paid APIs, zero mandatory cloud services, and zero telemetry.',
    ],
    bullets: [
      'Captures real process exit codes, execution durations, stdout, and stderr.',
      'Never fabricates verification results or marks skipped/unavailable checks as passed.',
      'Clearly separates factual command outcomes from heuristic risk and security findings.',
      'Supports Windows, macOS, and Linux, including NO_COLOR, non-TTY, and --plain output.',
    ],
  },
  {
    id: 'installation',
    title: 'Installation',
    summary: 'Install Proofrail 0.1.0-beta.1 globally from npm or build locally from source.',
    callout: {
      label: 'Public Beta Live on npm',
      text: 'Proofrail 0.1.0-beta.1 is live on npm (https://www.npmjs.com/package/proofrail). Install globally with "npm install -g proofrail@beta" or try it without installing via "npx proofrail@beta --help".',
    },
    paragraphs: [
      'Proofrail requires Node.js 22 or newer and Git (optional—non-Git directories are handled gracefully with limited change detection).',
    ],
    codeBlocks: [
      {
        title: 'Global npm installation (live now)',
        code: `npm install -g proofrail@beta
proofrail --version
cd your-project
proofrail init
proofrail check --trust`,
      },
      {
        title: 'Run without installing (npx)',
        code: `npx proofrail@beta --help
npx proofrail@beta check --dry-run`,
      },
      {
        title: 'Update or uninstall',
        code: `npm update -g proofrail
npm uninstall -g proofrail`,
      },
      {
        title: 'Local development installation (contributors)',
        code: `git clone https://github.com/bowling220/proofrail.git
cd proofrail
npm install
npm run build
npm test
npm link`,
      },
    ],
  },
  {
    id: 'quick-start',
    title: 'Quick Start',
    summary: 'Initialize configuration, preview a dry run, and run your first verification.',
    paragraphs: [
      'Start by initializing .proofrail.yml in your repository, running a non-destructive dry run to see what Proofrail discovers, and then executing checks with explicit trust approval.',
    ],
    codeBlocks: [
      {
        title: 'First verification workflow',
        code: `# 1. Generate .proofrail.yml (and optionally add .proofrail/ to .gitignore)
proofrail init

# 2. Preview discovered checks, risks, and security heuristics without running commands
proofrail check --dry-run

# 3. Execute verification with explicit trust approval
proofrail check --trust

# 4. Inspect the saved report and deterministic explanation
proofrail report
proofrail explain`,
      },
    ],
  },
  {
    id: 'cli-commands',
    title: 'CLI Commands',
    summary: 'Complete reference of implemented Phase 1 commands, flags, and exit codes.',
    paragraphs: [
      'Every command below is implemented in src/cli/index.ts and works in both interactive terminals and non-interactive CI environments.',
    ],
    codeBlocks: [
      {
        title: 'Implemented CLI commands (0.1.0-beta.1)',
        code: `proofrail                             # Interactive home screen + 60s quick start
proofrail init                        # Guided setup (.proofrail.yml + .gitignore)
proofrail ci init                     # Generate least-privilege GitHub Actions PR workflow
proofrail check                       # Verify working-tree changes
proofrail check --staged              # Verify staged changes only
proofrail check --all                 # Full repository verification
proofrail check --base main           # Diff against a base Git ref
proofrail check --json                # Machine-readable JSON evidence output
proofrail check --format markdown     # Export Markdown (or html) report
proofrail check --dry-run             # Preview plan without executing commands
proofrail check --trust               # Approve executing discovered project commands
proofrail check --parallel            # Run independent checks in parallel
proofrail check --timeout 120         # Override per-check timeout (seconds)
proofrail status                      # Show repo, branch, project type, and last run
proofrail history                     # List saved runs (--limit, --compare, --json)
proofrail report [id] --format html   # Inspect or export saved report (--out <file>)
proofrail explain [id]                # Deterministic explanation (--ai for local Ollama)
proofrail config                      # Validate and display resolved .proofrail.yml
proofrail doctor                      # Diagnose Node.js, Git, tooling, and config health
proofrail --help / --version          # Help and version`,
      },
    ],
    bullets: [
      'Exit 0 — Verification passed (or dry run completed).',
      'Exit 1 — One or more verification checks failed or timed out.',
      'Exit 2 — Invalid or unreadable .proofrail.yml configuration.',
      'Exit 3 — Blocking project policy violation.',
      'Exit 4 — Blocking security finding detected.',
      'Exit 5 — Untrusted project execution blocked (requires --trust or trusted: true).',
      'Exit 6 — Unexpected runtime error. Exit 130 — Cancelled via SIGINT.',
    ],
  },
  {
    id: 'configuration',
    title: 'Configuration',
    summary: 'Zod-validated .proofrail.yml schema and options.',
    paragraphs: [
      'Proofrail reads .proofrail.yml from the repository root and validates it with Zod (src/policies/config.ts). Malformed configurations fail fast with exit code 2 and clear field-level error messages.',
    ],
    codeBlocks: [
      {
        title: '.proofrail.yml example',
        code: `version: 1
trusted: false
verification:
  tests: true
  typecheck: true
  lint: true
  build: true
  format: false
execution:
  timeout: 300
  parallel: false
  maxConcurrency: 4
ignore:
  - ".proofrail/**"
  - "dist/**"
  - "node_modules/**"
policies:
  - name: Authentication changes
    paths:
      - "src/auth/**"
    require:
      - tests
      - typecheck
    severity: high
security:
  detectSecrets: true
  redactSecrets: true
  failOnSeverity: high
  allowlistPaths: []
  allowlistPatterns: []
thresholds:
  failOnPolicySeverity: medium
reports:
  format: json
  saveHistory: true
  retentionLimit: 50
ai:
  provider: none # or "ollama" for local advisory explanations`,
      },
    ],
  },
  {
    id: 'verification-engine',
    title: 'Verification Engine',
    summary: 'How Proofrail discovers and safely executes project checks.',
    paragraphs: [
      'Proofrail uses a modular LanguageAdapter architecture. JavaScript/TypeScript (JsTsAdapter) is fully supported across npm, pnpm, yarn, bun, and monorepo workspaces. Experimental adapters for Python (pytest, mypy, ruff, flake8), Go (go test, go vet, go build, golangci-lint), and Rust (cargo test, cargo check, cargo clippy, cargo fmt, cargo build) are included in 0.1.0-beta.1.',
      'Before executing any project command, Proofrail enforces an explicit trust gate. Subprocesses run with shell: false whenever possible (resolving npm-cli.js directly via Node.js on Windows) to prevent unsafe shell interpolation.',
    ],
    bullets: [
      'Deduplicates identical commands before execution.',
      'Distinguishes passed, failed, skipped, unavailable, timed_out, and cancelled.',
      'Terminates timed-out or cancelled process trees cleanly across Windows and POSIX.',
      'Never automatically installs dependencies or modifies repository source files.',
    ],
  },
  {
    id: 'project-policies',
    title: 'Project Policies',
    summary: 'Enforce path-specific verification requirements in .proofrail.yml.',
    paragraphs: [
      'Policies map glob patterns (matched against POSIX-normalized paths) to required checks such as tests, typecheck, lint, build, format, or custom check names.',
      'A policy requirement is satisfied ONLY when a matching check actually executed and exited with code 0. Skipped, unavailable, timed-out, or failed checks always trigger a policy violation.',
    ],
  },
  {
    id: 'security',
    title: 'Security',
    summary: 'Lightweight local heuristics, secret redaction, and explicit trust boundaries.',
    callout: {
      label: 'Honest Scope',
      text: 'Built-in security checks are lightweight local heuristics, not a complete security audit or commercial vulnerability database.',
    },
    paragraphs: [
      'Proofrail scans changed files for common credential patterns (AWS keys, GitHub tokens, Stripe keys, Slack tokens, private keys, generic secret assignments), accidentally committed .env files, suspicious package.json lifecycle scripts, and unsafe code patterns (e.g., disabled TLS verification, eval, shell: true).',
      'Detected secrets are redacted from terminal output, captured command logs, and saved JSON reports when redactSecrets is enabled.',
    ],
  },
  {
    id: 'evidence-reports',
    title: 'Evidence Reports',
    summary: 'Machine-readable JSON reports, SHA-256 drift fingerprints, and local history.',
    paragraphs: [
      'Each verification run generates a schema-versioned (1.0.0) JSON report saved atomically under .proofrail/reports/ with no external database required.',
      'Reports include a SHA-256 working-tree fingerprint (HEAD commit + sorted changed files and content hashes) so proofrail status and proofrail history can detect whether files changed after verification. Unsigned local reports are explicitly documented as drift-detecting, not tamper-proof.',
    ],
    bullets: [
      'Compare the last two runs with proofrail history --compare.',
      'Track recurring failures across local history.',
      'Corrupt or unreadable report files are skipped gracefully with a warning.',
      'Configurable retentionLimit automatically prunes oldest reports.',
    ],
  },
  {
    id: 'troubleshooting',
    title: 'Troubleshooting',
    summary: 'Common issues and how to diagnose them with proofrail doctor.',
    paragraphs: [
      'Run proofrail doctor first to inspect Node.js version, Git availability, detected project type, node_modules presence, configuration validity, and .gitignore status.',
    ],
    bullets: [
      'Exit code 5 (Untrusted execution): Review your repository scripts, then pass --trust or set trusted: true in .proofrail.yml.',
      'Exit code 2 (Config error): Run proofrail config to see exact Zod validation errors.',
      'Missing dependencies warning: Proofrail never runs npm install automatically—install dependencies manually before verifying.',
      'Local Ollama unreachable: proofrail explain --ai automatically falls back to the deterministic local explainer.',
    ],
  },
  {
    id: 'contributing',
    title: 'Contributing',
    summary: 'How to contribute code, language adapters, tests, or documentation.',
    paragraphs: [
      'Proofrail is an open-source project built for long-term maintainability. All pull requests must pass type checking, ESLint, unit/integration tests, and the production build.',
    ],
    codeBlocks: [
      {
        title: 'Contributor verification commands',
        code: `npm run typecheck
npm run lint
npm test
npm run build`,
      },
    ],
    bullets: [
      'Great starter tasks: Python, Rust, and Go LanguageAdapters, SARIF report export, monorepo targeted execution, and Git hook helpers.',
      'See CONTRIBUTING.md and AGENTS.md in the repository for coding conventions and security rules.',
    ],
  },
];

export function filterDocSections(query: string): DocSection[] {
  const q = query.trim().toLowerCase();
  if (!q) return DOC_SECTIONS;

  return DOC_SECTIONS.filter((section) => {
    const haystack = [
      section.title,
      section.summary,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.codeBlocks?.map((b) => `${b.title} ${b.code}`) ?? []),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}
