import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ExternalLink, Menu, X } from 'lucide-react';
import { SITE } from '../config/site';
import { ProofrailLogo } from './ProofrailLogo';

const NAV_ITEMS = [
  { label: 'Product', to: '/product' },
  { label: 'Teams Demo', to: '/teams-demo' },
  { label: 'CLI Demo', to: '/demo' },
  { label: 'Documentation', to: '/docs' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'Community', to: '/community' },
] as const;

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand-link" onClick={() => setMenuOpen(false)}>
          <ProofrailLogo size={26} />
          <span>{SITE.name}</span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="nav-actions">
          <a
            href={SITE.githubRepoUrl}
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost btn-sm"
          >
            GitHub
            <ExternalLink size={13} aria-hidden="true" />
          </a>
          <Link to="/teams-demo" className="btn btn-primary btn-sm">
            Explore Teams Demo
          </Link>
        </div>

        <button
          type="button"
          className="mobile-menu-btn"
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
        </button>
      </div>

      <div id="mobile-nav-drawer" className={`mobile-drawer${menuOpen ? ' open' : ''}`}>
        <nav className="mobile-drawer-links" aria-label="Mobile navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="mobile-drawer-actions">
          <a
            href={SITE.githubRepoUrl}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary btn-sm"
            onClick={() => setMenuOpen(false)}
          >
            GitHub
          </a>
          <Link
            to="/teams-demo"
            className="btn btn-primary btn-sm"
            onClick={() => setMenuOpen(false)}
          >
            Explore Teams Demo
          </Link>
        </div>
      </div>
    </header>
  );
}
