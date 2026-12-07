# Proofrail

**Trust the evidence, not the agent.**

Proofrail is an independent, local-first, open-source command-line tool that verifies code changes made by AI coding agents and human developers.

Proofrail is **not** another AI coding assistant. It is an independent verification layer that runs alongside Gemini CLI, Codex, Claude Code, Cursor, and any Git-based workflow.

## Why Proofrail?

AI coding agents and fast-moving engineering teams can claim tests passed, skip checks, or inadvertently touch sensitive code paths. Proofrail runs locally with zero required cloud services, zero required AI models, and zero telemetry:

- **Repository intelligence** — Detects Git root, branch, detached HEAD, staged/unstaged/untracked changes, line diffs, package manager (`npm`, `pnpm`, `yarn`, `bun`), workspaces, and tooling.
- **Independent verification engine** — Discovers and runs unit tests, integration tests, type checks, lint checks, format checks, builds, and custom commands with real exit codes, timeouts, cancellation, and explicit trust approval.
- **Deterministic change-risk analysis** — Flags sensitive changes (auth, authorization, migrations, payments, env files, dependencies, APIs, infrastructure, CI/CD, deleted tests, disabled checks, large diffs, destructive operations) without requiring an AI model.
- **Lightweight local security checks** — Detects potential hardcoded secrets, committed `.env` files, suspicious lifecycle scripts, and unsafe code patterns, while redacting secrets from output and reports.
- **Project policies (`.proofrail.yml`)** — Zod-validated YAML policies tying sensitive paths to required verification checks.
- **Machine-readable evidence & local history** — Saves SHA-256-fingerprinted JSON reports under `.proofrail/reports/`, tracks staleness, recurring failures, and run comparisons without any external database.
- **Accessible CLI** — Respects `NO_COLOR`, non-TTY environments, `--plain` screen-reader-friendly output, and never relies on color alone.

## Requirements

- Node.js **22+**
- Git (recommended for change detection; non-Git directories are handled gracefully)
- Windows, macOS, or Linux

## Installation

### Global install (provisional package name)

```bash
npm install -g proofrail
proofrail --version
```

### Local development

```bash
npm install
npm run build
npm test
npm link
```

## Quick Start

```bash
# 1. Initialize .proofrail.yml in your project
proofrail init

# 2. Preview what Proofrail will check without executing commands
proofrail check --dry-run

# 3. Run verification (explicitly approving project commands)
proofrail check --trust

# 4. Inspect latest report or history
proofrail report
proofrail history
proofrail explain
```

## CLI Commands

| Command | Description |
| --- | --- |
| `proofrail` | Interactive home screen (or structured status in non-TTY / `--plain` mode) |
| `proofrail init` | Generate `.proofrail.yml` and optionally add `.proofrail/` to `.gitignore` |
| `proofrail check` | Verify working-tree changes |
| `proofrail check --staged` | Verify staged changes only |
| `proofrail check --all` | Run full repository verification |
| `proofrail check --base main` | Verify changes against a base Git ref |
| `proofrail check --json` | Emit machine-readable JSON evidence report |
| `proofrail check --dry-run` | Preview planned checks, risks, and security findings without running commands |
| `proofrail status` | Show repository, branch, project type, config trust, and last run status |
| `proofrail history` | List saved runs, staleness, recurring failures, or `--compare` last two runs |
| `proofrail report [id]` | Inspect the latest or specified evidence report |
| `proofrail explain [id]` | Deterministic explanation of findings (optional `--ai` with local Ollama) |
| `proofrail config` | Validate and print resolved `.proofrail.yml` configuration |
| `proofrail doctor` | Check local Node.js, Git, project tooling, and config health |

## Exit Codes

- `0` — Verification passed (or dry run completed)
- `1` — One or more verification checks failed or timed out
- `2` — Invalid or unreadable `.proofrail.yml` configuration
- `3` — Blocking project policy violation
- `4` — Blocking security finding detected
- `5` — Untrusted project execution blocked (requires `--trust` or `trusted: true`)
- `6` — Unexpected runtime error
- `130` — Verification cancelled (`SIGINT`)

## Honest Guarantees & Limitations

- Proofrail **never fabricates verification results** and **never marks skipped or unavailable checks as passed**.
- Passing checks provide evidence that configured commands exited with code `0` at verification time; they **do not guarantee bug-free software**.
- Built-in security checks are **lightweight local heuristics**, not a complete security audit or commercial vulnerability database.
- Local `.proofrail/reports/*.json` reports include a SHA-256 working-tree fingerprint to detect drift, but unsigned local reports are **not tamper-proof**.

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [ROADMAP.md](./ROADMAP.md)
- [CONTRIBUTING.md](./CONTRIBUTING.md)
- [BUSINESS.md](./BUSINESS.md)
- [SECURITY.md](./SECURITY.md)
- [AGENTS.md](./AGENTS.md)
- [docs/DEPENDENCIES.md](./docs/DEPENDENCIES.md)
- [CHANGELOG.md](./CHANGELOG.md)

## License

Proposed license: **MIT** (see [LICENSE](./LICENSE)). Final licensing is subject to founder confirmation prior to public release.
