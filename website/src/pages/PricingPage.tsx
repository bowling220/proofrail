import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';

const TIERS = [
  {
    name: 'Community',
    price: 'Free',
    period: 'Open source · Local-first',
    status: 'Available (Source / Beta Prep)',
    highlight: true,
    description:
      'Permanent free open-source CLI for individual developers and open-source maintainers. Zero accounts, zero telemetry, zero paid APIs.',
    features: [
      'Full open-source CLI (proofvow)',
      'Out-of-repo user trust store & env sanitization',
      'Exact staged Git snapshot verification',
      'Tamper, risk, and secret heuristics',
      'Project policies (.proofvow.yml)',
      'Local JSON, Markdown, HTML, and SARIF reports',
    ],
    ctaLabel: 'Read Documentation',
    ctaTo: '/docs',
  },
  {
    name: 'Teams',
    price: '$15–$25',
    period: 'Proposed / active seat / month',
    status: 'Planned (Phase 3)',
    highlight: false,
    description:
      'Proposed future tier for engineering teams needing org-wide tamper-proof policies and centralized PR verification evidence.',
    features: [
      'Everything in Community',
      'Organization-wide policy enforcement',
      'Centralized verification history & team dashboards',
      'Signed PR evidence attestations',
      'GitHub App & team workflow integrations',
    ],
    ctaLabel: 'Follow Roadmap',
    ctaTo: '/roadmap',
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: 'Future annual / self-hosted licensing',
    status: 'Planned (Phase 3)',
    highlight: false,
    description:
      'Proposed future offering for organizations requiring self-hosted deployment, enterprise SSO, and compliance audit packs.',
    features: [
      'Everything in Teams',
      'Self-hosted Docker / Kubernetes deployment',
      'SAML / OIDC SSO & role-based access control',
      'Compliance-ready verification audit exports',
      'Dedicated engineering & security support',
    ],
    ctaLabel: 'Join Community',
    ctaTo: '/community',
  },
] as const;

export function PricingPage() {
  usePageTitle('Pricing');

  return (
    <section className="section" style={{ borderTop: 'none', paddingTop: 48 }}>
      <div className="container">
        <div className="eyebrow">Pricing</div>
        <h1 className="h1" style={{ fontSize: 'clamp(2rem, 3.8vw, 2.9rem)' }}>
          Free open-source CLI, transparent future team tiers
        </h1>
        <p className="lead" style={{ marginBottom: 36 }}>
          The ProofVow Community CLI is permanently free and open source for individual developers
          and open-source teams. Teams and Enterprise tiers are planned for Phase 3; proposed
          pricing is provisional and no checkout or subscription infrastructure exists today.
        </p>

        <div className="grid-3">
          {TIERS.map((tier) => (
            <div
              key={tier.name}
              className={tier.highlight ? 'panel-highlight' : 'panel'}
              style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 20 }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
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

                <p className="muted" style={{ fontSize: '0.9rem', marginTop: 12 }}>
                  {tier.description}
                </p>

                <ul
                  style={{
                    listStyle: 'none',
                    padding: 0,
                    margin: '20px 0 0',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  {tier.features.map((feat) => (
                    <li
                      key={feat}
                      style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem', color: 'var(--text-primary)' }}
                    >
                      <Check size={15} color="#34d399" aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to={tier.ctaTo}
                className={`btn ${tier.highlight ? 'btn-primary' : 'btn-secondary'}`}
                style={{ width: '100%' }}
              >
                {tier.ctaLabel}
              </Link>
            </div>
          ))}
        </div>

        <div className="panel" style={{ marginTop: 28 }}>
          <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
            <strong style={{ color: 'var(--text-primary)' }}>No individual paywall:</strong> We
            removed the earlier proposed individual paid subscription. Individual developers keep
            the full local verification CLI free forever; future commercial revenue targets team
            governance and enterprise compliance once community adoption is validated.
          </p>
        </div>
      </div>
    </section>
  );
}
