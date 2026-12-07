import { describe, expect, it } from 'vitest';
import { createInitialTeamsDemoState } from '../src/demo/teamsDemoData';

describe('Public interactive Teams demo isolation', () => {
  it('provides strictly fictional demo data with zero real customer references', () => {
    const state = createInitialTeamsDemoState();
    expect(state.orgName).toContain('Fictional Demo');
    expect(state.repos.every((r) => r.fullName.startsWith('northstar-demo/'))).toBe(true);
    expect(state.runs.every((r) => r.trustLevel === 'local-unsigned')).toBe(true);
    expect(state.members.every((m) => m.email.endsWith('@northstar-demo.example'))).toBe(true);
  });

  it('returns fresh independent state instances on reset', () => {
    const a = createInitialTeamsDemoState();
    const b = createInitialTeamsDemoState();
    a.repos.pop();
    a.findings[0]!.state = 'resolved';
    expect(b.repos.length).toBe(3);
    expect(b.findings[0]!.state).toBe('open');
  });
});
