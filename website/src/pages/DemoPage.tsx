import { Link } from 'react-router-dom';
import { InteractiveTerminal } from '../components/InteractiveTerminal';
import { WorkflowDiagram } from '../components/WorkflowDiagram';
import { usePageTitle } from '../hooks/usePageTitle';

export function DemoPage() {
  usePageTitle('Interactive Demo');

  return (
    <section className="section" style={{ borderTop: 'none', paddingTop: 48 }}>
      <div className="container">
        <div className="eyebrow">Interactive Demo &amp; How It Works</div>
        <h1 className="h1" style={{ fontSize: 'clamp(2rem, 3.8vw, 2.9rem)' }}>
          Experience Proofrail in your browser
        </h1>
        <p className="lead" style={{ marginBottom: 28 }}>
          Switch between five realistic verification scenarios, type Proofrail CLI commands
          directly, navigate history with Up/Down arrow keys, or click suggested commands below.
          This is a safe browser simulation—no visitor files or shell commands are accessed.
        </p>

        <InteractiveTerminal initialScenario="policy-violation" />

        <div className="grid-3" style={{ marginTop: 28 }}>
          <div className="panel">
            <h2 className="h3">Try failure &amp; security scenarios</h2>
            <p className="muted" style={{ fontSize: '0.9rem', marginTop: 8 }}>
              Switch tabs to <strong>Broken Build</strong>, <strong>Security Finding</strong>, or{' '}
              <strong>Missing Tests</strong> to see how Proofrail redacts secrets and refuses to
              mark skipped checks as passing.
            </p>
          </div>
          <div className="panel">
            <h2 className="h3">Inspect machine-readable evidence</h2>
            <p className="muted" style={{ fontSize: '0.9rem', marginTop: 8 }}>
              Run <code>proofrail report</code> or <code>proofrail check --json</code> to inspect
              the structured evidence schema and SHA-256 drift fingerprint.
            </p>
          </div>
          <div className="panel">
            <h2 className="h3">Run it on your own repo</h2>
            <p className="muted" style={{ fontSize: '0.9rem', marginTop: 8 }}>
              Ready to test the real CLI locally? Follow the verified development setup in our{' '}
              <Link to="/docs" style={{ color: 'var(--accent-bright)', textDecoration: 'underline' }}>
                Documentation
              </Link>
              .
            </p>
          </div>
        </div>

        <div style={{ marginTop: 48 }}>
          <div className="eyebrow">Verification Pipeline</div>
          <h2 className="h2" style={{ marginBottom: 20 }}>
            How Proofrail fits your workflow
          </h2>
          <WorkflowDiagram />
        </div>
      </div>
    </section>
  );
}
