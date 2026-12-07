# Changelog

All notable changes to ProofVow (formerly Proofrail) will be documented in this file.

## [0.1.0-beta.1] (ProofVow — Phase 2.1 Security & Verification Integrity)

### Security & Verification Integrity
- **Rebrand to ProofVow (`proofvow`, `.proofvow.yml`, `.proofvow/`)** with automatic backward-compatible reading of legacy `.proofrail.yml`, `.proofrail/reports/`, and `# proofrail-managed-hook`.
- **Out-of-repo user trust store (`src/security/trust-store.ts`)**: Removed repository-controlled `trusted: true` authorization; added `proofvow trust` / `proofvow untrust` storing canonical repo path + SHA-256 execution config hashes in `~/.config/proofvow/trust.json`.
- **Subprocess & path hardening**: Introduced `ExecutionBackend` abstraction, minimal-allowlist environment sanitization (`sanitizeProcessEnv`), expanded secret redaction (Bearer/JWT/DB URLs + `pre*`/`post*` lifecycle hooks), and `fs.realpathSync` symlink containment in `isPathInside`.
- **AI provider security**: Enforced loopback-only Ollama connections by default (`isLoopbackEndpoint`), ignoring repository `ai.endpoint` unless explicitly authorized in user settings or `--allow-remote-ai`.
- **Exact staged snapshot verification (`src/git/snapshot.ts`)**: `--staged` now materializes the exact Git index via `git checkout-index` and checks pre/post SHA-256 fingerprints to detect mid-run file mutations (`mutatedDuringRun`).
- **Tamper detection (`src/security/tamper-detector.ts`)**: Compares candidate changes against the Git baseline to detect modified `.proofvow.yml`, no-op/modified scripts, modified CI workflows, deleted/skipped tests, overly broad `.gitignore`, and zero-test executions (`EXIT_CODES.TAMPER_DETECTED = 8`).
- **Fail-closed verdicts**: Incomplete/unavailable verification now exits non-zero (`EXIT_CODES.INCOMPLETE_VERIFICATION = 7`).
- **Authoritative user-local evidence storage**: Reports default to `~/.config/proofvow/reports/` with schema `1.1.0` (`snapshot`, `attestation`, `tamperFindings`).
- **Performance**: Lazy-loaded CLI command handlers in `src/cli/index.ts`.
- **Testing & Docs**: Added adversarial security regression suite (`tests/integration/security-integrity.test.ts`), real V8 coverage reporting (`@vitest/coverage-v8`), `THREAT_MODEL.md`, and `MIGRATION.md`.

## [0.1.0-beta.2] (Legacy Proofrail)
- Added SARIF 2.1.0 export, Git pre-commit hook helper, monorepo `--affected`, and `--quiet` mode.

## [0.1.0-beta.1] (Legacy Proofrail)
- Added experimental Python, Go, and Rust adapters, `ci init`, Markdown/HTML reports, and upgraded `zod` / `vitest` to 0 audit vulnerabilities.
