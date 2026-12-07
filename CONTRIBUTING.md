# Contributing to ProofVow

Thank you for your interest in contributing to ProofVow! Please read [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md), [ARCHITECTURE.md](./ARCHITECTURE.md), and [THREAT_MODEL.md](./THREAT_MODEL.md) before opening a pull request.

## Development Setup

```bash
git clone https://github.com/bowling220/proofvow.git
cd proofvow
npm install
npm run typecheck
npm run lint
npm run test:coverage
npm run build
```

## Non-Negotiable Engineering Rules

- Never trust repository-controlled files (`.proofvow.yml`, `package.json`) for execution approval or remote AI endpoints.
- Always use `ExecutionBackend` / `runProcess` (`shell: false`, sanitized env) and `isPathInside` (`realpathSync`).
- Never report skipped or unavailable checks as passed.
- Keep all core functionality offline-first with \$0 paid dependencies and zero telemetry.

## Seeking a Hands-On Technical Co-Founder

ProofVow is an early-stage, bootstrapped startup (no salary budget currently, no predetermined equity split). Desired experience: TypeScript/Node.js, Git internals, application & CI/CD security, cross-platform CLI tooling, process isolation, and open-source maintenance. The founding product/business partner focuses on product direction, business development, testing, marketing, and community growth. Reach out via [GitHub Discussions](https://github.com/bowling220/proofvow/discussions) or [GitHub Issues](https://github.com/bowling220/proofvow/issues).
