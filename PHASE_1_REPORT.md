# Proofrail — Phase 1 Delivery Report

**Tagline:** Trust the evidence, not the agent.  
**Version:** `0.1.0`  
**Budget Used:** \$0 (100% open-source, permissively licensed dependencies, zero paid APIs or cloud services)

---

## 1. Features Implemented

- **CLI Experience (`src/cli/index.ts`, `src/ui/terminal.ts`)**:
  - Interactive home screen displaying Proofrail branding/version, repository, Git branch, detected project type, last verification result (with staleness indicator), configuration trust status, and available actions.
  - Non-interactive execution, `NO_COLOR` support, non-TTY fallback, `--plain` screen-reader-friendly plain-text mode, and explicit text badges (`[PASS]`, `[FAIL]`, `[SKIP]`, `[UNAVAILABLE]`, `[TIMEOUT]`, `[HIGH]`, etc.) so information is never conveyed exclusively through color.
- **Repository Intelligence (`src/git/git-client.ts`, `src/detection/project-detector.ts`, `src/adapters/`)**:
  - Detects Git repository root, branch, detached HEAD, empty repositories, non-Git directories, staged/unstaged/untracked files, added/modified/renamed/deleted statuses, and line additions/deletions.
  - Modular `LanguageAdapter` architecture with full `JsTsAdapter` (`npm`, `pnpm`, `yarn`, `bun`, monorepo workspaces, Vitest/Jest/Mocha/Playwright/Cypress/node:test, TypeScript, ESLint/Biome/Oxlint, Prettier, Vite/Next/tsup/Webpack/Rollup/esbuild) and `GenericAdapter` fallback recognizing Python, Rust, and Go projects.
- **Independent Verification Engine (`src/verification/engine.ts`, `src/utils/process.ts`)**:
  - Discovers and executes unit tests, integration tests, type checks, lint checks, format checks, production builds, and custom commands.
  - Captures real exit codes, durations, stdout, and stderr; supports configurable timeouts, `SIGINT` cancellation, duplicate-command deduplication, and sequential or bounded-parallel execution.
  - Enforces an explicit trust gate (`trusted: true` in `.proofrail.yml`, `--trust`, or interactive confirmation) and avoids unsafe shell interpolation.
  - Distinguishes `passed`, `failed`, `skipped`, `unavailable`, `timed_out`, and `cancelled` — never reporting skipped or unavailable checks as passing.
- **Deterministic Change-Risk Analysis (`src/risk/risk-analyzer.ts`)**:
  - Offline, zero-AI heuristic analysis across 13 categories: authentication, authorization, database migrations, payment processing, environment variables, dependency changes, API endpoints, infrastructure config, CI/CD workflows, deleted tests, disabled security/verification checks, large code modifications, and potentially destructive operations.
- **Lightweight Local Security Checks (`src/security/security-scanner.ts`)**:
  - Heuristic detection for exposed credentials/API keys/private keys, accidentally committed `.env` files, suspicious `package.json` lifecycle scripts, unsafe TLS/code patterns, and disabled verification directives.
  - Redacts detected secrets from terminal output, command logs, and saved reports; supports `allowlistPaths` and `allowlistPatterns`.
- **Heuristic Test Intelligence (`src/detection/test-intelligence.ts`)**:
  - Maps changed source files to candidate tests via naming conventions, directory structure, import relationships, and workspace boundaries; falls back to the full configured test suite when confidence is not high and flags unmatched source files with an explicit heuristic caveat.
- **Project Policies (`.proofrail.yml`, `src/policies/config.ts`, `src/policies/evaluator.ts`)**:
  - Zod-validated YAML configuration supporting verification toggles, timeouts, parallel execution, ignored paths, path-based policy rules, custom checks, security settings, failure thresholds, and report retention.
- **Verification Evidence & Local History (`src/evidence/report.ts`, `src/history/history-store.ts`)**:
  - Schema-versioned (`1.0.0`) JSON evidence reports saved atomically under `.proofrail/reports/` with SHA-256 working-tree fingerprints for post-verification drift detection.
  - Local file-based history (no database) supporting listing, staleness detection, report inspection, run comparison (`--compare`), recurring failure detection, corrupt-file resilience, and configurable retention limits.
- **Optional AI Provider Architecture (`src/providers/ai-provider.ts`, `src/providers/ollama-provider.ts`)**:
  - Clean `AiProvider` interface with default offline `DeterministicExplainer` and optional local `OllamaProvider` (advisory only; never determines pass/fail, never auto-downloads models, never sends code externally).

---

## 2. Architecture Overview

Proofrail uses a layered, modular TypeScript ESM architecture (Node.js 22+):

1. **CLI & Presentation Layer (`src/cli/`, `src/ui/`)**: Parses commands/flags via Commander.js, manages interactive vs non-interactive I/O, spinners, and accessible rendering.
2. **Orchestration Layer (`src/core/orchestrator.ts`)**: Coordinates Git inspection, config loading, adapter detection, heuristic analyzers, trust enforcement, check execution, policy evaluation, and report persistence.
3. **Domain Engines (`src/git/`, `src/adapters/`, `src/detection/`, `src/verification/`, `src/policies/`, `src/risk/`, `src/security/`, `src/evidence/`, `src/history/`, `src/providers/`)**: Cohesive, independently unit-tested modules with strict TypeScript types and zero circular dependencies.
4. **Platform Utilities (`src/utils/`)**: Cross-platform POSIX path normalization, path traversal guards, atomic file writes, SHA-256 fingerprinting, and safe child-process spawning without shell interpolation.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full pipeline diagram and cross-platform safety details.

---

## 3. Repository Structure

```text
Proofrail/
  src/
    cli/index.ts
    core/{types.ts, exit-codes.ts, version.ts, orchestrator.ts}
    git/git-client.ts
    adapters/{adapter.ts, js-ts-adapter.ts, generic-adapter.ts}
    detection/{project-detector.ts, test-intelligence.ts}
    verification/engine.ts
    policies/{config.ts, evaluator.ts}
    risk/risk-analyzer.ts
    security/security-scanner.ts
    evidence/report.ts
    history/history-store.ts
    providers/{ai-provider.ts, ollama-provider.ts}
    ui/terminal.ts
    utils/{paths.ts, fs.ts, hash.ts, process.ts}
    index.ts
  tests/
    unit/{git-parsing, paths-and-process, detection, policies, risk, security, evidence-history}.test.ts
    integration/{verification-engine, cli-workflow, cli-binary}.test.ts
  examples/
    healthy-project/
    broken-project/
  docs/DEPENDENCIES.md
  .github/
    workflows/ci.yml
    ISSUE_TEMPLATE/{bug_report.md, feature_request.md, security_concern.md}
  .proofrail.yml
  README.md
  ARCHITECTURE.md
  ROADMAP.md
  BUSINESS.md
  CONTRIBUTING.md
  AGENTS.md
  SECURITY.md
  CHANGELOG.md
  LICENSE
  PHASE_1_REPORT.md
  package.json
  tsconfig.json
  vitest.config.ts
  eslint.config.mjs
```

---

## 4. Installation Instructions

### Local Development

```bash
npm install
npm run build
npm test
npm link
```

### Provisional Global Install (once published after founder approval)

```bash
npm install -g proofrail
proofrail --version
```

---

## 5. CLI Command Reference

| Command | Purpose |
| --- | --- |
| `proofrail` | Interactive home screen (or structured status in non-TTY / `--plain`) |
| `proofrail init [--force] [--trust] [--yes]` | Create `.proofrail.yml` and optionally add `.proofrail/` to `.gitignore` |
| `proofrail check` | Verify working-tree changes |
| `proofrail check --staged` | Verify staged changes only |
| `proofrail check --all` | Run full repository verification |
| `proofrail check --base <ref>` | Verify changes relative to a Git base ref (e.g. `main`) |
| `proofrail check --json` | Emit machine-readable JSON evidence report |
| `proofrail check --dry-run` | Preview checks, risks, and security findings without executing commands |
| `proofrail check --trust` | Explicitly approve executing discovered project commands |
| `proofrail check --parallel --timeout <sec>` | Override parallel execution and per-check timeout |
| `proofrail status [--json] [--plain]` | Show repository, branch, project type, config trust, and last run |
| `proofrail history [-n <limit>] [--compare] [--json]` | View saved runs, staleness, recurring failures, or compare latest two runs |
| `proofrail report [id] [--json] [--plain]` | Inspect latest or specific saved evidence report |
| `proofrail explain [id] [--ai] [--json]` | Explain findings deterministically (or via local Ollama with `--ai`) |
| `proofrail config [--json]` | Validate and display resolved `.proofrail.yml` |
| `proofrail doctor [--json]` | Diagnose Node.js, Git, tooling, config, and `.gitignore` status |
| `proofrail --help` / `proofrail --version` | Display CLI help or version |

---

## 6. Actual Test Results

Executed via `npm run typecheck`, `npm run lint`, and `npm test` on Windows 11 with Node.js `v24.11.1`:

- **Typecheck (`tsc --noEmit`)**: Passed (exit code `0`).
- **Lint (`eslint src tests`)**: Passed with 0 errors and 0 warnings (exit code `0`).
- **Automated Test Suite (`vitest run`)**: **10 test files passed (10/10), 26 tests passed (26/26)** in `6.89s`:
  - `tests/unit/paths-and-process.test.ts` (3 passed)
  - `tests/unit/git-parsing.test.ts` (2 passed)
  - `tests/unit/risk.test.ts` (1 passed)
  - `tests/unit/policies.test.ts` (3 passed)
  - `tests/unit/detection.test.ts` (4 passed)
  - `tests/unit/evidence-history.test.ts` (1 passed)
  - `tests/unit/security.test.ts` (2 passed)
  - `tests/integration/verification-engine.test.ts` (2 passed)
  - `tests/integration/cli-binary.test.ts` (3 passed)
  - `tests/integration/cli-workflow.test.ts` (5 passed)
- **Example Projects Smoke Verification**:
  - `examples/healthy-project`: `[PASSED]`, 2 passed / 0 failed, exit code `0`.
  - `examples/broken-project`: `[FAILED]`, 1 passed / 2 failed (unit test assertion failure + lint failure), exit code `1`.

---

## 7. Production Build Results

Executed via `npm run build` (`tsc`):

- Exited with code `0`.
- Generated compiled ESM JavaScript, `.d.ts` type declarations, and source maps under `dist/`, with executable entrypoint `dist/cli/index.js`.

---

## 8. Package Installation Results

Executed via `npm pack` into a clean temporary directory outside the workspace:

- Tarball: `proofrail-0.1.0.tgz` (`75,647` bytes, `108` files).
- Clean installation via `npm install --prefix <tmp> proofrail-0.1.0.tgz`: succeeded in `2s` (`23` total packages installed).
- Verified installed `proofrail` binary commands:
  - `proofrail --version` -> `0.1.0` (exit code `0`)
  - `proofrail doctor` -> `[OK]` diagnostics (exit code `0`)
  - `proofrail check --dry-run --plain` -> `[DRY RUN]` report discovering all 4 checks (exit code `0`)
- Temporary install directory and `.tgz` artifact were cleaned up after verification.

---

## 9. Security Considerations

- **Explicit Trust Gate**: Discovered and custom commands never execute unless `trusted: true`, `--trust`, or interactive confirmation is provided (exit code `5` when blocked).
- **Safe Subprocess Execution**: Uses `shell: false` (resolving `npm-cli.js` via Node.js on Windows) and rejects shell metacharacters on Windows `.cmd` shims.
- **Secret Redaction**: Synthetic/detected credentials are redacted in terminal output, captured stdout/stderr, and saved JSON reports.
- **Path Containment**: Custom check `cwd` values are validated to stay inside the repository root.
- **Honest Limitations**: Built-in security checks are lightweight local heuristics, not a complete security audit; unsigned local JSON reports detect drift via SHA-256 but are not tamper-proof.

---

## 10. Known Limitations

1. Built-in command discovery in Phase 1 targets JavaScript/TypeScript (`JsTsAdapter`). Python, Rust, and Go projects are recognized by `GenericAdapter` and currently require `customChecks` in `.proofrail.yml`.
2. Test intelligence uses static naming, directory, and import heuristics; it does not parse full TypeScript ASTs or measure runtime code coverage.
3. Targeted test execution reports related test files in the plan, while executing the project's configured test script (rather than injecting runner-specific CLI flags that vary across test runners).
4. Cross-platform testing was executed directly on Windows with Node.js v24.11.1; macOS and Linux execution is covered by the included GitHub Actions CI matrix (`.github/workflows/ci.yml`) once pushed.
5. Local `.proofrail/reports/*.json` files are unsigned and therefore not cryptographically tamper-proof.

---

## 11. Deferred Features (Phase 2 & Phase 3)

- First-class Python, Rust, and Go adapters (Phase 2).
- Public npm publication, project website, and GitHub Action wrapper (Phase 2).
- SARIF / JUnit report exporters and opt-in Git hook installers (Phase 2).
- Pro/Team commercial features, centralized history, signed attestations, and dashboards (Phase 3).

---

## 12. Human Review Requirements

Before public release or Phase 2 kickoff, the founder should review and decide:

1. **License confirmation**: Confirm MIT (currently marked proposed in `LICENSE`) or choose an alternative.
2. **npm package name availability**: Verify whether `proofrail` is available on npm or choose a scoped name (e.g. `@proofrail/cli`).
3. **Private security reporting channel**: Enable GitHub Private Vulnerability Reporting or configure a dedicated security contact email in `SECURITY.md`.
4. **Git repository initialization & remote push**: Initialize Git in this workspace (if desired) and review before pushing to GitHub.
5. **macOS & Linux CI validation**: Run `.github/workflows/ci.yml` on GitHub Actions to confirm green builds on all three OS targets.

---

## 13. Recommended Contributor Tasks

1. Implement `PythonAdapter` (`pytest`, `ruff`, `mypy`, `pyproject.toml`).
2. Implement `RustAdapter` (`cargo test`, `cargo clippy`, `cargo check`).
3. Implement `GoAdapter` (`go test ./...`, `go vet ./...`).
4. Add `--format sarif` export for GitHub Code Scanning.
5. Add workspace-scoped check execution for large monorepos.
6. Add opt-in `proofrail hook install` for local Git pre-commit integration.
7. Expand secret-detection test corpus and entropy scoring.

---

## 14. Phase 2 Readiness Assessment

**Ready for founder review and Phase 2 transition once the 5 human review items above are confirmed.**

All Phase 1 core requirements—offline operation, zero paid services, Git & JS/TS intelligence, safe verification engine, deterministic risk analysis, heuristic security scanning with redaction, Zod-validated policies, SHA-256 evidence reports, local history, optional Ollama provider, automated tests, production build, and `npm pack` smoke test—are implemented and verified.

---

## 15. Exact Instructions for the Founder to Test Proofrail

Run the following commands in PowerShell from `C:\Users\Blaine Oler\ Proofrail`:

```powershell
# 1. Verify typecheck, lint, automated tests, and build
npm run typecheck
npm run lint
npm test
npm run build

# 2. Check environment health and CLI help/version
node dist/cli/index.js --version
node dist/cli/index.js --help
node dist/cli/index.js doctor

# 3. Preview verification on Proofrail itself (no commands executed)
node dist/cli/index.js check --dry-run

# 4. Verify untrusted execution is blocked by default (expects exit code 5)
node dist/cli/index.js check
echo "Exit code: $LASTEXITCODE"

# 5. Run Proofrail on the healthy example project (expects [PASSED], exit code 0)
Push-Location examples\healthy-project
node ..\..\dist\cli\index.js check
echo "Healthy exit code: $LASTEXITCODE"
Pop-Location

# 6. Run Proofrail on the deliberately broken example project (expects [FAILED], exit code 1)
Push-Location examples\broken-project
node ..\..\dist\cli\index.js check
echo "Broken exit code: $LASTEXITCODE"
node ..\..\dist\cli\index.js explain
node ..\..\dist\cli\index.js history
Pop-Location

# 7. (Optional) Link globally on your machine for testing `proofrail` directly
npm link
proofrail --version
```
