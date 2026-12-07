import { useMemo, useState } from 'react';
import { CodeBlock } from '../components/CodeBlock';
import { DOC_SECTIONS, filterDocSections } from '../data/docs';
import { usePageTitle } from '../hooks/usePageTitle';

export function DocsPage() {
  usePageTitle('Documentation');

  const [searchQuery, setSearchQuery] = useState('');
  const [activeId, setActiveId] = useState<string>(DOC_SECTIONS[0]!.id);

  const filteredSections = useMemo(() => filterDocSections(searchQuery), [searchQuery]);

  const activeSection =
    filteredSections.find((s) => s.id === activeId) ?? filteredSections[0] ?? null;

  return (
    <section className="section" style={{ borderTop: 'none', paddingTop: 48 }}>
      <div className="container">
        <div style={{ marginBottom: 36 }}>
          <div className="eyebrow">Documentation</div>
          <h1 className="h1" style={{ fontSize: 'clamp(1.9rem, 3.6vw, 2.75rem)' }}>
            ProofVow CLI Documentation
          </h1>
          <p className="lead">
            Accurate documentation reflecting the security-hardened ProofVow 0.1.0-beta.1
            implementation, including threat model, trust store, and honest limitations.
          </p>
        </div>

        <div className="docs-layout">
          <aside className="docs-sidebar" aria-label="Documentation navigation">
            <label htmlFor="docs-search-input" className="sr-only">
              Search documentation
            </label>
            <input
              id="docs-search-input"
              type="search"
              className="docs-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search docs (e.g. policy, exit, trust)..."
            />

            <nav aria-label="Documentation sections">
              {filteredSections.length === 0 ? (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', padding: '8px 4px' }}>
                  No matching sections for &ldquo;{searchQuery}&rdquo;.
                </p>
              ) : (
                filteredSections.map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    className={`docs-nav-btn${activeSection?.id === section.id ? ' active' : ''}`}
                    onClick={() => setActiveId(section.id)}
                  >
                    {section.title}
                  </button>
                ))
              )}
            </nav>
          </aside>

          <article style={{ minWidth: 0 }}>
            {activeSection ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div>
                  <h2 className="h2">{activeSection.title}</h2>
                  <p className="lead" style={{ fontSize: '1.02rem' }}>
                    {activeSection.summary}
                  </p>
                </div>

                {activeSection.callout && (
                  <div className="panel-highlight" style={{ padding: '16px 20px' }}>
                    <div className="eyebrow" style={{ marginBottom: 6 }}>
                      {activeSection.callout.label}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                      {activeSection.callout.text}
                    </p>
                  </div>
                )}

                {activeSection.paragraphs.map((p, idx) => (
                  <p key={idx} className="muted" style={{ margin: 0, fontSize: '0.96rem', lineHeight: 1.7 }}>
                    {p}
                  </p>
                ))}

                {activeSection.codeBlocks?.map((block) => (
                  <CodeBlock key={block.title} title={block.title} code={block.code} />
                ))}

                {activeSection.bullets && (
                  <div className="panel">
                    <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {activeSection.bullets.map((item) => (
                        <li key={item} style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="panel">
                <p className="muted" style={{ margin: 0 }}>
                  No documentation sections matched your search. Clear the search box to browse all
                  11 sections.
                </p>
              </div>
            )}
          </article>
        </div>
      </div>
    </section>
  );
}
