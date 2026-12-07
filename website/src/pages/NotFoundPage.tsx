import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';

export function NotFoundPage() {
  usePageTitle('Page Not Found');

  return (
    <section className="section" style={{ borderTop: 'none', paddingTop: 88, paddingBottom: 96 }}>
      <div className="container" style={{ maxWidth: 680 }}>
        <div className="eyebrow">404 · Not Found</div>
        <h1 className="h1" style={{ fontSize: 'clamp(2rem, 4vw, 3rem)' }}>
          This verification path does not exist.
        </h1>
        <p className="lead">
          The page you requested could not be found. Return to the homepage, try the interactive
          terminal demo, or browse the documentation.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 28 }}>
          <Link to="/" className="btn btn-primary">
            Back to Home
          </Link>
          <Link to="/demo" className="btn btn-secondary">
            Interactive Demo
          </Link>
          <Link to="/docs" className="btn btn-secondary">
            Documentation
          </Link>
        </div>
      </div>
    </section>
  );
}
