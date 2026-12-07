import { usePageTitle } from '../hooks/usePageTitle';

const FAQS = [
  {
    q: 'Is Proofrail an AI coding agent?',
    a: 'No. Proofrail does not write code for you. It is an independent, local-first verification CLI that runs real checks, deterministic risk analysis, security heuristics, and project policies on code written by AI agents or humans.',
  },
  {
    q: 'Does Proofrail require an AI model, API key, or cloud account?',
    a: 'No. All core functionality runs locally and offline after installation with zero accounts, zero paid APIs, and zero telemetry. Optional local Ollama explanations are supported via proofrail explain --ai, but AI never decides whether checks pass.',
  },
  {
    q: 'Does Proofrail send my source code anywhere?',
    a: 'Never. Source code, Git diffs, command output, and JSON evidence reports stay on your local machine under .proofrail/reports/.',
  },
  {
    q: 'Can I install Proofrail from npm right now?',
    a: 'Not yet. Public npm distribution is planned for Phase 2 after founder review. Today you can clone the repository and install locally using npm install && npm run build && npm link.',
  },
  {
    q: 'Does Proofrail guarantee my code is bug-free or completely secure?',
    a: 'No. Passing checks prove that configured commands exited with code 0 at verification time, and built-in security checks are lightweight local heuristics—not a complete security audit. Unsigned local reports use SHA-256 fingerprints to detect drift, not cryptographic tamper-proofing.',
  },
  {
    q: 'How does Proofrail prevent untrusted repositories from running malicious scripts?',
    a: 'Proofrail refuses to execute discovered or configured project commands unless you pass --trust, confirm interactively, or explicitly set trusted: true in .proofrail.yml after reviewing the repository.',
  },
  {
    q: 'Which languages and package managers are supported today?',
    a: 'Phase 1 provides first-class detection for JavaScript and TypeScript projects using npm, pnpm, Yarn, and Bun (including monorepo workspaces). Python, Rust, and Go repositories are recognized by GenericAdapter and can be verified today via customChecks in .proofrail.yml while dedicated adapters are built in Phase 2.',
  },
] as const;

export function FaqPage() {
  usePageTitle('FAQ');

  return (
    <section className="section" style={{ borderTop: 'none', paddingTop: 48 }}>
      <div className="container">
        <div className="eyebrow">Frequently Asked Questions</div>
        <h1 className="h1" style={{ fontSize: 'clamp(2rem, 3.8vw, 2.9rem)' }}>
          Straight answers about Proofrail
        </h1>
        <p className="lead" style={{ marginBottom: 36 }}>
          Clear explanations of what Proofrail does, what it does not do, and how it protects your
          workflow.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {FAQS.map((item) => (
            <div key={item.q} className="panel">
              <h2 className="h3">{item.q}</h2>
              <p className="muted" style={{ marginTop: 8, marginBottom: 0, fontSize: '0.94rem' }}>
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
