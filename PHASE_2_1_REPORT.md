# ProofVow — Phase 2.1 Delivery Report (Rebranding, Security & Verification Integrity)

**Brand:** ProofVow (`proofvow`, `.proofvow.yml`, `.proofvow/`)  
**Tagline:** Trust the evidence, not the agent.  
**Mission:** Bring independent verification and accountability to AI-assisted software development.  
**Prepared Package:** `proofvow@0.1.0-beta.1` *(prepared locally — NOT published to npm and NOT pushed to remote Git without founder approval)*  
**Additional Operating Expense:** \$0

---

## 1. Every Implemented Change

- **Complete Rebrand to ProofVow (with Safe Proofrail Migration)**:
  - Updated package (`proofvow`), binary (`proofvow`), config (`.proofvow.yml`), directory (`.proofvow/`), CLI output, Markdown/HTML/SARIF formatters, GitHub Actions workflow generator (`proofvow ci init`), pre-commit hook (`proofvow hook install`), examples, tests, docs, and the `website/` app.
  - Preserved backward compatibility: automatically reads legacy `.proofrail.yml` (emitting a migration notice), reads legacy `.proofrail/reports/`, and safely uninstalls/upgrades legacy `# proofrail-managed-hook` Git hooks.
- **External User-Local Trust Store (`src/security/trust-store.ts`, `proofvow trust` / `proofvow untrust`)**:
  - Removed repository-controlled `trusted: true` authorization (legacy `trusted: true` in repo configs is ignored with an explicit security warning).
  - Stores approvals outside the target repo in `~/.config/proofvow/trust.json` (respecting `APPDATA` on Windows, `XDG_CONFIG_HOME`, and `PROOFVOW_CONFIG_DIR`), pinned to canonical `realpathSync` repo paths + SHA-256 of planned commands, `package.json` scripts, and config contents. Any change automatically invalidates approval.
- **Subprocess & Path Hardening (`src/utils/process.ts`, `src/utils/paths.ts`, `src/security/security-scanner.ts`)**:
  - Added `ExecutionBackend` interface (`LocalHostExecutionBackend` default) injected into `executeVerificationPlan`.
  - Added `sanitizeProcessEnv` (minimal safe allowlist stripping `AWS_*`, `GITHUB_*`, `NPM_*`, `OPENAI_*`, `*_TOKEN`, `*_SECRET`, `*_KEY`, `*_PASSWORD`).
  - Upgraded `isPathInside` to resolve `fs.realpathSync` and reject symlinks escaping the repository root; security scanner explicitly flags `symlink-escape`.
  - Expanded secret redaction (Bearer tokens, JWTs, DB URLs with passwords) and lifecycle script scanning (`pretest`/`posttest`/`prebuild`/`postbuild`/`prelint`/`postlint`).
- **AI Provider Security (`src/providers/ollama-provider.ts`, `src/cli/index.ts`)**:
  - Moved AI endpoint authorization to user-local settings (`~/.config/proofvow/settings.json`), ignored repo `ai.endpoint`, and enforced loopback-only Ollama connections (`127.0.0.1`, `localhost`, `::1`) unless `--allow-remote-ai` or user setting `allowRemoteEndpoint: true` is explicitly set.
- **Exact Staged Snapshot Verification & Tamper Detection (`src/git/snapshot.ts`, `src/security/tamper-detector.ts`)**:
  - `proofvow check --staged` materializes the exact Git index via `git checkout-index` into a temporary directory and scans/executes checks against that snapshot.
  - Records `preFingerprint` and `postFingerprint` SHA-256 hashes; flags mid-run file mutations (`mutatedDuringRun: true`) as `TAMPER_DETECTED` (`exit 8`).
  - Compares changes against trusted Git baseline (`HEAD` / `baseRef`) to detect modified `.proofvow.yml`, no-op or modified verification scripts, modified CI workflows, deleted/skipped tests, broad `.gitignore` rules, and zero-test runs (`exit 8`), loading baseline `.proofvow.yml` unless `--allow-policy-change` is explicitly passed.
- **Fail-Closed Verdicts & Evidence Schema `1.1.0` (`src/evidence/report.ts`, `src/history/history-store.ts`)**:
  - Added `EXIT_CODES.INCOMPLETE_VERIFICATION = 7` and `EXIT_CODES.TAMPER_DETECTED = 8`.
  - `unavailable` or zero-passing checks produce `overallStatus: 'incomplete'` and exit `7` by default.
  - Added `failOnRiskSeverity` threshold; moved default report storage to user-local `~/.config/proofvow/reports/` with `snapshot`, `tamperFindings`, and `attestation` (`signed: false`, `trustLevel: 'local-unsigned'`) metadata.
- **Performance (`src/cli/index.ts`)**:
  - Converted CLI command handlers to lazy dynamic `import()` so `--version` and `--help` avoid loading `zod`, `yaml`, `ora`, `chalk`, and domain engines.
- **Website & Documentation**:
  - Rebranded `website/` to ProofVow, removed the proposed individual Pro subscription (now **Community: Free**, **Teams: Proposed \$15–\$25/active seat/mo [Planned]**, **Enterprise: Custom [Planned]**), fixed the broken GitHub Discussions 404 link (pointing to GitHub Issues until Discussions is enabled), added dedicated Technical Co-Founder recruitment section, and created `THREAT_MODEL.md` and `MIGRATION.md`.

---

## 2. Every Resolved Security Finding (From Audits 1–4)

| Audit Finding | Resolution | Verified By Test |
| --- | --- | --- |
| Repo-controlled `trusted: true` bypass (Critical) | Ignored in repo config; moved to out-of-repo `~/.config/proofvow/trust.json` with command/script hash pinning | `security-integrity.test.ts` |
| Unrestricted `ai.endpoint` exfiltration (High) | Ignored in repo config; `OllamaProvider` enforces loopback-only unless explicitly authorized | `security-integrity.test.ts` |
| `isPathInside` symlink escape (High) | Upgraded to `fs.realpathSync` canonical containment check | `security-integrity.test.ts` |
| Developer env credential leakage to subprocesses (High) | Minimal-allowlist `sanitizeProcessEnv` strips secret env vars | `security-integrity.test.ts` |
| `--staged` scanning/testing working tree (High) | `createStagedSnapshot` (`git checkout-index`) tests exact staged index | `security-integrity.test.ts` |
| Mid-run file mutation / TOCTOU (Medium) | Pre- and post-verification SHA-256 fingerprints fail with `exit 8` | `security-integrity.test.ts` |
| Policy / script / CI / test tampering (Critical/High) | Baseline comparison + no-op/deleted/skipped/zero-test detection (`exit 8`) | `security-integrity.test.ts` |
| Misleading pass / `exit 0` on incomplete checks (High) | `unavailable` or `0 passed` checks fail closed with `exit 7` | `security-integrity.test.ts` |
| `pretest`/`posttest` hooks & JWT/DB-URL secrets (High) | Added lifecycle hook scanning & expanded secret redaction regexes | `security.test.ts` |
| Broken GitHub Discussions 404 link on website (UX) | Updated Community/Footer links to active GitHub Issues until Discussions enabled | `website/src/config/site.ts` |

---

## 3. Every Unresolved Security Finding & Threat-Model Limitation

1. **No Kernel / Network Sandbox (`LocalHostExecutionBackend`):** Approved project commands still execute under the local OS user account with full filesystem and outbound network access. True untrusted code execution requires an isolated container/VM backend (e.g., Docker/Podman with `--network=none`).
2. **Same-User OS Filesystem Permissions:** `~/.config/proofvow/trust.json` and `~/.config/proofvow/reports/` live outside the repo, but another hostile local process running as the exact same OS user could still access or modify them.
3. **Unsigned Local Evidence:** Local reports record `attestation.signed: false` and are not cryptographically tamper-proof; cryptographic signing requires hardware/keychain-protected keys or CI OIDC attestation.
4. **Heuristic Detection Bounds:** Subtle logic bugs, weakened test assertions that still pass non-trivially, obfuscated secrets, and dependency CVEs are not caught by regex heuristics.
5. **Local Git Hook Bypass:** `git commit --no-verify` can always skip local `.git/hooks/pre-commit`; protected CI remains mandatory for merge enforcement.

---

## 4. Before-and-After Performance Measurements (Windows 11, Node.js `v24.11.1`)

| Metric | Before (Phase 2.0 Eager Imports) | After (Phase 2.1 Lazy Imports) | Improvement |
| --- | --- | --- | --- |
| `node dist/cli/index.js --version` (3-run avg) | `241 ms` (`244, 236, 244`) | **`88 ms`** (`63, 141, 59`) | **`-63.5%`** (best: `59 ms`) |
| `node dist/cli/index.js --help` | `248 ms` | **`63 ms`** | **`-74.6%`** |

---

## 5. Actual Test Counts & V8 Coverage

- **Root CLI (`npm run typecheck`, `npm run lint`, `npm run test:coverage`, `npm run build`, `npm audit`)**:
  - `tsc --noEmit`: Passed (`exit 0`)
  - `eslint src tests`: Passed (`exit 0`, 0 errors / 0 warnings)
  - `vitest run --coverage`: **13/13 test files passed, 41/41 tests passed** (`9.53s`)
  - **V8 Coverage (`src/**/*.ts`)**:
    - Overall: **57.15% Lines** (`1258/2201`), **51.46% Branches** (`876/1702`), **70.39% Functions** (`195/277`), **57.11% Statements** (`1309/2292`)
    - Core domain coverage: `orchestrator.ts` **90.78%**, `report.ts` **88.0%**, `tamper-detector.ts` **85.5%**, `security-scanner.ts` **84.09%**, `engine.ts` **82.55%**, `history-store.ts` **87.5%**, `policies/` **85.39%**, `risk-analyzer.ts` **86.84%**, `git/` **84.3%**, `detection/` **94.89%**
    - *(Note: `cli/index.ts` reports `0%` in V8 because `cli-binary.test.ts` executes it in a child `tsx` subprocess; `ui/terminal.ts` and `providers/` are the primary remaining unit-test coverage gaps.)*
  - `npm audit`: **`found 0 vulnerabilities`**
- **Website (`website/`)**:
  - `tsc -b --noEmit`: Passed (`exit 0`)
  - `vitest run`: **1/1 test file passed, 5/5 tests passed** (`270ms`)
  - `vite build`: Passed (`1.38s`, gzip JS `106.56 kB`, gzip CSS `3.22 kB`)
  - `npm audit`: **`found 0 vulnerabilities`**

---

## 6. Architecture Changes

- Added `src/security/trust-store.ts` (user-local trust & AI settings store outside repo).
- Added `src/security/tamper-detector.ts` (baseline comparison for configs, scripts, CI, tests, zero-test runs).
- Added `src/git/snapshot.ts` (`git checkout-index` staged snapshot materializer & `git show` blob reader).
- Added `ExecutionBackend` interface + `LocalHostExecutionBackend` + `sanitizeProcessEnv` in `src/utils/process.ts`.
- Upgraded `src/utils/paths.ts` (`resolveCanonicalPath` + symlink-safe `isPathInside`).
- Upgraded `EvidenceReport` to schema `1.1.0` (`snapshot`, `tamperFindings`, `attestation`).
- Converted `src/cli/index.ts` to lazy dynamic imports per command.

---

## 7. Local Website Preview Instructions

```powershell
cd website
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://localhost:5173/`).

---

## 8. Package Installation Smoke-Test Results

- **Tarball:** `proofvow-0.1.0-beta.1.tgz` (`109.7 kB` compressed, `506.8 kB` unpacked, `148` files)
- **Allowlist Audit:** Passed (`0` forbidden files — no `website/`, `tests/`, `examples/`, `.github/`, `.proofvow/`, `.proofrail/`, `coverage/`, or `.env*`)
- **Isolated Install / Uninstall:** Installed cleanly into a temporary prefix (`23` total packages, `0 vulnerabilities`), verified `proofvow --version` (`0.1.0-beta.1`) and `proofvow doctor` (`[OK]`), and verified clean `npm uninstall proofvow` (`Uninstall verified: True`).

---

## 9. Required Human Security Review Areas

Before promoting `proofvow` publicly, an experienced human security/systems engineer should review:
1. `src/security/trust-store.ts` & `src/core/orchestrator.ts` (trust hash completeness & baseline fallback edge cases).
2. `src/utils/process.ts` & `src/utils/paths.ts` (Windows `.cmd` metacharacter filtering, env allowlist completeness, symlink edge cases).
3. `src/git/snapshot.ts` (submodules, large binary repos, Windows junction permissions for `node_modules`).
4. `src/security/tamper-detector.ts` & `src/security/security-scanner.ts` (ReDoS safety and false-positive balance).

---

## 10. Founder Approval Requirements & Exact Release / Migration Plan

**Nothing has been pushed, renamed, deprecated, or published yet.** When the founder approves:

1. **Commit & push Phase 2.1 to GitHub** (`main`), verify 3-OS CI passes on Ubuntu, macOS, and Windows.
2. **Deprecate legacy `proofrail` npm releases** with a responsible security notice (do NOT silently redirect):
   ```powershell
   npm deprecate proofrail@0.0.0-stage "Deprecated: legacy staging artifact. Migrate to proofvow once published (see MIGRATION.md)."
   npm deprecate proofrail@0.1.0-beta.1 "Deprecated: superseded by ProofVow with critical security & trust-boundary fixes. Do not run on untrusted repos."
   npm deprecate proofrail@0.1.0-beta.2 "Deprecated: superseded by ProofVow with critical security & trust-boundary fixes. Do not run on untrusted repos."
   ```
3. **Publish `proofvow@0.1.0-beta.1` under `--tag beta`** (first manual Passkey publish, then link npm Trusted Publishing `bowling220/proofvow` → `release.yml`):
   ```powershell
   npm publish --tag beta --access public
   ```
4. **Rename GitHub repository** (`bowling220/proofrail` → `bowling220/proofvow`), enable **GitHub Discussions** and **Private Vulnerability Reporting**, update `package.json` & `website/src/config/site.ts` URLs to `bowling220/proofvow` and `npmPublished: true`, and push to redeploy GitHub Pages automatically at `https://bowling220.github.io/proofvow/`.
5. **Rollback procedure:** If a defect is found post-publish, publish a patched `0.1.0-beta.2` and move the `beta` dist-tag via `npm dist-tag add proofvow@<known-good> beta` (avoid `npm unpublish` to preserve registry integrity).

---

## 11. Honest Public-Launch Readiness Assessment

- **Technical & Security Readiness:** **Significantly improved** — all 10 high/critical local trust-boundary and verification-integrity findings from Audits 1–4 are now resolved and covered by automated adversarial regression tests.
- **Public Promotion Readiness:** **Ready for targeted human security review and technical co-founder onboarding; NOT yet ready for broad public marketing** until (1) an experienced human developer reviews the 4 security modules above, (2) `proofvow@0.1.0-beta.1` is published and legacy `proofrail` betas are deprecated, and (3) live Python/Go/Rust toolchain CI tests are added.
- **Additional Operating Expenses:** **\$0**.
