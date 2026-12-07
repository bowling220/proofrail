import { Link } from 'react-router-dom';
import { SITE } from '../config/site';
import { ProofrailLogo } from './ProofrailLogo';

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link to="/" className="brand-link">
              <ProofrailLogo size={24} />
              <span>{SITE.name}</span>
            </Link>
            <p className="muted" style={{ fontSize: '0.88rem', marginTop: 12, maxWidth: '34ch' }}>
              {SITE.tagline} Independent, local-first CLI verification for AI-assisted and human development.
            </p>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 12, fontFamily: 'var(--font-mono)' }}>
              {SITE.statusBadge}
            </p>
          </div>

          <div>
            <div className="footer-heading">Product</div>
            <ul className="footer-list">
              <li><Link to="/product">Product Overview</Link></li>
              <li><Link to="/demo">Interactive Demo</Link></li>
              <li><Link to="/docs">Documentation</Link></li>
              <li><Link to="/pricing">Pricing</Link></li>
              <li><Link to="/roadmap">Roadmap</Link></li>
            </ul>
          </div>

          <div>
            <div className="footer-heading">Community</div>
            <ul className="footer-list">
              <li><Link to="/community">Contribute &amp; Co-Founder</Link></li>
              <li><a href={SITE.githubRepoUrl} target="_blank" rel="noreferrer">GitHub Repository</a></li>
              <li><a href={SITE.githubIssuesUrl} target="_blank" rel="noreferrer">Issues</a></li>
              <li><a href={SITE.githubDiscussionsUrl} target="_blank" rel="noreferrer">Discussions</a></li>
            </ul>
          </div>

          <div>
            <div className="footer-heading">Company</div>
            <ul className="footer-list">
              <li><Link to="/about">About</Link></li>
              <li><Link to="/faq">FAQ</Link></li>
              <li><Link to="/privacy">Privacy</Link></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Proofrail. Open-source software (proposed MIT license).</span>
          <span>Local-first · Zero telemetry · No paid APIs required</span>
        </div>
      </div>
    </footer>
  );
}
