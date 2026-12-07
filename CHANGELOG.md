# Changelog

All notable changes to Proofrail will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0-beta.2] - SARIF 2.1.0, Git Pre-Commit Hooks, Monorepo `--affected` & `--quiet`

### Added
- **SARIF 2.1.0 export (`--format sarif`)**: Export security findings, risk findings, policy violations, and failed checks as valid SARIF 2.1.0 JSON for GitHub Code Scanning and IDE integrations.
- **Git pre-commit hook helper (`proofrail hook install` / `proofrail hook uninstall`)**: Safely installs a Proofrail-managed `.git/hooks/pre-commit` hook running `proofrail check --staged --trust --quiet` without clobbering existing user hooks.
- **Monorepo workspace-scoped checks (`proofrail check --affected`)**: Detects affected workspace packages and executes only the checks inside changed workspaces.
- **Single-line compact output (`proofrail check --quiet`)**: Crisp one-line status verdict ideal for Git hooks and AI coding agents.

## [0.1.0-beta.1] - Phase 2 Public Beta Preparation

### Added
- **Multi-language adapters (experimental)**: Added modular `PythonAdapter` (`pytest`, `mypy`, `ruff`, `flake8`), `GoAdapter` (`go test`, `go vet`, `go build`, `golangci-lint`), and `RustAdapter` (`cargo test`, `cargo check`, `cargo clippy`, `cargo fmt --check`, `cargo build`) with clear support-tier labeling and zero auto-installation.
- **GitHub Actions workflow generator**: Added `proofrail ci init` generating least-privilege (`contents: read`, `pull_request` trigger) `.github/workflows/proofrail.yml` with artifact uploads and Step Summary output.
- **Markdown & self-contained HTML reports**: Added `--format markdown`, `--format html`, and `--out <file>` to `proofrail check` and `proofrail report` with HTML-escaped output and freshness indicators.
- **Workspace-aware test intelligence**: Tracks `affectedWorkspaces`, prioritized changed files, and Python/Go/Rust test file patterns.
- **Guided first-time onboarding**: Enhanced `proofrail` home screen with 60-second quick start and docs link; enhanced `proofrail init` to display detected project, discovered checks, security defaults, and report storage.
- **Agent integration & release docs**: Added `docs/AGENT_INTEGRATION.md` (with reusable `AGENTS.md` template), `docs/GITHUB_ACTIONS.md`, `docs/RELEASING.md`, `CODE_OF_CONDUCT.md`, `.github/PULL_REQUEST_TEMPLATE.md`, and `.github/workflows/release.yml` (npm Trusted Publishing via OIDC).

### Security & Dependencies
- Upgraded `zod` to `^4.6.7` (resolving `GHSA-mrhx-c7xc-m3w5`) and `vitest` to `^5.1.2` (resolving `@vitest/mocker` and `tinypool` dev advisories) — achieving **0 vulnerabilities** in `npm audit` across both CLI and website.
- Configured full npm package metadata (`author`, `repository`, `homepage`, `bugs`, `publishConfig`) and strict `files` allowlist for `0.1.0-beta.1`.

## [0.1.0] - Phase 1 Foundation

### Added
- Initial local-first CLI (`proofrail`) with Git intelligence, `JsTsAdapter`, safe verification engine, deterministic change-risk analysis, lightweight security heuristics with secret redaction, Zod-validated `.proofrail.yml` policies, SHA-256 evidence reports, local file-based history, optional local Ollama explainer, and official GitHub Pages website.
