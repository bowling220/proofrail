import { usePageTitle } from '../hooks/usePageTitle';

const FAQS = [
  {
    q: 'Is ProofVow an AI coding agent?',
    a: 'No. ProofVow does not write code for you. It is an independent, local-first verification CLI that runs real checks, tamper detection, risk/security heuristics, and baseline policies on code written by AI agents or humans.',
  },
  {
    q: 'Does ProofVow require an AI model, API key, or cloud account?',
    a: 'No. All core functionality runs locally and offline after installation with zero accounts, zero paid APIs, and zero telemetry. Optional loopback-only Ollama explanations are supported via proofvow explain --ai, and AI never determines pass/fail.',
  },
  {
    q: 'Can a repository set trusted: true in .proofvow.yml to bypass execution approval?',
    a: 'No. ProofVow ignores repository-level trusted: true settings. Execution trust is stored exclusively in your user-local trust store (~/.config/proofvow/trust.json) and automatically invalidates if scripts, commands, or config change.',
  },
  {
    q: 'Can I install ProofVow from npm right now?',
    a: 'ProofVow 0.1.0-beta.1 is prepared and verified locally; npm publication awaits founder approval. Today you can build and link directly from source with Node.js 22+.',
  },
  {
    q: 'Does ProofVow guarantee my code is bug-free or completely secure?',
    a: 'No. Passing checks prove configured commands exited cleanly at verification time. Heuristic security and tamper checks cannot catch every logic bug or vulnerability, temporary Git snapshots are not a kernel sandbox, and unsigned local reports are not cryptographically tamper-proof.',
  },
  {
    q: 'What happened to the earlier Proofrail name?',
    a: 'During our Phase 2 brand audit we identified existing projects using "ProofRail™" in the adjacent AI evidence space, so we rebranded to ProofVow while keeping automatic fallback reading for legacy .proofrail.yml configs and reports.',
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
