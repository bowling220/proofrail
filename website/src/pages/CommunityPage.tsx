import { ExternalLink } from 'lucide-react';
import { SITE } from '../config/site';
import { usePageTitle } from '../hooks/usePageTitle';

const COFOUNDER_SKILLS = [
  'TypeScript and Node.js systems engineering',
  'Git internals (index, worktrees, diffs, hooks, shallow clones)',
  'Application security & threat modeling',
  'CI/CD security (GitHub Actions OIDC, supply-chain hardening)',
  'Cross-platform developer tooling (Windows, macOS, Linux)',
  'Process isolation & sandboxing',
  'Open-source maintenance & community PR review',
] as const;

const ROLES = [
  {
    title: 'Security researchers',
    description: 'Audit trust boundaries, symlink/process isolation, secret redaction, and tamper-detection rules.',
  },
  {
    title: 'Language adapter authors',
    description: 'Harden experimental Python (uv/poetry/venv), Go, and Rust adapters against live toolchains.',
  },
  {
    title: 'Early testers',
    description: 'Run ProofVow alongside Gemini CLI, Codex, Claude Code, or Cursor and report real friction.',
  },
] as const;

export function CommunityPage() {
  usePageTitle('Community');

  return (
    <section className="section" style={{ borderTop: 'none', paddingTop: 48 }}>
      <div className="container">
        <div className="eyebrow">Community &amp; Technical Co-Founder</div>
        <h1 className="h1" style={{ fontSize: 'clamp(2rem, 3.8vw, 2.9rem)' }}>
          Built in the open, seeking a hands-on technical co-founder
        </h1>
        <p className="lead" style={{ marginBottom: 36 }}>
          ProofVow is an early-stage, bootstrapped open-source startup on a mission to bring
          independent verification and accountability to AI-assisted software development.
        </p>

        {/* Dedicated Technical Co-Founder Section */}
        <div className="panel-highlight" style={{ padding: '32px', marginBottom: 40 }}>
          <div className="eyebrow">Technical Co-Founder Opportunity</div>
          <h2 className="h2" style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2rem)' }}>
            Help build the future of trustworthy AI development.
          </h2>
          <p className="lead" style={{ fontSize: '1rem' }}>
            We are looking for a hands-on technical co-founder to own security architecture,
            engineering quality, and open-source maintenance while partnering with the founder on
            product direction, business development, testing, marketing, and community growth.
          </p>

          <div
            style={{
              marginTop: 20,
              padding: '16px 18px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-default)',
              borderRadius: 'var(--radius-sm)',
            }}
          >
            <h3 className="h3" style={{ marginBottom: 8, fontSize: '1.02rem' }}>
              What Is Already Built &amp; Proposed Revenue Model
            </h3>
            <ul
              style={{
                margin: 0,
                paddingLeft: 18,
                color: 'var(--text-secondary)',
                fontSize: '0.9rem',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <li>
                <strong style={{ color: 'var(--text-primary)' }}>Open-Source Community CLI (MIT):</strong>{' '}
                Working local-first verification CLI with out-of-repo trust, staged Git snapshots, tamper/secret heuristics, and cross-platform CI.
              </li>
              <li>
                <strong style={{ color: 'var(--text-primary)' }}>Private Commercial Teams MVP:</strong>{' '}
                Separate private Cloudflare Workers + D1 multi-tenant SaaS MVP with GitHub OAuth, server-side subscription paywall, Stripe test-mode billing, CLI report ingestion, and a{' '}
                <a href="#/teams-demo" style={{ color: '#34d399' }}>live public interactive demo</a>.
              </li>
              <li>
                <strong style={{ color: 'var(--text-primary)' }}>Proposed Open-Core Revenue Model:</strong>{' '}
                Free permanent Community CLI + proposed <strong>Teams Starter ($49/mo · up to 5 devs)</strong>,{' '}
                <strong>Teams Business ($199/mo · up to 20 devs)</strong>, and future custom <strong>Enterprise</strong> licensing.
                (Early-access MVP only — awaiting independent security review before live payments.)
              </li>
            </ul>
          </div>

          <div style={{ marginTop: 20 }}>
            <h3 className="h3" style={{ marginBottom: 10 }}>
              Desired Experience
            </h3>
            <ul
              style={{
                margin: 0,
                paddingLeft: 20,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: 8,
                color: 'var(--text-secondary)',
                fontSize: '0.92rem',
              }}
            >
              {COFOUNDER_SKILLS.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          </div>

          <p
            style={{
              marginTop: 20,
              padding: '12px 16px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-default)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.9rem',
              color: 'var(--text-secondary)',
            }}
          >
            <strong style={{ color: 'var(--text-primary)' }}>Full transparency:</strong> This is an
            early-stage, bootstrapped opportunity with <strong>no salary budget</strong> currently
            and <strong>no predetermined equity percentage</strong>. Ownership and vesting would be
            mutually negotiated after working together on real technical milestones.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 22 }}>
            <a
              href={SITE.githubDiscussionsUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-primary"
            >
              Start a Co-Founder Discussion on GitHub
              <ExternalLink size={15} aria-hidden="true" />
            </a>
            <a
              href={SITE.githubRepoUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary"
            >
              Inspect the Codebase
              <ExternalLink size={15} aria-hidden="true" />
            </a>
          </div>
        </div>

        <h2 className="h2" style={{ marginBottom: 20 }}>
          Open-source contribution areas
        </h2>
        <div className="grid-3">
          {ROLES.map((role) => (
            <div key={role.title} className="panel">
              <h3 className="h3">{role.title}</h3>
              <p className="muted" style={{ fontSize: '0.9rem', marginTop: 8 }}>
                {role.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
