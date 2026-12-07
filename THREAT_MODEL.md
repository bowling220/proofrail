# ProofVow Threat Model

This document states candidly what ProofVow protects against, what it **cannot** protect against, and the assumptions behind its local-first security design.

## Threat Actor Model

We evaluate ProofVow against two primary threat scenarios:

1. **Accidental / Corner-Cutting AI Coding Agent (Primary):** An AI agent with full write access to the repository that hallucinates passing checks, deletes or skips tests, modifies `package.json` or `.proofvow.yml`, or introduces hardcoded credentials.
2. **Untrusted / Malicious Cloned Repository:** A repository opened locally that attempts to execute arbitrary code via `package.json` scripts, `.proofvow.yml`, symlinks, or remote AI endpoint exfiltration.

## Mitigated Threats (Implemented in ProofVow `0.1.0-beta.1`)

| Threat | Mechanism | Implementation |
| --- | --- | --- |
| **Repo self-authorizing execution (`trusted: true`)** | Repository `trusted: true` is ignored. Approvals live in user-local `~/.config/proofvow/trust.json` pinned to canonical repo path + SHA-256 of planned commands, `package.json` scripts, and config. | `src/security/trust-store.ts`, `src/core/orchestrator.ts` |
| **Credential leakage to child subprocesses** | Minimal allowlist environment (`sanitizeProcessEnv`) strips `AWS_*`, `GITHUB_*`, `NPM_*`, `*_TOKEN`, `*_SECRET`, `*_KEY`, `*_PASSWORD`. | `src/utils/process.ts` |
| **Symlink path escapes** | `isPathInside` resolves `fs.realpathSync` before checking containment; escaping symlinks are rejected in custom checks and flagged in security scans. | `src/utils/paths.ts`, `src/security/security-scanner.ts` |
| **Remote AI data exfiltration (`ai.endpoint`)** | `OllamaProvider` enforces loopback-only (`127.0.0.1`, `localhost`, `::1`) unless explicitly authorized by user settings or `--allow-remote-ai`; repo `ai.endpoint` is ignored. | `src/providers/ollama-provider.ts`, `src/cli/index.ts` |
| **Staged vs. working-tree masking** | `proofvow check --staged` materializes the exact Git index via `git checkout-index` into a temporary directory and scans/tests that snapshot. | `src/git/snapshot.ts`, `src/core/orchestrator.ts` |
| **Mid-run file mutation (TOCTOU)** | Pre-verification and post-verification SHA-256 fingerprints are recorded; any mismatch fails with `TAMPER_DETECTED` (`exit 8`). | `src/evidence/report.ts`, `src/core/orchestrator.ts` |
| **Policy, script, CI, and test tampering** | Compares candidate changes against Git baseline (`HEAD`/`baseRef`) to detect modified `.proofvow.yml`, no-op/modified scripts, modified CI workflows, deleted/skipped tests, and zero-test runs (`exit 8`). | `src/security/tamper-detector.ts` |
| **Misleading pass on incomplete checks** | `unavailable` checks or `0 passed` checks produce `overallStatus: 'incomplete'` and exit **`7`** (`INCOMPLETE_VERIFICATION`) by default. | `src/evidence/report.ts` |

## Explicit Non-Guarantees & Remaining Limitations

1. **Not a Kernel or Network Sandbox:** `LocalHostExecutionBackend` and temporary `git checkout-index` snapshots do **not** isolate filesystem writes, system calls, or outbound network access of approved project commands. Running untrusted code safely requires OS containers/VMs (Docker/Podman/Firecracker).
2. **Same-User OS Filesystem Permissions:** Because `~/.config/proofvow/trust.json` and `~/.config/proofvow/reports/` are owned by the same OS user account, a hostile local process running with full same-user shell privileges could still modify them.
3. **Unsigned Local Evidence:** Local JSON reports are unsigned (`attestation.signed: false`) and are **not** cryptographically tamper-proof. Real non-repudiation requires external CI OIDC attestation or hardware/keychain-protected signing keys.
4. **Heuristic Detection Limits:** Regex security rules and tamper heuristics cannot guarantee detection of subtly weakened test assertions, logic bugs, obfuscated secrets, or unknown CVEs.
5. **Local Git Hook Bypass:** `git commit --no-verify` can always bypass local `.git/hooks/pre-commit`; enforce real merge gates in protected CI (`proofvow ci init` + branch protection).
