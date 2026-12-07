# Migrating from Proofrail to ProofVow

Proofrail has been rebranded to **ProofVow** (`proofvow`) in Phase 2.1 alongside major security and verification-integrity hardening.

## Backward Compatibility Built Into ProofVow

- **Legacy `.proofrail.yml`:** ProofVow automatically reads `.proofrail.yml` if `.proofvow.yml` does not exist yet, and prints a non-blocking migration notice.
- **Legacy `.proofrail/reports/`:** `proofvow history` and `proofvow report` continue to read existing JSON reports from `.proofrail/reports/` alongside `.proofvow/reports/` and the new user-local store.
- **Legacy Git Hooks:** `proofvow hook uninstall` safely removes older `# proofrail-managed-hook` pre-commit hooks, and `proofvow hook install` upgrades them cleanly.

## Step-by-Step Migration

1. **Uninstall legacy `proofrail` (once `proofvow@beta` is published by the founder):**
   ```bash
   npm uninstall -g proofrail
   npm install -g proofvow@beta
   ```
2. **Rename your repository configuration file:**
   ```bash
   git mv .proofrail.yml .proofvow.yml
   ```
3. **Remove `trusted: true` from `.proofvow.yml` (if present):**
   Repository files can no longer self-authorize command execution. Approve your repository once in your user-local trust store:
   ```bash
   proofvow trust
   ```
4. **Update `.gitignore`:**
   Add `.proofvow/` (you can keep `.proofrail/` listed if teammates still have old local reports).
5. **Update GitHub Actions workflow (if generated previously):**
   Replace `.github/workflows/proofrail.yml` with `proofvow ci init`.
6. **Upgrade pre-commit hook (if installed):**
   ```bash
   proofvow hook install
   ```

## Security Notice for Existing `proofrail@0.1.0-beta.1` / `0.1.0-beta.2` Users

Earlier `proofrail` prereleases allowed `trusted: true` and arbitrary `ai.endpoint` URLs inside `.proofrail.yml`, did not resolve symlinks in `isPathInside`, and executed `--staged` against the working tree. Users should upgrade to `proofvow` once published and avoid running legacy `proofrail` on untrusted repositories.
