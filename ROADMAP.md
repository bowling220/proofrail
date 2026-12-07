# Proofrail Roadmap

Proofrail follows a focused three-phase roadmap. Do not begin Phase 2 or Phase 3 without explicit founder approval.

---

## Phase 1 — Foundation and Working Product (Current)

Goal: Deliver a reliable, local-first, open-source CLI that independently verifies code changes with zero external services and $0 additional budget.

- Modular TypeScript CLI on Node.js 22+ (Windows, macOS, Linux).
- Git repository intelligence (working-tree, staged, all, base ref, detached HEAD, empty repos, non-Git fallback).
- JavaScript/TypeScript project & monorepo detection (`npm`, `pnpm`, `yarn`, `bun`) behind a modular `LanguageAdapter` interface.
- Independent verification engine with real exit codes, timeouts, cancellation, sequential/parallel modes, and explicit trust approval.
- Deterministic offline change-risk analysis across 13 risk categories.
- Lightweight local security checks with secret redaction and allowlists.
- Heuristic test intelligence and recommended verification plans.
- Zod-validated `.proofrail.yml` project policies.
- Machine-readable JSON evidence reports with SHA-256 drift fingerprints and local file-based history.
- Clean optional AI provider interface with local Ollama support (advisory only).
- Comprehensive unit, integration, and `npm pack` installation tests.
- Contributor-ready documentation and GitHub templates.

---

## Phase 2 — Public Beta and Community (Not Started)

Goal: Public release, community feedback, ecosystem adapters, and contributor growth.

- Confirm npm package name availability and finalize license with founder.
- Public npm release and GitHub repository launch.
- Project website and documentation portal.
- Additional language adapters (Python, Rust, Go).
- Improved agent workflow integrations (pre-commit hooks, GitHub Actions reusable action, SARIF/JUnit export).
- Early adopter feedback loop and open-source contributor onboarding.

---

## Phase 3 — Commercial Expansion (Not Started)

Goal: Sustainable open-core business built on validated Pro and Team capabilities.

- Validate market demand and pricing hypotheses with Phase 2 users.
- Optional Pro edition features (advanced analytics, agent usage reporting, deeper integrations).
- Optional Team edition features (shared org policies, centralized verification history, signed attestations, team dashboards).
- Enterprise support and compliance integrations.
