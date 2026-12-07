# AGENTS.md — Guidelines for AI Coding Agents Working on Proofrail

This file defines non-negotiable engineering rules for any AI coding agent (Gemini CLI, Claude Code, Codex, Cursor, etc.) contributing to Proofrail.

## Core Principles

1. **Trust the evidence, not the agent.** Never claim tests, builds, or lints passed without running them and verifying exit code `0`.
2. **No fabricated results.** Never stub passing check results or mark skipped/unavailable checks as passed.
3. **No paid APIs, cloud services, telemetry, or mandatory AI.** All core functionality must remain local-first and offline-capable.
4. **No unsafe shell execution.** Always use `src/utils/process.ts` (`runProcess`) with explicit argument arrays and `shell: false`. Never concatenate user or repo strings into shell commands.
5. **Respect the trust boundary.** Never bypass the `trusted: true` / `--trust` / interactive confirmation gate before running project commands.
6. **Preserve cross-platform support.** Test and handle Windows, macOS, and Linux paths using `src/utils/paths.ts` (`toPosixPath`, `isPathInside`).
7. **Keep accessibility intact.** Never communicate status solely through color; always include text badges (`[PASS]`, `[FAIL]`, `[SKIP]`, etc.) and respect `NO_COLOR`, non-TTY, and `--plain`.

## Required Verification Before Finishing Changes

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

You can also run Proofrail on itself:

```bash
node dist/cli/index.js check --trust
```

## Boundaries

- Do **not** publish to npm, push to remote Git repositories, or start Phase 2/3 commercial features without explicit founder approval.
- Do **not** modify production behavior solely to make a test pass.
