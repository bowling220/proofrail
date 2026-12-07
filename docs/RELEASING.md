# Proofrail Release Process

This document defines the repeatable release workflow for publishing Proofrail to npm and GitHub Releases.

## 1. Pre-Release Checklist

1. Confirm all changes are merged cleanly on `main`.
2. Update `version` in `package.json` (e.g. `0.1.0-beta.1` for public beta, `0.1.0` for stable).
3. Update `CHANGELOG.md` with accurate release notes.
4. Run full local verification:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   npm audit --omit=dev
   ```
5. Verify tarball contents and installation in an isolated directory:
   ```bash
   npm pack
   # Inspect included files and test installing the .tgz in a temporary directory
   ```
6. Verify cross-platform CI passes on Ubuntu, Windows, and macOS.

## 2. Publishing Beta Releases (`--tag beta`)

Beta releases MUST be published under the `beta` distribution tag—never overwrite `latest` with an unverified prerelease.

### Option A: Automated npm Trusted Publishing (OIDC via GitHub Actions — Recommended)

1. In npmjs.com → Package Settings → **Trusted Publishers**, link `bowling220/proofrail` and workflow `.github/workflows/release.yml`.
2. Push a version tag (e.g. `git tag v0.1.0-beta.1 && git push origin v0.1.0-beta.1`).
3. GitHub Actions runs typecheck, lint, tests, build, `npm pack` verification, and publishes via OIDC with provenance (`--provenance`)—requiring **zero long-lived npm tokens**.

### Option B: Manual Founder Publish (First Release)

```bash
npm login
npm publish --tag beta --access public
```

## 3. Promoting a Verified Beta to `latest`

Once the beta has been validated by early users:

1. Bump `package.json` from `0.1.0-beta.x` to `0.1.0` (or promote an existing dist-tag with `npm dist-tag add proofrail@0.1.0 latest`).
2. Tag `v0.1.0` and publish under `latest`.
3. Create the GitHub Release and update `website/src/config/site.ts` (`npmPublished: true`).
