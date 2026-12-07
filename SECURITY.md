# Security Policy

## Security Model of Proofrail

Proofrail executes project-defined verification commands (such as `npm run test` or `customChecks`) on the developer's machine. Because untrusted repositories can contain malicious scripts, Proofrail enforces the following safeguards:

1. **Explicit Trust Gate** — Proofrail refuses to execute discovered or configured project commands unless the user passes `--trust`, confirms interactively, or explicitly sets `trusted: true` in `.proofrail.yml`.
2. **No Shell Interpolation** — Subprocesses are spawned with `shell: false` whenever possible (including resolving `npm-cli.js` directly via Node.js on Windows) and reject shell metacharacters for Windows `.cmd` shims.
3. **No Automatic Installs or File Mutations** — Proofrail never runs `npm install` or modifies project source code automatically.
4. **Secret Redaction** — Detected credentials are redacted before printing to the terminal or saving to `.proofrail/reports/`.
5. **Zero Telemetry** — Proofrail does not upload source code, diffs, or usage telemetry.
6. **Honest Boundaries** — Built-in security checks are lightweight local heuristics, not a complete security audit. Unsigned local reports use SHA-256 fingerprints for drift detection and are not tamper-proof.

## Reporting a Vulnerability

**Do not open a public GitHub issue for sensitive security vulnerabilities.**

Until a dedicated private security email or GitHub Private Vulnerability Reporting (Security Advisories) channel is configured for the public repository:

- Use GitHub's **Private Vulnerability Reporting** ("Report a vulnerability" under the Security tab) once the repository is published.
- Include a clear description of the issue, reproduction steps, affected versions, and potential impact.

We aim to acknowledge reports promptly and coordinate a fix before public disclosure.
