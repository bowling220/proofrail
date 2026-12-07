import { CheckCircle2, Circle } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';

const PHASES = [
  {
    phase: 'Phase 1',
    title: 'Foundation',
    status: 'Completed',
    implemented: true,
    summary:
      'Deliver a reliable, local-first, open-source CLI with real verification execution, risk analysis, security heuristics, policies, and evidence reports.',
    items: [
      { label: 'Core CLI (interactive home, check, init, status, history, report, explain, config, doctor)', done: true },
      { label: 'Git analysis (staged, unstaged, untracked, base ref, detached HEAD, empty/non-Git fallback)', done: true },
      { label: 'Verification engine (real exit codes, timeouts, cancellation, sequential/parallel, trust gate)', done: true },
      { label: 'Security heuristics (secrets, .env, lifecycle scripts, unsafe code, redaction)', done: true },
      { label: 'Project policies (Zod-validated .proofrail.yml & path-based check enforcement)', done: true },
      { label: 'Evidence reports (schema 1.0.0 JSON, SHA-256 drift fingerprint, local file history)', done: true },
    ],
  },
  {
    phase: 'Phase 2',
    title: 'Public Beta & Security Hardening (ProofVow)',
    status: 'In Progress (0.1.0-beta.1 Prepared · Human Review Needed)',
    implemented: true,
    summary:
      'Rebrand to ProofVow, close critical trust-boundary and verification-integrity gaps, add multi-language adapters, and prepare for public promotion after human security review.',
    items: [
      { label: 'Out-of-repo user trust store, env sanitization, realpath symlink guard, loopback-only AI', done: true },
      { label: 'Exact --staged Git index snapshot, pre/post drift detection, policy/script/test tamper detection', done: true },
      { label: 'Fail-closed exit codes (incomplete = exit 7, tamper = exit 8) & lazy CLI imports', done: true },
      { label: 'GitHub Actions PR gate (proofvow ci init), pre-commit hooks, Markdown/HTML/SARIF reports', done: true },
      { label: 'Experimental Python, Go, and Rust adapters', done: true },
      { label: 'Experienced human security review & ProofVow npm publish', done: false },
    ],
  },
  {
    phase: 'Phase 3',
    title: 'Commercial Expansion',
    status: 'Planned (Not Started)',
    implemented: false,
    summary:
      'Sustainable open-core monetization through validated Pro and Team capabilities.',
    items: [
      { label: 'Professional features (advanced analysis & historical trends)', done: false },
      { label: 'Team collaboration and shared dashboards', done: false },
      { label: 'AI agent usage and verification-rate analytics', done: false },
      { label: 'Organization-wide policies and signed attestations', done: false },
      { label: 'Commercial & enterprise integrations', done: false },
    ],
  },
] as const;

export function RoadmapPage() {
  usePageTitle('Roadmap');

  return (
    <section className="section" style={{ borderTop: 'none', paddingTop: 48 }}>
      <div className="container">
        <div className="eyebrow">Public Roadmap</div>
        <h1 className="h1" style={{ fontSize: 'clamp(2rem, 3.8vw, 2.9rem)' }}>
          Three focused phases, grounded in reality
        </h1>
        <p className="lead" style={{ marginBottom: 36 }}>
          Completion indicators below reflect actual repository progress—no fabricated percentages
          or premature claims.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {PHASES.map((p) => (
            <div key={p.phase} className={p.implemented ? 'panel-highlight' : 'panel'}>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  marginBottom: 10,
                }}
              >
                <div>
                  <span className="eyebrow" style={{ marginBottom: 4 }}>
                    {p.phase}
                  </span>
                  <h2 className="h2" style={{ fontSize: '1.5rem' }}>
                    {p.phase} — {p.title}
                  </h2>
                </div>
                <span className={`badge ${p.implemented ? 'badge-implemented' : 'badge-planned'}`}>
                  {p.status}
                </span>
              </div>

              <p className="muted" style={{ fontSize: '0.94rem', marginBottom: 18 }}>
                {p.summary}
              </p>

              <ul
                style={{
                  listStyle: 'none',
                  padding: 0,
                  margin: 0,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                  gap: 10,
                }}
              >
                {p.items.map((item) => (
                  <li
                    key={item.label}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      fontSize: '0.9rem',
                      color: item.done ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {item.done ? (
                      <CheckCircle2
                        size={16}
                        color="#34d399"
                        style={{ marginTop: 3, flexShrink: 0 }}
                        aria-label="Implemented"
                      />
                    ) : (
                      <Circle
                        size={16}
                        color="#71717a"
                        style={{ marginTop: 3, flexShrink: 0 }}
                        aria-label="Planned"
                      />
                    )}
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
