import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';

export function AboutPage() {
  usePageTitle('About');

  return (
    <section className="section" style={{ borderTop: 'none', paddingTop: 48 }}>
      <div className="container">
        <div className="eyebrow">About Proofrail</div>
        <h1 className="h1" style={{ fontSize: 'clamp(2rem, 3.8vw, 2.9rem)' }}>
          Trust the evidence, not the agent.
        </h1>
        <p className="lead">
          Proofrail started from a simple observation: AI coding agents are getting dramatically
          faster at generating code, while engineering teams still need independent, local,
          reproducible proof that changes actually work and respect repository boundaries.
        </p>

        <div className="grid-2" style={{ marginTop: 36 }}>
          <div className="panel">
            <h2 className="h3">What we believe</h2>
            <ul style={{ marginTop: 12, paddingLeft: 20, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <li>Verification should be independent of the tool that generated the code.</li>
              <li>Core developer verification must remain local-first, offline-capable, and free.</li>
              <li>Honest reporting beats false confidence: skipped checks are never passing checks.</li>
              <li>Security boundaries (trust gates, no shell interpolation, secret redaction) belong in the core from day one.</li>
            </ul>
          </div>

          <div className="panel">
            <h2 className="h3">Current stage</h2>
            <p className="muted" style={{ marginTop: 12, fontSize: '0.94rem' }}>
              Proofrail is an early-stage, bootstrapped open-source project currently completing
              Phase 1 (Foundation). There are no paid investors, fabricated metrics, or hidden
              telemetry. Our focus is shipping a dependable CLI, attracting early testers, and
              finding a hands-on technical co-founder.
            </p>
            <div style={{ marginTop: 18 }}>
              <Link to="/community" className="btn btn-primary btn-sm">
                Learn About Joining Proofrail
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
