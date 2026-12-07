import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ExternalLink,
  FolderGit2,
  ListChecks,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { SITE } from '../config/site';
import { usePageTitle } from '../hooks/usePageTitle';
import { createInitialTeamsDemoState, type DemoRun, type TeamsDemoState } from '../demo/teamsDemoData';

type DemoTab = 'overview' | 'repos' | 'runs' | 'findings' | 'policies' | 'team';

export function TeamsDemoPage() {
  usePageTitle('Teams Interactive Demo');

  const [state, setState] = useState<TeamsDemoState>(() => createInitialTeamsDemoState());
  const [tab, setTab] = useState<DemoTab>('overview');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedRun, setSelectedRun] = useState<DemoRun | null>(null);
  const [newRepoName, setNewRepoName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'developer' | 'viewer'>('developer');
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  const resetDemo = () => {
    setState(createInitialTeamsDemoState());
    setSelectedRun(null);
    setStatusFilter('');
    setDemoNotice('Demo data reset to initial fictional Northstar FinTech state.');
  };

  const totalRuns = state.runs.length;
  const passedRuns = state.runs.filter((r) => r.status === 'passed').length;
  const failedRuns = state.runs.filter((r) => r.status === 'failed').length;
  const incompleteRuns = state.runs.filter((r) => r.status === 'incomplete').length;
  const openFindings = state.findings.filter((f) => f.state !== 'resolved').length;
  const filteredRuns = statusFilter ? state.runs.filter((r) => r.status === statusFilter) : state.runs;

  function addDemoRepo(e: FormEvent) {
    e.preventDefault();
    const cleaned = newRepoName.trim();
    if (!cleaned) return;
    setState((prev) => ({
      ...prev,
      repos: [
        {
          id: `demo-repo-${Date.now()}`,
          fullName: cleaned.includes('/') ? cleaned : `northstar-demo/${cleaned}`,
          defaultBranch: 'main',
          latestStatus: 'passed',
          runsCount: 0,
          policyOverride: 'Inherits organization default policy',
        },
        ...prev.repos,
      ],
    }));
    setNewRepoName('');
    setDemoNotice(`Added temporary demo repository "${cleaned}" (local browser state only).`);
  }

  function updateFinding(id: string, patch: { state?: 'open' | 'acknowledged' | 'resolved'; notes?: string }) {
    setState((prev) => ({
      ...prev,
      findings: prev.findings.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }));
  }

  function bumpPolicyThreshold(policyId: string) {
    setState((prev) => ({
      ...prev,
      policies: prev.policies.map((p) => {
        if (p.id !== policyId) return p;
        const nextThreshold = p.securityThreshold === 'high' ? 'medium' : 'high';
        const nextVer = p.version + 1;
        return {
          ...p,
          securityThreshold: nextThreshold,
          version: nextVer,
          history: [
            {
              version: nextVer,
              summary: `Changed security threshold to "${nextThreshold}" (demo edit)`,
              actor: 'demo-visitor',
              at: 'just now',
            },
            ...p.history,
          ],
        };
      }),
    }));
    setDemoNotice('Updated demo policy and recorded new version in browser-local history.');
  }

  function inviteDemoMember(e: FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    if (state.members.length >= state.seatLimit) {
      setDemoNotice(`Seat limit reached (${state.members.length}/${state.seatLimit}) on Teams Starter. Upgrade to Business (20 seats) to add more.`);
      return;
    }
    const handle = inviteEmail.split('@')[0] ?? 'new-member';
    setState((prev) => ({
      ...prev,
      members: [
        ...prev.members,
        {
          id: `m-${Date.now()}`,
          name: handle,
          handle,
          email: inviteEmail.trim(),
          role: inviteRole,
        },
      ],
    }));
    setInviteEmail('');
    setDemoNotice(`Invited ${inviteEmail.trim()} as ${inviteRole} in Demo Mode.`);
  }

  const NAV: Array<{ id: DemoTab; label: string; icon: typeof Activity }> = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'repos', label: 'Repositories', icon: FolderGit2 },
    { id: 'runs', label: 'Verification Runs', icon: ListChecks },
    { id: 'findings', label: 'Security Findings', icon: ShieldAlert },
    { id: 'policies', label: 'Policies', icon: SlidersHorizontal },
    { id: 'team', label: 'Team', icon: Users },
  ];

  return (
    <section className="section" style={{ borderTop: 'none', paddingTop: 32 }}>
      <div className="container">
        {/* Prominent Demo Mode Banner */}
        <div
          className="panel-highlight"
          style={{
            padding: '16px 20px',
            marginBottom: 24,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="badge badge-planned">DEMO MODE · LOCAL BROWSER ONLY</span>
              <strong>{state.orgName}</strong>
              <span className="muted" style={{ fontSize: '0.85rem' }}>({state.planName})</span>
            </div>
            <p className="muted" style={{ margin: '6px 0 0', fontSize: '0.86rem' }}>
              Explore ProofVow Teams with zero account required. All organizations, repos, and reports shown here are
              fictional sample data—changes stay in your browser and never touch a backend. ProofVow Teams is in{' '}
              <strong>Early Access</strong> (live billing is not active yet).
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetDemo}>
              <RotateCcw size={14} aria-hidden="true" />
              Reset Demo
            </button>
            <Link to="/pricing" className="btn btn-secondary btn-sm">
              View Pricing
            </Link>
            <a
              href={SITE.githubDiscussionsUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-primary btn-sm"
            >
              Early Access &amp; Business Inquiries
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          </div>
        </div>

        {demoNotice && (
          <div
            className="panel"
            style={{ padding: '10px 16px', marginBottom: 18, borderColor: 'rgba(52, 211, 153, 0.4)', fontSize: '0.88rem' }}
          >
            {demoNotice}
          </div>
        )}

        {/* Navigation Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }} role="tablist" aria-label="Teams demo sections">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={14} aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="grid-4">
              <div className="panel">
                <div className="muted" style={{ fontSize: '0.78rem', textTransform: 'uppercase' }}>Total Runs</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: 6 }}>{totalRuns}</div>
              </div>
              <div className="panel">
                <div className="muted" style={{ fontSize: '0.78rem', textTransform: 'uppercase' }}>Passed / Failed / Inc.</div>
                <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: 10 }}>
                  <span style={{ color: '#34d399' }}>{passedRuns}</span> /{' '}
                  <span style={{ color: '#f87171' }}>{failedRuns}</span> /{' '}
                  <span style={{ color: '#fbbf24' }}>{incompleteRuns}</span>
                </div>
              </div>
              <div className="panel">
                <div className="muted" style={{ fontSize: '0.78rem', textTransform: 'uppercase' }}>Open Heuristic Alerts</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: 6, color: openFindings > 0 ? '#f87171' : '#34d399' }}>
                  {openFindings}
                </div>
              </div>
              <div className="panel">
                <div className="muted" style={{ fontSize: '0.78rem', textTransform: 'uppercase' }}>Active Repos / Seats</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: 6 }}>
                  {state.repos.length} / {state.members.length}
                </div>
              </div>
            </div>

            <div className="grid-2">
              <div className="panel">
                <h2 className="h3" style={{ marginBottom: 12 }}>Findings Requiring Attention</h2>
                {state.findings.filter((f) => f.state !== 'resolved').map((f) => (
                  <div key={f.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border-default)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <strong>{f.title}</strong>
                      <span className="badge badge-planned">{f.severity.toUpperCase()}</span>
                    </div>
                    <div className="muted" style={{ fontSize: '0.82rem', fontFamily: 'var(--font-mono)', marginTop: 4 }}>
                      {f.repoName} · {f.file}
                    </div>
                  </div>
                ))}
              </div>

              <div className="panel">
                <h2 className="h3" style={{ marginBottom: 12 }}>Why Teams Upgrade from Free CLI</h2>
                <ul className="muted" style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.9rem' }}>
                  <li>Centralize verification reports across every developer and AI coding agent.</li>
                  <li>Spot weakened tests, skipped checks, and policy tampering before merge.</li>
                  <li>Triage heuristic security alerts with team assignments and remediation history.</li>
                  <li>Manage versioned organization policies and seat-controlled team access.</li>
                </ul>
                <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
                  <a href={SITE.githubDiscussionsUrl} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                    Request Early Access
                  </a>
                  <Link to="/community" className="btn btn-secondary btn-sm">
                    Join Development Community
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* REPOSITORIES */}
        {tab === 'repos' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <form className="panel" onSubmit={addDemoRepo} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="Add temporary demo repo (e.g. northstar-demo/mobile-app)"
                value={newRepoName}
                onChange={(e) => setNewRepoName(e.target.value)}
                style={{ flex: '1 1 260px', padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-default)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
              />
              <button type="submit" className="btn btn-primary btn-sm">Add Demo Repo</button>
            </form>
            <div className="grid-3">
              {state.repos.map((r) => (
                <div key={r.id} className="panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '0.88rem' }}>{r.fullName}</strong>
                    <span className={`badge ${r.latestStatus === 'passed' ? 'badge-implemented' : 'badge-planned'}`}>
                      {r.latestStatus.toUpperCase()}
                    </span>
                  </div>
                  <p className="muted" style={{ fontSize: '0.84rem', margin: '10px 0 4px' }}>{r.policyOverride}</p>
                  <div className="muted" style={{ fontSize: '0.78rem', fontFamily: 'var(--font-mono)' }}>
                    Branch: {r.defaultBranch} · Runs: {r.runsCount} · Manual registration
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* RUNS */}
        {tab === 'runs' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(['', 'passed', 'failed', 'incomplete'] as const).map((st) => (
                <button
                  key={st || 'all'}
                  type="button"
                  className={`btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {st ? st.toUpperCase() : 'ALL RUNS'}
                </button>
              ))}
            </div>

            <div className="panel" style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-default)', textAlign: 'left' }}>
                    <th style={{ padding: '8px 10px' }}>Status</th>
                    <th style={{ padding: '8px 10px' }}>Repository / Branch</th>
                    <th style={{ padding: '8px 10px' }}>Developer</th>
                    <th style={{ padding: '8px 10px' }}>Trust Level</th>
                    <th style={{ padding: '8px 10px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRuns.map((run) => (
                    <tr key={run.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                      <td style={{ padding: '10px' }}>
                        <span className={`badge ${run.status === 'passed' ? 'badge-implemented' : 'badge-planned'}`}>
                          {run.status.toUpperCase()}
                        </span>
                      </td>
                      <td style={{ padding: '10px' }}>
                        <div><strong>{run.repoName}</strong></div>
                        <div className="muted" style={{ fontSize: '0.78rem', fontFamily: 'var(--font-mono)' }}>
                          {run.branch} · {run.commit} · {run.scope}
                        </div>
                      </td>
                      <td style={{ padding: '10px' }}>{run.developer}</td>
                      <td style={{ padding: '10px' }}>
                        <span className="badge badge-planned">UNSIGNED LOCAL</span>
                      </td>
                      <td style={{ padding: '10px' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedRun(run)}>
                          Inspect Evidence
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedRun && (
              <div className="panel-highlight" style={{ padding: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <h3 className="h3" style={{ margin: 0 }}>Evidence Report: {selectedRun.reportId}</h3>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedRun(null)}>Close</button>
                </div>
                <p className="muted" style={{ fontSize: '0.84rem', marginTop: 8 }}>
                  <strong>Provenance notice:</strong> Unsigned local report ({selectedRun.fingerprint}). Potentially editable locally prior to upload.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>
                  {selectedRun.checks.map((c) => (
                    <div key={c.name}>
                      [{c.status.toUpperCase()}] {c.name} — {c.command} ({c.durationMs}ms, exit {c.exitCode ?? 'n/a'})
                    </div>
                  ))}
                </div>
                {selectedRun.tamperFindings.length > 0 && (
                  <div style={{ marginTop: 12 }}>
                    <strong>Tamper Findings:</strong>
                    <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                      {selectedRun.tamperFindings.map((t) => (
                        <li key={t.title}>{t.title} — {t.explanation}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* FINDINGS */}
        {tab === 'findings' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="panel" style={{ padding: '12px 16px', fontSize: '0.86rem' }}>
              <strong>Heuristic Alerts Only:</strong> ProofVow CLI security findings are deterministic heuristics, not confirmed exploit vulnerabilities. Try triaging a sample finding below.
            </div>
            {state.findings.map((f) => (
              <div key={f.id} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <strong>{f.title}</strong>
                    <div className="muted" style={{ fontSize: '0.8rem', fontFamily: 'var(--font-mono)' }}>
                      {f.repoName} · {f.file} · Assigned to @{f.assignee}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {(['open', 'acknowledged', 'resolved'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`btn btn-sm ${f.state === st ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => updateFinding(f.id, { state: st })}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="muted" style={{ margin: 0, fontSize: '0.86rem' }}>{f.explanation}</p>
                <div className="muted" style={{ fontSize: '0.82rem' }}>Note: {f.notes}</div>
              </div>
            ))}
          </div>
        )}

        {/* POLICIES */}
        {tab === 'policies' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="panel" style={{ padding: '12px 16px', fontSize: '0.86rem' }}>
              <strong>Enforcement Distinction:</strong> Dashboard Advisory policies are tracked in the dashboard; CLI/CI Synced policies are enforced by <code style={{ fontFamily: 'var(--font-mono)' }}>.proofvow.yml</code> and CI workflows.
            </div>
            {state.policies.map((p) => (
              <div key={p.id} className="panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <strong>{p.name}</strong>{' '}
                    <span className={`badge ${p.enforcementMode === 'cli_ci_synced' ? 'badge-implemented' : 'badge-planned'}`}>
                      {p.enforcementMode === 'cli_ci_synced' ? 'CLI/CI SYNCED' : 'DASHBOARD ADVISORY'}
                    </span>
                    <div className="muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
                      Scope: {p.scope} · Checks: {p.requiredChecks.join(', ')} · Security threshold: {p.securityThreshold} · v{p.version}
                    </div>
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => bumpPolicyThreshold(p.id)}>
                    Toggle Threshold (Test Versioning)
                  </button>
                </div>
                <ul className="muted" style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: '0.8rem' }}>
                  {p.history.map((h) => (
                    <li key={h.version}>v{h.version}: {h.summary} ({h.actor}, {h.at})</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* TEAM */}
        {tab === 'team' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <form className="panel" onSubmit={inviteDemoMember} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="badge badge-implemented">
                Seats: {state.members.length} / {state.seatLimit}
              </span>
              <input
                type="email"
                placeholder="teammate@northstar-demo.example"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                style={{ flex: '1 1 220px', padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-default)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as 'admin' | 'developer' | 'viewer')}
                style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-default)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
              >
                <option value="developer">Developer</option>
                <option value="admin">Admin</option>
                <option value="viewer">Viewer</option>
              </select>
              <button type="submit" className="btn btn-primary btn-sm">Invite Demo Member</button>
            </form>

            <div className="grid-2">
              {state.members.map((m) => (
                <div key={m.id} className="panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong>{m.name}</strong> <span className="muted">@{m.handle}</span>
                    <div className="muted" style={{ fontSize: '0.82rem' }}>{m.email}</div>
                  </div>
                  <span className="badge badge-implemented">{m.role.toUpperCase()}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
