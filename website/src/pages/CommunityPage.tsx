import { ExternalLink } from 'lucide-react';
import { SITE } from '../config/site';
import { usePageTitle } from '../hooks/usePageTitle';

const ROLES = [
  {
    title: 'Open-source developers',
    description: 'Build language adapters (Python, Rust, Go), SARIF exporters, and monorepo execution improvements.',
  },
  {
    title: 'Technical contributors',
    description: 'Strengthen cross-platform process handling, Git edge cases, and performance on large repositories.',
  },
  {
    title: 'Security researchers',
    description: 'Audit trust boundaries, refine secret-detection heuristics, and reduce false positives.',
  },
  {
    title: 'Documentation contributors',
    description: 'Create workflow guides, policy recipes, and clear troubleshooting walkthroughs.',
  },
  {
    title: 'Early testers',
    description: 'Run Proofrail alongside Gemini CLI, Codex, Claude Code, or Cursor and report real-world friction.',
  },
  {
    title: 'Potential technical co-founders',
    description: 'Partner from the ground up to shape architecture, open-source community, and long-term company direction.',
  },
] as const;

export function CommunityPage() {
  usePageTitle('Community');

  return (
    <section className="section" style={{ borderTop: 'none', paddingTop: 48 }}>
      <div className="container">
        <div className="eyebrow">Community &amp; Contributors</div>
        <h1 className="h1" style={{ fontSize: 'clamp(2rem, 3.8vw, 2.9rem)' }}>
          Built in the open, from day one
        </h1>
        <p className="lead" style={{ marginBottom: 36 }}>
          Proofrail is an early-stage, bootstrapped software startup building an open-source
          verification layer for AI-assisted development. We welcome developers, researchers, and
          testers who believe engineering decisions should rest on verifiable evidence.
        </p>

        {/* Dedicated Technical Co-Founder Section */}
        <div className="panel-highlight" style={{ padding: '32px', marginBottom: 40 }}>
          <div className="eyebrow">Technical Co-Founder Opportunity</div>
          <h2 className="h2" style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2rem)' }}>
            Help build the future of trustworthy AI development.
          </h2>
          <p className="lead" style={{ fontSize: '1.02rem' }}>
            We are looking for a hands-on technical partner interested in building a developer
            tools company from the ground up. We value reliability, transparency, open-source
            development and long-term collaboration.
          </p>
          <p
            style={{
              marginTop: 14,
              padding: '12px 16px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-default)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.9rem',
              color: 'var(--text-secondary)',
            }}
          >
            This is an early-stage, bootstrapped opportunity. There is currently no salaried
            position or predetermined equity arrangement.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 22 }}>
            <a
              href={SITE.githubDiscussionsUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-primary"
            >
              Start a Conversation on GitHub Discussions
              <ExternalLink size={15} aria-hidden="true" />
            </a>
            <a
              href={SITE.githubIssuesUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary"
            >
              Browse Starter Issues
              <ExternalLink size={15} aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Ways to contribute */}
        <h2 className="h2" style={{ marginBottom: 20 }}>
          Ways to get involved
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

        <div className="panel" style={{ marginTop: 28 }}>
          <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
            GitHub repository links point to <code>{SITE.githubRepoUrl}</code> and will become
            publicly active once the founder publishes the repository.
          </p>
        </div>
      </div>
    </section>
  );
}
