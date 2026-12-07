import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileCheck2,
  GitBranch,
  Lock,
  ShieldAlert,
  SlidersHorizontal,
  Terminal,
} from 'lucide-react';
import { CodeBlock } from '../components/CodeBlock';
import { InteractiveTerminal } from '../components/InteractiveTerminal';
import { WorkflowDiagram } from '../components/WorkflowDiagram';
import { SITE } from '../config/site';
import { usePageTitle } from '../hooks/usePageTitle';

const COMPATIBLE_TOOLS = [
  'Gemini CLI',
  'OpenAI Codex',
  'Claude Code',
  'Cursor',
  'GitHub Copilot',
  'OpenCode',
  'Human-written code',
] as const;

const FEATURES = [
  {
    icon: CheckCircle2,
    title: 'Independent verification',
    status: 'Implemented',
    description:
      'Runs actual tests, builds, type checks, lint checks, and custom commands with real exit codes instead of trusting an AI-generated summary.',
  },
  {
    icon: GitBranch,
    title: 'Git intelligence',
    status: 'Implemented',
    description:
      'Inspects staged, unstaged, untracked, and base-branch diffs, plus package managers, monorepo workspaces, and changed line counts.',
  },
  {
    icon: ShieldAlert,
    title: 'Risk detection',
    status: 'Implemented',
    description:
      'Deterministic offline heuristics flag sensitive changes in authentication, migrations, payments, dependencies, CI/CD, and deleted tests.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Project policies',
    status: 'Implemented',
    description:
      'Define Zod-validated .proofvow.yml rules tying sensitive paths to required verification checks and configurable severity thresholds.',
  },
  {
    icon: FileCheck2,
    title: 'Evidence reports',
    status: 'Implemented',
    description:
      'Saves structured JSON records under .proofvow/reports/ with exit codes, durations, SHA-256 drift fingerprints, and local history.',
  },
  {
    icon: Lock,
    title: 'Local-first privacy',
    status: 'Implemented',
    description:
      'Runs completely offline after install with zero telemetry, no mandatory accounts, secret redaction, and explicit trust gating.',
  },
  {
    icon: Cpu,
    title: 'Optional AI',
    status: 'Optional · Ollama',
    description:
      'Optional local Ollama provider explains findings and suggests next steps without ever determining whether a check passed.',
  },
  {
    icon: Terminal,
    title: 'Developer workflow',
    status: 'Implemented',
    description:
      'Built for terminal-native workflows with JSON output, dry-run previews, non-TTY support, NO_COLOR compliance, and meaningful exit codes.',
  },
] as const;

export function HomePage() {
  usePageTitle();

  return (
    <>
      {/* Hero */}
      <section className="hero grid-bg">
        <div className="container">
          <div className="hero-layout">
            <div>
              <div className="status-pill" style={{ marginBottom: 22 }}>
                <span className="status-dot" aria-hidden="true" />
                <span>{SITE.statusBadge}</span>
              </div>

              <h1 className="h1">{SITE.headline}</h1>

              <p className="lead">
                ProofVow independently verifies your code changes against exact Git snapshots,
                detects policy and test tampering, enforces user-controlled trust, and generates
                structured evidence — regardless of which coding agent wrote the code.
              </p>

              <div className="hero-cta">
                <Link to="/teams-demo" className="btn btn-primary">
                  Explore Teams Demo
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link to="/demo" className="btn btn-secondary">
                  CLI Replay
                </Link>
                <a
                  href={SITE.githubRepoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary"
                >
                  View on GitHub
                </a>
              </div>

              <div className="hero-meta">
                <span>Local-first CLI (Node.js 22+)</span>
                <span>Zero telemetry</span>
                <span>Windows · macOS · Linux</span>
              </div>
            </div>

            <div>
              <InteractiveTerminal initialScenario="proofrail-self-check" compact />
            </div>
          </div>
        </div>
      </section>

      {/* Product Compatibility */}
      <section className="section-compact">
        <div className="container">
          <div className="eyebrow">Agent-Independent Layer</div>
          <h2 className="h2">Works alongside any coding workflow</h2>
          <p className="lead" style={{ maxWidth: '68ch' }}>
            Because ProofVow operates directly on your local Git repository and project scripts,
            it verifies changes identically regardless of which AI agent or editor produced them.
          </p>

          <div className="compat-grid">
            {COMPATIBLE_TOOLS.map((tool) => (
              <div key={tool} className="compat-item">
                {tool}
              </div>
            ))}
          </div>

          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 14 }}>
            Names are listed to illustrate Git-based workflow compatibility. ProofVow has no
            official partnership with or endorsement from these tool vendors.
          </p>
        </div>
      </section>

      {/* How It Works */}
      <section className="section">
        <div className="container">
          <div className="eyebrow">How It Works</div>
          <h2 className="h2">Three steps from diff to verifiable evidence</h2>
          <p className="lead" style={{ marginBottom: 32 }}>
            ProofVow sits between code generation and your commit or pull request.
          </p>

          <WorkflowDiagram />

          <div className="grid-3" style={{ marginTop: 24 }}>
            <div className="panel">
              <div className="eyebrow">01 — Make changes</div>
              <h3 className="h3">Develop normally</h3>
              <p className="muted" style={{ marginTop: 10, fontSize: '0.93rem' }}>
                Write or generate code with Gemini CLI, Codex, Claude Code, Cursor, or by hand.
                ProofVow requires no editor plugins or agent lock-in.
              </p>
            </div>

            <div className="panel">
              <div className="eyebrow">02 — Run ProofVow</div>
              <h3 className="h3">Execute real verification</h3>
              <p className="muted" style={{ marginTop: 10, fontSize: '0.93rem' }}>
                ProofVow inspects your Git diff, applies project policies, scans for risks and
                secrets, and runs your actual test, typecheck, lint, and build commands.
              </p>
            </div>

            <div className="panel">
              <div className="eyebrow">03 — Review the evidence</div>
              <h3 className="h3">Ship on proof, not claims</h3>
              <p className="muted" style={{ marginTop: 10, fontSize: '0.93rem' }}>
                Inspect clear pass/fail outcomes, redacted security alerts, policy violations, and
                a local SHA-256-fingerprinted JSON report before committing or merging.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Product Features */}
      <section className="section">
        <div className="container">
          <div className="eyebrow">Core Capabilities</div>
          <h2 className="h2">Built for evidence, safety, and honesty</h2>
          <p className="lead" style={{ marginBottom: 32 }}>
            Every capability below reflects the actual ProofVow CLI implementation—never fabricated
            results, never marking skipped checks as passed.
          </p>

          <div className="grid-4">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <Icon size={18} color="#34d399" aria-hidden="true" />
                    <span className="badge badge-implemented">{feat.status}</span>
                  </div>
                  <h3 className="h3">{feat.title}</h3>
                  <p className="muted" style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.58 }}>
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Installation Quick Start */}
      <section className="section">
        <div className="container">
          <div className="grid-2" style={{ alignItems: 'center' }}>
            <div>
              <div className="eyebrow">Quick Start · Development Beta</div>
              <h2 className="h2">Verify locally in 60 seconds</h2>
              <p className="lead">
                ProofVow <code>0.1.0-beta.1</code> is a development beta awaiting independent
                security review and is <strong>not yet published on npm</strong>. Build from source
                with Node.js 22+ on Windows, macOS, or Linux with zero accounts and zero telemetry.
              </p>
              <p
                style={{
                  marginTop: 14,
                  padding: '12px 14px',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-default)',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.88rem',
                  color: 'var(--text-secondary)',
                }}
              >
                <strong style={{ color: 'var(--text-primary)' }}>Legacy Proofrail Warning:</strong>{' '}
                Do not install legacy <code>proofrail</code> npm releases (<code>0.1.0-beta.1</code>{' '}
                / <code>0.1.0-beta.2</code>). They contain known security and verification-integrity
                limitations resolved in ProofVow.
              </p>
              <div style={{ display: 'flex', gap: 12, marginTop: 24, flexWrap: 'wrap' }}>
                <Link to="/docs" className="btn btn-primary">
                  Read Documentation
                </Link>
                <a
                  href={SITE.githubRepoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary"
                >
                  View Source on GitHub
                </a>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <CodeBlock
                title="Build & install from source (available now)"
                code={`git clone ${SITE.githubRepoUrl}.git\ncd proofvow\nnpm install && npm run build && npm link\nproofvow --version`}
              />
              <CodeBlock
                title="Planned global npm workflow (NOT yet published)"
                code={`# Not yet published on npm — awaits independent security review\nnpm install -g proofvow@beta\ncd your-project\nproofvow init\nproofvow trust\nproofvow check`}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Community & Co-Founder CTA */}
      <section className="section">
        <div className="container">
          <div className="panel-highlight" style={{ padding: '36px 32px' }}>
            <div className="eyebrow">Open Source &amp; Technical Co-Founder</div>
            <h2 className="h2">Help build the future of trustworthy AI development.</h2>
            <p className="lead">
              ProofVow is an early-stage, bootstrapped open-source startup. We are looking for
              security researchers, early testers, and a hands-on technical co-founder.
            </p>
            <div style={{ display: 'flex', gap: 12, marginTop: 24, flexWrap: 'wrap' }}>
              <Link to="/community" className="btn btn-primary">
                Join the Community
              </Link>
              <Link to="/about" className="btn btn-secondary">
                About ProofVow
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
