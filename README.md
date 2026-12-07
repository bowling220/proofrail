# ProofVow

**AI writes the code. We verify it.**  
*Trust the evidence, not the agent.*

ProofVow is an independent, local-first, open-source command-line verification tool built to bring independent verification and accountability to AI-assisted software development.

- **Status:** Development beta (`0.1.0-beta.1`) — awaiting independent security review; **not yet published to npm**
- **Website:** https://bowling220.github.io/proofvow/
- **Repository:** https://github.com/bowling220/proofvow
- **Discussions:** https://github.com/bowling220/proofvow/discussions
- **Legacy `proofrail` Security Warning:** Earlier `proofrail@0.1.0-beta.1` / `0.1.0-beta.2` npm prereleases had known trust-boundary limitations (`trusted: true` in repo config, unrestricted `ai.endpoint`, lexical symlink checks, working-tree `--staged` execution). Do not run legacy `proofrail` on untrusted repositories; see [MIGRATION.md](./MIGRATION.md).

## Key Capabilities

- **Out-of-repo user trust store (`proofvow trust`)** — Repository files cannot self-authorize execution (`trusted: true` in `.proofvow.yml` is ignored). Approvals live in `~/.config/proofvow/trust.json` pinned to canonical paths and command/config hashes.
- **Exact staged snapshot verification (`--staged`)** — Materializes the exact Git index via `git checkout-index` and records pre/post SHA-256 fingerprints to detect mid-run file mutations.
- **Policy, script & test tamper detection** — Compares candidate changes against the trusted Git baseline (`HEAD` / `baseRef`) to catch modified `.proofvow.yml`, no-op/modified scripts, modified CI workflows, deleted/skipped tests, and zero-test executions (`exit 8`).
- **Fail-closed verification** — Incomplete or unavailable checks exit non-zero (`exit 7`) rather than silently passing.
- **Subprocess & AI hardening** — Pluggable `ExecutionBackend`, minimal-allowlist env sanitization, `fs.realpathSync` symlink containment, and loopback-only Ollama defaults.
- **Multi-language adapters** — Supported **JavaScript/TypeScript** (`npm`, `pnpm`, `yarn`, `bun`, monorepo `--affected`) plus experimental **Python**, **Go**, and **Rust** adapters.
- **Structured evidence** — User-local JSON history + Terminal, Markdown, self-contained HTML, and SARIF 2.1.0 exports.
- **GitHub Actions PR gate & Git hooks** — `proofvow ci init` and `proofvow hook install`.

## Installation

### Build From Source (Available Now)

```bash
git clone https://github.com/bowling220/proofvow.git
cd proofvow
npm install
npm run build
npm test
npm link
proofvow --version
```

### Planned Global npm Install (Pending Founder Publish)

```bash
npm install -g proofvow@beta
cd your-project
proofvow init
proofvow trust
proofvow check
```

## CLI Commands

| Command | Description |
| --- | --- |
| `proofvow` | Interactive home screen with 60-second quick start and repo status |
| `proofvow init` | Guided project setup (`.proofvow.yml` + `.gitignore`) |
| `proofvow trust` / `untrust` | Approve or revoke repository execution in user-local trust store |
| `proofvow check` | Verify changes (`--staged`, `--all`, `--base <ref>`, `--affected`, `--dry-run`, `--trust`, `--allow-policy-change`, `--quiet`, `--json`, `--format markdown\|html\|sarif`, `--out <file>`) |
| `proofvow ci init` | Generate least-privilege `.github/workflows/proofvow.yml` |
| `proofvow hook install` / `uninstall` | Manage local pre-commit hook (`.git/hooks/pre-commit`) |
| `proofvow status` | Show repository, project type, trust status, and last run freshness |
| `proofvow history` | List saved runs, staleness, recurring failures, or `--compare` |
| `proofvow report [id]` | Inspect or export evidence report (`--json`, `--format markdown\|html\|sarif`) |
| `proofvow explain [id]` | Deterministic explanation (`--ai` for loopback Ollama; `--allow-remote-ai` for explicit remote) |
| `proofvow config` | Validate and display resolved `.proofvow.yml` |
| `proofvow doctor` | Check Node.js, Git, tooling, trust store, and configuration health |

## Documentation

- [THREAT_MODEL.md](./THREAT_MODEL.md) · [SECURITY.md](./SECURITY.md) · [MIGRATION.md](./MIGRATION.md)
- [ARCHITECTURE.md](./ARCHITECTURE.md) · [ROADMAP.md](./ROADMAP.md) · [BUSINESS.md](./BUSINESS.md)
- [CONTRIBUTING.md](./CONTRIBUTING.md) · [AGENTS.md](./AGENTS.md) · [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)
- [docs/AGENT_INTEGRATION.md](./docs/AGENT_INTEGRATION.md) · [docs/GITHUB_ACTIONS.md](./docs/GITHUB_ACTIONS.md) · [docs/RELEASING.md](./docs/RELEASING.md)

## License

**MIT** (see [LICENSE](./LICENSE)).
