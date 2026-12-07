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
    summary: 'What ProofVow is, why it exists, and its core guarantees.',
    paragraphs: [
      'ProofVow is a local-first, open-source command-line verification tool for code changes produced by AI coding agents and human developers. It is not an AI coding assistant—it is an independent verification layer.',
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
    summary: 'Build ProofVow 0.1.0-beta.1 from source today; global npm package is not yet published.',
    callout: {
      label: 'Development Beta & Legacy Proofrail Warning',
      text: 'ProofVow 0.1.0-beta.1 is a development beta awaiting independent security review and is NOT yet published on npm. Do not install legacy "proofrail" npm packages (0.1.0-beta.1 / 0.1.0-beta.2), which contain known security and verification-integrity limitations resolved in ProofVow.',
    },
    paragraphs: [
      'ProofVow requires Node.js 22 or newer and Git (optional—non-Git directories degrade gracefully with limited change detection). Legacy .proofrail.yml files are automatically read with a migration notice.',
    ],
    codeBlocks: [
      {
        title: 'Build and link from source (available now)',
        code: `git clone https://github.com/bowling220/proofvow.git
cd proofvow
npm install
npm run build
npm test
npm link
proofvow --version`,
      },
      {
        title: 'Planned global npm installation (NOT yet published)',
        code: `# Not yet published on npm — awaits independent security review
npm install -g proofvow@beta
cd your-project
proofvow init
proofvow trust
proofvow check`,
      },
    ],
  },
  {
    id: 'quick-start',
    title: 'Quick Start',
    summary: 'Initialize configuration, preview a dry run, approve trust, and run your first verification.',
    paragraphs: [
      'Start by initializing .proofvow.yml in your repository, running a non-destructive dry run to see what ProofVow discovers, and then approving execution in your out-of-repo user trust store.',
    ],
    codeBlocks: [
      {
        title: 'First verification workflow',
        code: `# 1. Generate .proofvow.yml (and optionally add .proofvow/ to .gitignore)
proofvow init

# 2. Preview discovered checks, risks, and security heuristics without running commands
proofvow check --dry-run

# 3. Approve discovered commands in ~/.config/proofvow/trust.json (out-of-repo)
proofvow trust

# 4. Execute verification and inspect the saved report
proofvow check
proofvow report
proofvow explain`,
      },
    ],
  },
  {
    id: 'cli-commands',
    title: 'CLI Commands',
    summary: 'Complete reference of implemented ProofVow CLI commands, flags, and exit codes.',
    paragraphs: [
      'Every command below is implemented in src/cli/index.ts and works in both interactive terminals and non-interactive CI environments.',
    ],
    codeBlocks: [
      {
        title: 'Implemented CLI commands (0.1.0-beta.1)',
        code: `proofvow                              # Interactive home screen + 60s quick start
proofvow init                         # Guided setup (.proofvow.yml + .gitignore)
proofvow trust                        # Approve repository commands in user-local trust store
proofvow untrust                      # Revoke repository trust approval
proofvow ci init                      # Generate least-privilege GitHub Actions PR workflow
proofvow check                        # Verify working-tree changes
proofvow check --staged               # Verify exact Git index snapshot (staged changes only)
proofvow check --all                  # Full repository verification
proofvow check --base main            # Diff against a base Git ref
proofvow check --json                 # Machine-readable JSON evidence output
proofvow check --format markdown      # Export Markdown (or html / sarif) report
proofvow check --dry-run              # Preview plan without executing commands
proofvow check --trust                # One-time approval for executing discovered commands
proofvow check --parallel             # Run independent checks in parallel
proofvow check --timeout 120          # Override per-check timeout (seconds)
proofvow status                       # Show repo, branch, project type, and last run
proofvow history                      # List saved runs (--limit, --compare, --json)
proofvow report [id] --format html    # Inspect or export saved report (--out <file>)
proofvow explain [id]                 # Deterministic explanation (--ai for local Ollama)
proofvow config                       # Validate and display resolved .proofvow.yml
proofvow doctor                       # Diagnose Node.js, Git, tooling, and config health
proofvow --help / --version           # Help and version`,
      },
    ],
    bullets: [
      'Exit 0 — Verification passed (or dry run completed).',
      'Exit 1 — One or more verification checks failed or timed out.',
      'Exit 2 — Invalid or unreadable .proofvow.yml configuration.',
      'Exit 3 — Blocking project policy violation.',
      'Exit 4 — Blocking security finding detected.',
      'Exit 5 — Untrusted project execution blocked (run proofvow trust or pass --trust).',
      'Exit 6 — Unexpected runtime error. Exit 130 — Cancelled via SIGINT.',
      'Exit 7 — Incomplete verification (critical checks skipped or unavailable).',
      'Exit 8 — Blocking tamper finding detected (scripts, configs, CI, or tests weakened).',
    ],
  },
  {
    id: 'configuration',
    title: 'Configuration',
    summary: 'Zod-validated .proofvow.yml schema and options.',
    paragraphs: [
      'ProofVow reads .proofvow.yml (with backward-compatible fallback to .proofrail.yml) from the repository root and validates it with Zod (src/policies/config.ts). Malformed configurations fail fast with exit code 2 and clear field-level error messages.',
    ],
    codeBlocks: [
      {
        title: '.proofvow.yml example',
        code: `version: 1
# Execution trust is managed out-of-repo via \`proofvow trust\` (in-repo trusted: true is ignored)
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
  - ".proofvow/**"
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
  provider: none # or "ollama" (loopback-only by default)`,
      },
    ],
  },
  {
    id: 'verification-engine',
    title: 'Verification Engine',
    summary: 'How ProofVow discovers and safely executes project checks.',
    paragraphs: [
      'ProofVow uses a modular LanguageAdapter architecture. JavaScript/TypeScript (JsTsAdapter) is fully supported across npm, pnpm, yarn, bun, and monorepo workspaces. Experimental adapters for Python (pytest, mypy, ruff, flake8), Go (go test, go vet, go build, golangci-lint), and Rust (cargo test, cargo check, cargo clippy, cargo fmt, cargo build) are included in 0.1.0-beta.1.',
      'Before executing any project command, ProofVow enforces an out-of-repo trust gate. Subprocesses run with shell: false whenever possible (resolving npm-cli.js directly via Node.js on Windows) and a minimal allowlisted environment to prevent unsafe shell interpolation and credential leakage.',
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
    summary: 'Enforce path-specific verification requirements in .proofvow.yml.',
    paragraphs: [
      'Policies map glob patterns (matched against POSIX-normalized paths) to required checks such as tests, typecheck, lint, build, format, or custom check names.',
      'A policy requirement is satisfied ONLY when a matching check actually executed and exited with code 0. Skipped, unavailable, timed-out, or failed checks always trigger a policy violation.',
    ],
  },
  {
    id: 'security',
    title: 'Security & Threat Model',
    summary: 'Out-of-repo trust store, env sanitization, symlink guards, tamper detection, and honest boundaries.',
    callout: {
      label: 'Honest Threat Model',
      text: 'ProofVow hardens against repository-level tampering, but does NOT provide kernel/network sandboxing or cryptographically tamper-proof local reports under a compromised same-user OS account.',
    },
    paragraphs: [
      'Execution trust is stored outside the repository in ~/.config/proofvow/trust.json pinned to canonical paths and command/config hashes—trusted: true inside .proofvow.yml is ignored. Child processes run with shell: false and a minimal allowlisted environment (stripping AWS_*, GITHUB_*, NPM_*, *_TOKEN, *_SECRET, *_KEY).',
      'Symlinks escaping the repo root are rejected via fs.realpathSync, --staged verifies an exact git checkout-index snapshot, and tamper detection compares scripts, configs, CI workflows, and tests against the Git baseline (exiting with code 8 on blocking tamper findings).',
    ],
  },
  {
    id: 'evidence-reports',
    title: 'Evidence Reports',
    summary: 'Machine-readable JSON reports, SHA-256 drift fingerprints, and local history.',
    paragraphs: [
      'Each verification run generates a schema-versioned (1.0.0) JSON report saved atomically under .proofvow/reports/ with no external database required.',
      'Reports include a SHA-256 working-tree fingerprint (HEAD commit + sorted changed files and content hashes) so proofvow status and proofvow history can detect whether files changed after verification. Unsigned local reports are explicitly documented as drift-detecting, not tamper-proof.',
    ],
    bullets: [
      'Compare the last two runs with proofvow history --compare.',
      'Track recurring failures across local history.',
      'Corrupt or unreadable report files are skipped gracefully with a warning.',
      'Configurable retentionLimit automatically prunes oldest reports.',
    ],
  },
  {
    id: 'troubleshooting',
    title: 'Troubleshooting',
    summary: 'Common issues and how to diagnose them with proofvow doctor.',
    paragraphs: [
      'Run proofvow doctor first to inspect Node.js version, Git availability, detected project type, node_modules presence, configuration validity, and .gitignore status.',
    ],
    bullets: [
      'Exit code 5 (Untrusted execution): Review your repository scripts, then run proofvow trust or pass --trust.',
      'Exit code 2 (Config error): Run proofvow config to see exact Zod validation errors.',
      'Missing dependencies warning: ProofVow never runs npm install automatically—install dependencies manually before verifying.',
      'Local Ollama unreachable: proofvow explain --ai automatically falls back to the deterministic local explainer.',
    ],
  },
  {
    id: 'contributing',
    title: 'Contributing',
    summary: 'How to contribute code, language adapters, tests, or documentation.',
    paragraphs: [
      'ProofVow is an open-source project built for long-term maintainability. All pull requests must pass type checking, ESLint, unit/integration tests, and the production build.',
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
