import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';

const TIERS = [
  {
    name: 'Community',
    price: 'Free',
    period: 'Open source · Local-first',
    status: 'Available in Phase 1 (source)',
    highlight: true,
    description:
      'Everything individual developers and open-source teams need to verify code locally with zero accounts or telemetry.',
    features: [
      'Open-source core',
      'Local verification engine',
      'Git change analysis',
      'Project policies (.proofrail.yml)',
      'Local evidence reports & history',
      'No mandatory account',
    ],
    ctaLabel: 'Get Started Locally',
    ctaTo: '/docs',
  },
  {
    name: 'Pro',
    price: '$19',
    period: 'Proposed / month',
    status: 'Planned (Phase 3)',
    highlight: false,
    description:
      'Proposed commercial tier for power users who want deeper cross-run insights and agent verification reporting.',
    features: [
      'Everything in Community',
      'Advanced analysis',
      'Historical analytics',
      'Agent usage reporting',
      'Advanced integrations',
    ],
    ctaLabel: 'Follow Roadmap',
    ctaTo: '/roadmap',
  },
  {
    name: 'Team',
    price: '$39',
    period: 'Proposed / user / month',
    status: 'Planned (Phase 3)',
    highlight: false,
    description:
      'Proposed tier for engineering organizations standardizing verification evidence across teams and repositories.',
    features: [
      'Everything in Pro',
      'Shared organizational policies',
      'Team dashboards',
      'Centralized verification history',
      'Business integrations',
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
          Open-source core, transparent future tiers
        </h1>
        <p className="lead" style={{ marginBottom: 36 }}>
          The Proofrail Community CLI is free and open source. Pro and Team editions are planned
          for Phase 3; proposed prices are hypotheses subject to change based on early-user
          feedback. No checkout or subscription billing exists today.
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
                  <span style={{ fontSize: '2.2rem', fontWeight: 700, letterSpacing: '-0.03em' }}>
                    {tier.price}
                  </span>
                  <span className="muted" style={{ marginLeft: 8, fontSize: '0.88rem' }}>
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
            <strong style={{ color: 'var(--text-primary)' }}>Our commitment:</strong> Core local
            verification will remain free, offline-capable, and open source. Pricing for Pro and
            Team tiers is provisional and will be validated with real users during Phase 2 before
            any commercial infrastructure is built.
          </p>
        </div>
      </div>
    </section>
  );
}
