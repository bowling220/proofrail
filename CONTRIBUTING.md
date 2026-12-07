# Contributing to Proofrail

Thank you for your interest in contributing to Proofrail! We welcome open-source contributors and are actively looking to build a strong engineering community around independent, local-first code verification.

## Development Setup

### Prerequisites

- Node.js **22+**
- npm **10+**
- Git

### Clone and Verify Locally

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
```

Run the CLI locally in development mode:

```bash
npm run dev -- --help
npm run dev -- doctor
npm run dev -- check --dry-run
```

## Architecture & Coding Conventions

- See [ARCHITECTURE.md](./ARCHITECTURE.md) for module boundaries.
- TypeScript `strict` mode is required (`noUncheckedIndexedAccess` enabled).
- Use explicit `import type` for type-only imports.
- Never introduce shell interpolation (`shell: true` with concatenated strings) when spawning subprocesses.
- Never fabricate verification results or treat skipped/unavailable checks as passing.
- Keep all core features offline-first with zero paid dependencies or telemetry.
- Ensure all terminal output remains readable with `NO_COLOR=1`, non-TTY streams, and `--plain`.

## Testing Requirements

Every pull request must include tests covering new behavior or bug fixes:

- **Unit tests** under `tests/unit/` for pure logic (parsing, risk rules, redaction, policy evaluation, config validation).
- **Integration tests** under `tests/integration/` using temporary fixture repositories for Git, process execution, history, and CLI exit codes.
- Run `npm run typecheck && npm run lint && npm test && npm run build` before opening a PR.

## Contribution Workflow

1. Check open issues or the starter tasks below.
2. Fork the repository and create a focused feature branch.
3. Make your changes with clear commit messages and tests.
4. Run Proofrail itself (`npm run dev -- check --trust`) to verify your changes.
5. Open a pull request describing the motivation, changes, and verification evidence.

## Starter Tasks for New Contributors

1. **Python Language Adapter** — Implement `src/adapters/python-adapter.ts` detecting `pytest`, `ruff`, `mypy`, `pyproject.toml`, and `uv`/`poetry`/`pip`.
2. **Rust Language Adapter** — Implement `src/adapters/rust-adapter.ts` discovering `cargo test`, `cargo clippy`, and `cargo check`.
3. **Go Language Adapter** — Implement `src/adapters/go-adapter.ts` discovering `go test ./...`, `go vet ./...`, and `golangci-lint`.
4. **SARIF Report Export** — Add `--format sarif` export for security and risk findings to integrate with GitHub Code Scanning.
5. **Monorepo Targeted Execution** — Scope workspace script execution to only the packages affected by `changedFiles`.
6. **Pre-commit Hook Generator** — Add an opt-in `proofrail hook install` command that wires `proofrail check --staged` into `.git/hooks/pre-commit`.
7. **Additional Secret Patterns & False-Positive Benchmarks** — Expand secret detection test corpus and entropy filtering while preserving low false-positive rates.

## Security Issues

Please do **not** report security vulnerabilities in public GitHub issues. See [SECURITY.md](./SECURITY.md).
