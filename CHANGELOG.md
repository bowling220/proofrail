# Changelog

All notable changes to Proofrail will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - Phase 1 Foundation

### Added
- Initial local-first CLI (`proofrail`) with interactive home screen and non-interactive / `--plain` / `NO_COLOR` support.
- Commands: `init`, `check` (`--staged`, `--all`, `--base`, `--json`, `--dry-run`, `--trust`, `--parallel`, `--timeout`), `status`, `history` (`--compare`, `--limit`), `report`, `explain` (`--ai`), `config`, `doctor`.
- Git repository intelligence with support for staged, unstaged, untracked, renamed, deleted, base-ref diffs, detached HEAD, empty repos, and non-Git fallback.
- Modular `LanguageAdapter` architecture with full `JsTsAdapter` (`npm`, `pnpm`, `yarn`, `bun`, monorepo workspaces, tooling & script discovery) and `GenericAdapter` fallback.
- Independent verification engine with real exit codes, timeouts, cancellation, sequential/parallel execution, duplicate command prevention, and explicit trust gate.
- Deterministic offline change-risk analyzer across 13 sensitive categories.
- Lightweight heuristic security scanner with secret redaction and configurable allowlists.
- Heuristic test intelligence and verification plan recommendations.
- Zod-validated `.proofrail.yml` configuration and policy evaluator.
- Machine-readable JSON evidence reports with SHA-256 working-tree fingerprints stored locally under `.proofrail/reports/`.
- File-based verification history with staleness detection, run comparison, recurring failure tracking, corrupt-file resilience, and retention limits.
- Optional `AiProvider` interface with local `OllamaProvider` (advisory only).
- Example projects (passing and deliberately broken), unit tests, integration tests, and GitHub Actions CI workflow.
