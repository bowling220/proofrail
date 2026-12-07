# Security Policy

## Security Model of ProofVow

ProofVow executes project-defined verification commands on the developer's machine. To protect developers and teams from untrusted repositories and agent tampering, ProofVow enforces:

1. **Out-of-Repo User Trust Store** — Repository `.proofvow.yml` files cannot grant execution trust (`trusted: true` is ignored). Approvals live in `~/.config/proofvow/trust.json`, pinned to canonical repository paths and SHA-256 hashes of approved commands, scripts, and configs.
2. **Minimal-Allowlist Subprocess Environment** — Child processes run via `ExecutionBackend` with `shell: false` (resolving `npm-cli.js` directly via Node.js on Windows) and strip sensitive environment variables (`AWS_*`, `GITHUB_*`, `NPM_*`, `*_TOKEN`, `*_SECRET`, `*_KEY`, `*_PASSWORD`).
3. **Symlink-Safe Path Containment** — `isPathInside` resolves `fs.realpathSync` and rejects symlinks escaping the repository root.
4. **Loopback-Only AI Provider Default** — `OllamaProvider` blocks non-loopback endpoints unless explicitly authorized in user settings or `--allow-remote-ai`.
5. **Exact Staged Snapshot & Tamper Detection** — `--staged` verifies a materialized `git checkout-index` snapshot; modified policies, scripts, CI workflows, deleted/skipped tests, and mid-run file mutations trigger `TAMPER_DETECTED` (`exit 8`).
6. **Honest Limitations** — See [THREAT_MODEL.md](./THREAT_MODEL.md) for explicit non-guarantees (no kernel/network sandbox, same-user OS filesystem limits, unsigned local reports, heuristic scanning limits).

## Reporting a Vulnerability

**Do not open a public GitHub issue for sensitive security vulnerabilities.**

Use GitHub's **Private Vulnerability Reporting** ("Report a vulnerability" under the Security tab) once enabled by the repository owner. Include reproduction steps, affected versions, and impact.
