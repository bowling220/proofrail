import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { SITE } from '../config/site';
import { usePageTitle } from '../hooks/usePageTitle';

const TIERS = [
  {
    name: 'Community',
    price: 'Free',
    period: 'Open source · Forever',
    status: 'Available (Source / Dev Beta)',
    highlight: true,
    description:
      'Permanent free open-source CLI for individual developers and open-source maintainers. Zero accounts, zero telemetry, zero paid APIs.',
    features: [
      'Full open-source CLI (proofvow)',
      'Out-of-repo user trust store & env sanitization',
      'Exact staged Git snapshot verification',
      'Tamper, risk, and secret heuristics',
      'Local JSON, Markdown, HTML, and SARIF reports',
      'Public interactive Teams demo',
    ],
    ctaLabel: 'Read Documentation',
    ctaTo: '/docs',
  },
  {
    name: 'Teams Starter',
    price: '$49',
    period: 'Proposed / month · Up to 5 developers',
    status: 'Early Access MVP (No Live Billing)',
    highlight: false,
    description:
      'Private organization workspace for small engineering teams shipping with AI coding agents.',
    features: [
      'Up to 5 developers',
      'Private organization workspace',
      'Centralized verification history & CLI upload',
      'Manual repository management & filtering',
      'Organization policies with version history',
      'Heuristic security finding triage & team reporting',
    ],
    ctaLabel: 'Explore Teams Demo',
    ctaTo: '/teams-demo',
  },
  {
    name: 'Teams Business',
    price: '$199',
    period: 'Proposed / month · Up to 20 developers',
    status: 'Early Access MVP (No Live Billing)',
    highlight: false,
    description:
      'Expanded governance, policy administration, and audit exports for growing engineering organizations.',
    features: [
      'Up to 20 developers',
      'Everything in Teams Starter',
      'Audit log JSON exports',
      'Extended data retention & repo policy overrides',
      'Expanded organization & credential administration',
      'Planned: SSO/SAML & automated GitHub PR checks',
    ],
    ctaLabel: 'Explore Teams Demo',
    ctaTo: '/teams-demo',
  },
  {
    name: 'Enterprise',
    price: 'Contact Us',
    period: 'Future custom licensing',
    status: 'Planned',
    highlight: false,
    description:
      'Future licensing for organizations requiring self-hosted deployment, custom compliance packs, and dedicated support.',
    features: [
      'Everything in Teams Business',
      'Planned: Self-hosted Docker / Kubernetes deployment',
      'Planned: Custom integrations & signed CI attestations',
      'Custom support & enterprise licensing',
    ],
    ctaLabel: 'Request Early Access',
    ctaTo: '/community',
  },
] as const;

export function PricingPage() {
  usePageTitle('Pricing');

  return (
    <section className="section" style={{ borderTop: 'none', paddingTop: 48 }}>
      <div className="container">
        <div className="eyebrow">Pricing · Early Access Hypothesis</div>
        <h1 className="h1" style={{ fontSize: 'clamp(2rem, 3.8vw, 2.9rem)' }}>
          Free open-source CLI, transparent proposed team tiers
        </h1>
        <p className="lead" style={{ marginBottom: 36 }}>
          The ProofVow Community CLI is permanently free and open source. ProofVow Teams pricing is
          a commercial hypothesis currently in <strong>Early Access MVP</strong>—live payments are
          not active and independent security review is required before accepting paid customers.
        </p>

        <div className="grid-2">
          {TIERS.map((tier) => (
            <div
              key={tier.name}
              className={tier.highlight ? 'panel-highlight' : 'panel'}
              style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 20 }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <h2 className="h3" style={{ fontSize: '1.25rem' }}>
                    {tier.name}
                  </h2>
                  <span className={`badge ${tier.highlight ? 'badge-implemented' : 'badge-planned'}`}>
                    {tier.status}
                  </span>
                </div>

                <div style={{ marginTop: 18 }}>
                  <span style={{ fontSize: '2.1rem', fontWeight: 700, letterSpacing: '-0.03em' }}>
                    {tier.price}
                  </span>
                  <span className="muted" style={{ marginLeft: 8, fontSize: '0.86rem' }}>
                    {tier.period}
                  </span>
                </div>

                <p className="muted" style={{ marginTop: 14, fontSize: '0.92rem' }}>
                  {tier.description}
                </p>

                <ul style={{ listStyle: 'none', padding: 0, margin: '18px 0 0', display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {tier.features.map((feat) => (
                    <li key={feat} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: '0.9rem' }}>
                      <Check size={15} color="#34d399" style={{ marginTop: 3, flexShrink: 0 }} aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link to={tier.ctaTo} className={`btn ${tier.highlight ? 'btn-primary' : 'btn-secondary'}`}>
                  {tier.ctaLabel}
                </Link>
                {tier.name !== 'Community' && (
                  <a href={SITE.githubDiscussionsUrl} target="_blank" rel="noreferrer" className="btn btn-ghost">
                    Join Early Access
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="panel-highlight" style={{ padding: '24px 26px', marginTop: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h2 className="h3" style={{ marginBottom: 6 }}>Early Access &amp; Business Inquiries</h2>
            <p className="muted" style={{ margin: 0, fontSize: '0.92rem', maxWidth: '64ch' }}>
              Interested in ProofVow Teams early access, Enterprise licensing, security review collaboration, or investor/co-founder conversations? Reach the founder directly via GitHub Discussions.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a href={SITE.githubDiscussionsUrl} target="_blank" rel="noreferrer" className="btn btn-primary">
              Request Early Access / Business Inquiry
            </a>
            <Link to="/teams-demo" className="btn btn-secondary">
              Explore Teams Demo
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
