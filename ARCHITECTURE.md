# Proofrail Architecture

Proofrail is designed as a modular, local-first TypeScript application targeting Node.js 22+ across Windows, macOS, and Linux.

## Design Principles

1. **Evidence over claims** — Every check result comes directly from spawning the real command and capturing its actual exit code, duration, and output.
2. **Offline-first & zero-telemetry** — All core workflows run locally without network calls, cloud services, or required AI models.
3. **Safe execution by default** — Project commands are never executed without explicit trust (`trusted: true` in `.proofrail.yml`, `--trust`, or interactive confirmation). Shell interpolation is avoided.
4. **Adapter extensibility** — Language-specific project detection and command discovery are isolated behind `LanguageAdapter`.
5. **Clear separation between facts and heuristics** — Command exit codes are recorded as factual execution results; risk signals, security patterns, and test-matching suggestions are explicitly labeled `heuristic`.

## Module Map

```text
src/
  cli/           Commander.js CLI entrypoint, command handlers, interactive prompts
  core/          Domain types, exit codes, version lookup, top-level orchestrator
  git/           Git repository inspection, diff/numstat parsing, branch/commit metadata
  adapters/      LanguageAdapter interface, JsTsAdapter, GenericAdapter (Python/Rust/Go stubs)
  detection/     Project detector registry and heuristic test intelligence
  verification/  Verification plan builder and safe process execution engine
  policies/      Zod-validated .proofrail.yml loader and policy evaluator
  risk/          Deterministic offline change-risk analyzer
  security/      Lightweight heuristic security scanner and secret redactor
  evidence/      Machine-readable EvidenceReport builder and exit-code mapper
  history/       File-based local report store, staleness detection, comparison, recurring failures
  providers/     AiProvider interface, DeterministicExplainer, optional local OllamaProvider
  ui/            Accessible terminal renderers (NO_COLOR, non-TTY, --plain)
  utils/         Cross-platform path normalization, atomic FS, SHA-256 hashing, safe process runner
```

## Verification Pipeline

1. **Git Inspection** (`src/git/git-client.ts`) — Identifies repository root, branch, HEAD commit, and changed files for the requested scope (`working-tree`, `staged`, `all`, or `base <ref>`).
2. **Configuration Loading** (`src/policies/config.ts`) — Reads and validates `.proofrail.yml` via Zod, filtering ignored paths.
3. **Project Detection** (`src/detection/project-detector.ts`) — Resolves the matching `LanguageAdapter` (`JsTsAdapter` for JS/TS, `GenericAdapter` fallback) to detect package manager, workspaces, tooling, and verification scripts.
4. **Heuristic Analysis** — Runs offline:
   - `analyzeTestIntelligence` (naming, directory structure, imports, workspace boundaries)
   - `analyzeChangeRisk` (13 deterministic risk categories)
   - `runSecurityChecks` (secrets, `.env`, lifecycle scripts, unsafe code patterns)
5. **Trust Gate & Execution** (`src/verification/engine.ts`) — Verifies explicit trust, checks command availability, executes sequentially or in bounded parallel with timeout/cancellation, and redacts secrets from captured stdout/stderr.
6. **Policy Evaluation** (`src/policies/evaluator.ts`) — Verifies that paths matching `.proofrail.yml` policy rules have actually passed their required checks.
7. **Evidence & History** (`src/evidence/report.ts`, `src/history/history-store.ts`) — Computes a SHA-256 working-tree fingerprint, builds a schema-versioned JSON report, persists it atomically under `.proofrail/reports/`, and enforces retention limits.

## Cross-Platform Safety

- All internal paths for glob matching and reports are normalized to POSIX forward slashes (`src/utils/paths.ts`).
- `npm` commands resolve `npm-cli.js` and execute via `process.execPath` with `shell: false`, avoiding Windows `.cmd` shell interpolation issues.
- Windows batch shims (e.g. `pnpm`, `yarn`) reject arguments containing shell metacharacters before invocation.
- Process timeouts terminate the full process tree (`taskkill /T /F` on Windows, `SIGTERM` on POSIX).
