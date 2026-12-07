import { usePageTitle } from '../hooks/usePageTitle';

export function PrivacyPage() {
  usePageTitle('Privacy');

  return (
    <section className="section" style={{ borderTop: 'none', paddingTop: 48 }}>
      <div className="container">
        <div className="eyebrow">Privacy Policy</div>
        <h1 className="h1" style={{ fontSize: 'clamp(2rem, 3.8vw, 2.9rem)' }}>
          Local-first by architecture
        </h1>
        <p className="lead" style={{ marginBottom: 32 }}>
          Proofrail is designed so you do not have to trust us with your source code.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="panel">
            <h2 className="h3">1. The Proofrail CLI</h2>
            <p className="muted" style={{ marginTop: 8, marginBottom: 0, fontSize: '0.94rem' }}>
              The Proofrail CLI runs locally on your machine. It collects zero telemetry, makes zero
              network requests during core verification, and never uploads source code, diffs, or
              evidence reports. Detected secrets are redacted from terminal output and saved local
              reports by default.
            </p>
          </div>

          <div className="panel">
            <h2 className="h3">2. Optional Local AI (Ollama)</h2>
            <p className="muted" style={{ marginTop: 8, marginBottom: 0, fontSize: '0.94rem' }}>
              If you explicitly enable Ollama in .proofrail.yml or run <code>proofrail explain --ai</code>,
              Proofrail sends a concise verification summary only to your configured local Ollama
              endpoint (default <code>http://127.0.0.1:11434</code>).
            </p>
          </div>

          <div className="panel">
            <h2 className="h3">3. This Website</h2>
            <p className="muted" style={{ marginTop: 8, marginBottom: 0, fontSize: '0.94rem' }}>
              This website is a static application hosted on GitHub Pages. It uses no cookies, no
              advertising trackers, no user accounts, and no backend servers. The interactive
              terminal runs entirely in your browser on pre-defined simulated scenarios and never
              accesses your local filesystem.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
