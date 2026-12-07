import { Link } from 'react-router-dom';
import { CodeBlock } from '../components/CodeBlock';
import { WorkflowDiagram } from '../components/WorkflowDiagram';
import { usePageTitle } from '../hooks/usePageTitle';

const CAPABILITY_MATRIX = [
  {
    area: 'Git repository & diff intelligence',
    status: 'Implemented',
    details: 'Staged, unstaged, untracked, renames, deletions, base-ref diffs, detached HEAD, empty repos, non-Git fallback.',
  },
  {
    area: 'JS / TS project & monorepo detection',
    status: 'Implemented',
    details: 'npm, pnpm, Yarn, Bun lockfiles, workspaces, Vitest/Jest/ESLint/Biome/Prettier/TypeScript script discovery.',
  },
  {
    area: 'Independent verification engine',
    status: 'Implemented',
    details: 'Real exit codes, timeouts, SIGINT cancellation, sequential/parallel modes, explicit trust gate, no shell interpolation.',
  },
  {
    area: 'Deterministic change-risk analysis',
    status: 'Implemented',
    details: '13 offline heuristic risk categories including auth, migrations, payments, CI/CD, deleted tests, and destructive ops.',
  },
  {
    area: 'Local security heuristics & redaction',
    status: 'Implemented',
    details: 'Secret pattern detection, .env checks, suspicious lifecycle scripts, unsafe code patterns, automatic redaction.',
  },
  {
    area: 'Zod-validated .proofrail.yml policies',
    status: 'Implemented',
    details: 'Path-specific required checks, severity thresholds, custom checks, and ignore globs.',
  },
  {
    area: 'Out-of-repo user trust store & env sanitization',
    status: 'Implemented',
    details: 'Approvals live in ~/.config/proofvow/trust.json pinned to command/config hashes; repo trusted: true is ignored; secret env vars stripped from subprocesses.',
  },
  {
    area: 'Exact staged snapshot & tamper detection',
    status: 'Implemented',
    details: '--staged materializes the Git index via git checkout-index; detects modified configs/scripts/CI, no-op scripts, deleted/skipped tests, zero-test runs, and mid-run file mutations.',
  },
  {
    area: 'Fail-closed verification & semantic exit codes',
    status: 'Implemented',
    details: 'Incomplete/unavailable checks exit non-zero (7); tamper findings exit 8; symlinks escaping repo root are rejected via realpath.',
  },
  {
    area: 'Evidence reports & user-local history',
    status: 'Implemented',
    details: 'Schema 1.1.0 JSON stored outside repo by default, plus Terminal, Markdown, HTML, and SARIF 2.1.0 exports with pre/post SHA-256 fingerprints.',
  },
  {
    area: 'GitHub Actions PR gate (proofvow ci init)',
    status: 'Implemented',
    details: 'Generates least-privilege .github/workflows/proofvow.yml with PR diff checks, Step Summary, and artifact uploads.',
  },
  {
    area: 'Optional loopback-only Ollama explanations',
    status: 'Implemented',
    details: 'Advisory-only local explanations via proofvow explain --ai; non-loopback endpoints blocked unless explicitly approved by user.',
  },
  {
    area: 'Python, Go, and Rust adapters',
    status: 'Experimental',
    details: 'Discovers pytest/mypy/ruff, go test/vet/build, and cargo test/check/clippy/fmt/build without auto-installing toolchains.',
  },
  {
    area: 'Team dashboards & signed attestations',
    status: 'Planned (Phase 3)',
    details: 'Org-wide policies, centralized history, and cryptographically signed CI attestations planned after community validation.',
  },
] as const;

export function ProductPage() {
  usePageTitle('Product');

  return (
    <section className="section" style={{ borderTop: 'none', paddingTop: 48 }}>
      <div className="container">
        <div className="eyebrow">Product Overview</div>
        <h1 className="h1" style={{ fontSize: 'clamp(2rem, 3.8vw, 2.9rem)' }}>
          An independent verification layer for modern codebases
        </h1>
        <p className="lead">
          AI coding agents optimize for generating changes quickly. Proofrail optimizes for
          proving whether those changes actually build, pass tests, respect repository policies,
          and avoid obvious security or risk regressions.
        </p>

        <div style={{ marginTop: 36 }}>
          <WorkflowDiagram />
        </div>

        <div style={{ marginTop: 48 }}>
          <h2 className="h2" style={{ marginBottom: 16 }}>
            Implemented vs. Planned Capabilities
          </h2>
          <p className="muted" style={{ marginBottom: 20 }}>
            Derived directly from the current Phase 1 CLI source code. We never present unreleased
            features as available today.
          </p>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Capability</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {CAPABILITY_MATRIX.map((row) => (
                  <tr key={row.area}>
                    <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{row.area}</td>
                    <td>
                      <span
                        className={`badge ${row.status === 'Implemented' ? 'badge-implemented' : 'badge-planned'}`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="muted">{row.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid-2" style={{ marginTop: 48, alignItems: 'start' }}>
          <div className="panel">
            <div className="eyebrow">Policy Example</div>
            <h3 className="h3" style={{ marginBottom: 12 }}>
              Encode team standards in .proofrail.yml
            </h3>
            <p className="muted" style={{ fontSize: '0.92rem', marginBottom: 16 }}>
              Require specific checks whenever sensitive paths change. If a required check is
              skipped, unavailable, or fails, Proofrail flags a policy violation and exits with a
              dedicated non-zero exit code.
            </p>
            <Link to="/docs" className="btn btn-secondary btn-sm">
              Read Configuration Docs
            </Link>
          </div>

          <CodeBlock
            title=".proofrail.yml"
            code={`version: 1
trusted: true
policies:
  - name: Authentication changes
    paths:
      - "src/auth/**"
    require:
      - tests
      - typecheck
    severity: high
  - name: Dependency changes
    paths:
      - "package.json"
      - "package-lock.json"
    require:
      - build
    severity: medium`}
          />
        </div>
      </div>
    </section>
  );
}
