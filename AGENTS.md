# AGENTS.md — Guidelines for AI Coding Agents Working on ProofVow

This file defines non-negotiable engineering rules for any AI coding agent contributing to ProofVow.

## Core Principles

1. **Trust the evidence, not the agent.** Never claim tests, builds, coverage, or lints passed without running them and verifying exit code `0`.
2. **No fabricated results.** Never stub passing check results or mark skipped/unavailable checks as passed.
3. **No paid APIs, cloud services, telemetry, or mandatory AI.** All core functionality must remain local-first and offline-capable.
4. **No unsafe shell execution.** Always use `src/utils/process.ts` (`ExecutionBackend` / `runProcess`) with explicit argument arrays, `shell: false`, and sanitized env.
5. **Respect the out-of-repo trust boundary.** Never allow repository files (`.proofvow.yml`) to grant execution trust or configure unapproved remote AI endpoints.
6. **Preserve cross-platform & symlink safety.** Always validate paths with `src/utils/paths.ts` (`isPathInside` with `realpathSync`).
7. **Keep accessibility intact.** Include explicit text badges (`[PASS]`, `[FAIL]`, `[SKIP]`, etc.) and respect `NO_COLOR`, non-TTY, and `--plain`.

## Required Verification Before Finishing Changes

```bash
npm run typecheck
npm run lint
npm run test:coverage
npm run build
```

## Boundaries

- Do **not** publish to npm, push to remote Git repositories, rename remotes, or start Phase 3 commercial features without explicit founder approval.
- Do **not** modify production behavior solely to make a test pass.
