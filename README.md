# Proofrail

**AI writes the code. We verify it.**  
*Trust the evidence, not the agent.*

Proofrail is an independent, local-first, open-source command-line tool that verifies code changes written by AI coding agents (Gemini CLI, Codex, Claude Code, Cursor, GitHub Copilot, OpenCode) and human developers.

- **Website:** https://bowling220.github.io/proofrail/
- **Repository:** https://github.com/bowling220/proofrail
- **npm Package:** https://www.npmjs.com/package/proofrail
- **Current Version:** `0.1.0-beta.2` (Public Beta)

## Key Capabilities

- **Independent verification engine** — Runs real tests, type checks, lint checks, format checks, builds, and custom commands with actual exit codes, timeouts, cancellation, and explicit trust approval.
- **Multi-language adapters** — First-class **JavaScript/TypeScript** (`npm`, `pnpm`, `yarn`, `bun`, monorepo workspaces) plus experimental **Python**, **Go**, and **Rust** adapters.
- **Git & workspace intelligence** — Detects staged, unstaged, untracked, and base-branch diffs, affected monorepo workspaces, and heuristically related tests.
- **Deterministic change-risk analysis** — Flags sensitive changes across 13 categories (auth, authorization, migrations, payments, env files, dependencies, APIs, infra, CI/CD, deleted tests, disabled checks, large diffs, destructive ops) completely offline.
- **Lightweight local security checks** — Detects potential hardcoded secrets, committed `.env` files, suspicious lifecycle scripts, and unsafe code patterns, redacting secrets from terminal output and reports.
- **Project policies (`.proofrail.yml`)** — Zod-validated YAML policies tying sensitive paths to required checks.
- **Evidence reports & local history** — Saves SHA-256-fingerprinted JSON reports under `.proofrail/reports/` and exports Terminal, JSON, Markdown, and self-contained HTML reports.
- **GitHub Actions PR gate** — Generate a least-privilege `.github/workflows/proofrail.yml` with `proofrail ci init`.
- **Zero telemetry, zero required AI, zero paid APIs** — Runs 100% locally on Node.js 22+ (Windows, macOS, Linux).

## Installation

### Global npm Install (Live Now)

```bash
npm install -g proofrail@beta
proofrail --version
```

Or try it immediately with `npx`:

```bash
npx proofrail@beta --help
npx proofrail@beta check --dry-run
```

### Local Development (Contributors)

```bash
git clone https://github.com/bowling220/proofrail.git
cd proofrail
npm install
npm run build
npm link
```

## 60-Second Quick Start

```bash
cd your-project
proofrail init               # Inspect project and create .proofrail.yml
proofrail check --dry-run    # Preview discovered checks and risk signals
proofrail check --trust      # Run real verification commands
proofrail report --format markdown
proofrail ci init            # Optional: generate GitHub Actions PR gate
```

## CLI Commands

| Command | Description |
| --- | --- |
| `proofrail` | Interactive home screen with quick start and repo status |
| `proofrail init` | Guided project setup and `.proofrail.yml` generation |
| `proofrail check` | Verify working-tree changes (`--staged`, `--all`, `--base <ref>`, `--affected`, `--dry-run`, `--trust`, `--quiet`, `--json`, `--format markdown\|html\|sarif`, `--out <file>`) |
| `proofrail hook install` | Install non-destructive `.git/hooks/pre-commit` hook (`uninstall` to remove) |
| `proofrail ci init` | Generate least-privilege `.github/workflows/proofrail.yml` |
| `proofrail status` | Show repository, branch, project type, config trust, and last run |
| `proofrail history` | List saved runs, staleness, recurring failures, or `--compare` |
| `proofrail report [id]` | Inspect or export evidence report (`--json`, `--format markdown\|html`, `--out <file>`) |
| `proofrail explain [id]` | Deterministic explanation of findings (optional `--ai` with local Ollama) |
| `proofrail config` | Validate and print resolved `.proofrail.yml` |
| `proofrail doctor` | Check Node.js, Git, tooling, and configuration health |

## Documentation

- [docs/AGENT_INTEGRATION.md](./docs/AGENT_INTEGRATION.md) — Reusable `AGENTS.md` template for coding agents
- [docs/GITHUB_ACTIONS.md](./docs/GITHUB_ACTIONS.md) — PR verification gate guide
- [docs/RELEASING.md](./docs/RELEASING.md) — npm Trusted Publishing & release process
- [ARCHITECTURE.md](./ARCHITECTURE.md) · [CONTRIBUTING.md](./CONTRIBUTING.md) · [SECURITY.md](./SECURITY.md) · [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)

## Honest Guarantees

- Proofrail never fabricates verification results and never counts skipped or unavailable checks as passed.
- Passing checks provide evidence of exit code `0` at verification time; they do not guarantee bug-free software.
- Built-in security checks are lightweight local heuristics, not a complete security audit.
- Unsigned local reports use SHA-256 fingerprints to detect drift and are not cryptographically tamper-proof.

## License

Proposed license: **MIT** (see [LICENSE](./LICENSE)).
