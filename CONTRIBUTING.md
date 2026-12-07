# Contributing to Proofrail

Thank you for your interest in contributing to Proofrail! Please read our [Code of Conduct](./CODE_OF_CONDUCT.md) and [Architecture Guide](./ARCHITECTURE.md) before opening a pull request.

## Development Setup

```bash
git clone https://github.com/bowling220/proofrail.git
cd proofrail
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

## Coding & Verification Standards

- TypeScript `strict` mode with `noUncheckedIndexedAccess`.
- Use `src/utils/process.ts` (`runProcess`) with `shell: false`; never concatenate strings into a shell command.
- Never fabricate check outcomes or count skipped/unavailable checks as passed.
- Keep all core features offline-first with zero paid APIs or telemetry.
- Preserve accessibility (`NO_COLOR`, non-TTY, `--plain`, explicit text badges).
- Include unit tests (`tests/unit/`) or integration tests (`tests/integration/`) for all changes.

## 15 Contributor Task Proposals

### Good First Issues (`good-first-issue`)

1. **[Docs] Add `.proofrail.yml` policy recipes** — Document ready-to-copy policies for Next.js, Express, Prisma, and monorepos in `docs/`.
2. **[CLI] Add `--quiet` summary mode** — Output a single-line status + report path for ultra-compact terminal/hook usage.
3. **[Risk] Add Docker & Kubernetes manifest heuristics** — Flag privileged containers (`privileged: true`) or `hostNetwork: true` in `src/risk/risk-analyzer.ts`.
4. **[Reports] Add CSV export for verification history** — Allow `proofrail history --format csv` for local duration trend tracking.
5. **[Tests] Add edge-case unit tests for `.gitignore` detection** — Cover nested `.gitignore` files and Windows CRLF line endings.

### Language Adapters & Verification

6. **[Adapter] Enhance Python adapter with `uv` and `poetry` detection** — Detect virtual environments (`uv run pytest`, `poetry run pytest`) safely without auto-installing packages.
7. **[Adapter] Add Ruby / Bundler experimental adapter** — Discover `bundle exec rspec` and `rubocop` cleanly.
8. **[Adapter] Add Java / Maven & Gradle experimental adapter** — Discover `mvn test` / `./gradlew test` with explicit trust gating.
9. **[Verification] Workspace-scoped command execution** — Allow `proofrail check --affected` to run package scripts only inside `testPlan.affectedWorkspaces` for large monorepos.
10. **[Verification] Watch mode (`proofrail check --watch`)** — Re-run targeted checks on file save with debouncing and clear terminal output.

### Security & Integrations

11. **[Security] Add SARIF 2.1.0 report formatter** — Export security and risk findings as SARIF for GitHub Code Scanning integration.
12. **[Security] Entropy-assisted secret filtering** — Reduce false positives on generic credential regexes while preserving high recall on synthetic secret test suites.
13. **[Security] Optional `npm audit` / `osv-scanner` adapter** — Opt-in local security tool runner (explicitly marked network-dependent when enabled).
14. **[Git] Opt-in Git hook helper (`proofrail hook install`)** — Generate a non-destructive `.git/hooks/pre-commit` script invoking `proofrail check --staged`.
15. **[Reports] JUnit XML report exporter** — Add `--format junit` for legacy CI systems alongside JSON, Markdown, and HTML.

## Technical Co-Founder Opportunity

Proofrail is an early-stage, bootstrapped open-source developer tools startup. We are open to partnering with a hands-on technical co-founder who shares our focus on reliability, transparency, and open-source infrastructure (no salaried position or predetermined equity arrangement at this stage). Start a conversation via [GitHub Discussions](https://github.com/bowling220/proofrail/discussions).
