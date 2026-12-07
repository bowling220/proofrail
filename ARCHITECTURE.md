# ProofVow Architecture

ProofVow is a modular, local-first TypeScript ESM CLI and library targeting Node.js 22+ across Windows, macOS, and Linux.

## Architectural Principles

1. **Out-of-repo trust boundary** — Execution approvals (`~/.config/proofvow/trust.json`), user AI settings (`settings.json`), and authoritative evidence history (`~/.config/proofvow/reports/`) are stored outside the target repository.
2. **Exact snapshot fidelity** — `--staged` materializes the Git index via `git checkout-index` (`src/git/snapshot.ts`) and verifies pre/post SHA-256 fingerprints.
3. **Fail-closed verification** — Incomplete/unavailable checks (`exit 7`) and policy/script/test tampering (`exit 8`) never silently pass.
4. **Pluggable execution backend** — `ExecutionBackend` (`src/utils/process.ts`) decouples command execution from host-only spawning so containerized/isolated backends can be added cleanly.
5. **Fast lazy-loaded CLI** — `src/cli/index.ts` dynamically imports heavy modules (`zod`, `yaml`, `ora`, `chalk`, engines) per command.

## Module Map (`src/`)

- `cli/index.ts` — Lazy-loaded Commander.js CLI entrypoint.
- `core/{types,exit-codes,version,orchestrator}.ts` — Domain contracts, semantic exit codes (`0`–`8`, `130`), and verification orchestrator.
- `security/{trust-store,tamper-detector,security-scanner}.ts` — User-local trust ledger, baseline tamper detection, and heuristic secret/code scanning.
- `git/{git-client,snapshot,hooks}.ts` — Git diff/status inspection, staged index snapshots, and pre-commit hook manager.
- `adapters/{adapter,js-ts,python,go,rust,generic}-adapter.ts` — Modular language adapter registry.
- `detection/{project-detector,test-intelligence}.ts` — Adapter resolution, affected workspace detection, and heuristic test matching.
- `verification/engine.ts` — Verification plan builder and `ExecutionBackend`-powered runner.
- `policies/{config,evaluator}.ts` — Zod v4 `.proofvow.yml` loader (with legacy `.proofrail.yml` fallback) and policy evaluator.
- `risk/risk-analyzer.ts` — Deterministic offline change-risk analysis.
- `evidence/{report,formatters,sarif}.ts` — Schema `1.1.0` evidence builder + Terminal, Markdown, HTML, and SARIF 2.1.0 exporters.
- `history/history-store.ts` — File-based user-local history with legacy `.proofrail/reports/` read compatibility.
- `providers/{ai-provider,ollama-provider}.ts` — Deterministic explainer + loopback-restricted Ollama client.
- `ci/github-workflow.ts` — Least-privilege `.github/workflows/proofvow.yml` generator.
- `ui/terminal.ts` & `utils/{paths,fs,hash,process}.ts` — Accessible terminal UI, `realpathSync` containment, atomic FS, SHA-256 hashing, and env-sanitized subprocess runner.
