# ProofVow Business Model

> **Note:** All commercial tiers and pricing ranges below are **provisional hypotheses**, not validated market prices. No paid features, accounts, telemetry, or billing infrastructure exist in Phase 2.1.

## Mission

Bring independent verification and accountability to AI-assisted software development while keeping the local developer CLI permanently free and open source.

## Editions

### Community Edition — Free (Open Source, MIT)

- Full local verification CLI (`proofvow`).
- Out-of-repo user trust store, env sanitization, symlink guards, and tamper detection.
- Exact `--staged` snapshot verification and fail-closed exit codes.
- Project policies (`.proofvow.yml`), risk/security heuristics, and JSON/Markdown/HTML/SARIF reports.
- Zero accounts, zero telemetry, zero paid APIs.

### Future Teams Edition — Proposed \$15–\$25 / active seat / month *(Planned — Phase 3)*

*(Note: The earlier proposed individual paid subscription has been removed; individual developers keep the CLI permanently free.)*

Potential features to validate with real teams before building:

- Organization-wide tamper-proof policy enforcement across repositories.
- Centralized verification history and team dashboards.
- Cryptographically signed PR evidence attestations (GitHub App / CI OIDC).
- Team workflow integrations and failure analytics.

### Future Enterprise Edition — Custom Licensing *(Planned — Phase 3)*

- Self-hosted Docker / Kubernetes deployment (zero founder cloud hosting cost).
- SAML / OIDC SSO, RBAC, and audit logs.
- Compliance-ready verification audit exports (SOC 2 / ISO 27001).
- Dedicated commercial support.
