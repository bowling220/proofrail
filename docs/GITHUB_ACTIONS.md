# GitHub Actions Integration Guide

Proofrail can act as an automated pull-request verification gate using GitHub Actions.

## Quick Setup

Generate a ready-to-review workflow file in your repository:

```bash
proofrail ci init
```

This creates `.github/workflows/proofrail.yml` tailored to your detected project language and package manager. Proofrail **never pushes workflow files or alters GitHub repository settings automatically**—review the generated file and commit it when ready.

## Security Design

The generated workflow follows GitHub Actions security best practices:

- **Least privilege**: Requests only `permissions: contents: read`.
- **Safe PR trigger**: Uses `on: pull_request` (never `pull_request_target`), so untrusted fork pull requests cannot access repository secrets.
- **Evidence artifacts**: Uploads `.proofrail/reports/` and a Markdown summary to the GitHub Actions Step Summary (`$GITHUB_STEP_SUMMARY`) even when checks fail (`if: always()`).

## Making Proofrail a Required PR Check

1. Commit and push `.github/workflows/proofrail.yml` to your default branch.
2. Open **Settings → Branches → Branch protection rules** (or **Rulesets**) on GitHub.
3. Enable **Require status checks to pass before merging** and select **Proofrail PR Gate**.
