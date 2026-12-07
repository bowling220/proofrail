import { describe, expect, it } from 'vitest';
import { DOC_SECTIONS, filterDocSections } from '../src/data/docs';
import { evaluateTerminalCommand } from '../src/terminal/engine';
import { getScenarioById, TERMINAL_SCENARIOS } from '../src/terminal/scenarios';

describe('Interactive terminal simulation engine', () => {
  it('provides all 5 distinct repository scenarios', () => {
    expect(TERMINAL_SCENARIOS.map((s) => s.id)).toEqual([
      'policy-violation',
      'success',
      'broken-build',
      'security-issue',
      'missing-tests',
    ]);
  });

  it('supports all documented Proofrail CLI commands', () => {
    const scenario = getScenarioById('policy-violation');
    const commands = [
      'help',
      'proofrail',
      'proofrail init',
      'proofrail check',
      'proofrail check --all',
      'proofrail check --dry-run',
      'proofrail status',
      'proofrail history',
      'proofrail report',
      'proofrail explain',
      'proofrail doctor',
      'proofrail --version',
    ];

    for (const cmd of commands) {
      const res = evaluateTerminalCommand(cmd, scenario);
      expect(res.lines.length).toBeGreaterThan(0);
    }

    const cleared = evaluateTerminalCommand('clear', scenario);
    expect(cleared.clear).toBe(true);
  });

  it('redacts secrets in the security-issue scenario and rejects unknown commands safely', () => {
    const secScenario = getScenarioById('security-issue');
    const check = evaluateTerminalCommand('proofrail check', secScenario);
    const fullText = check.lines.map((l) => l.text).join('\n');
    expect(fullText).toContain('[REDACTED]');

    const unknown = evaluateTerminalCommand('rm -rf /', secScenario);
    expect(unknown.lines[0]?.text).toContain('Command not supported in browser simulation');
  });
});

describe('Documentation search and structure', () => {
  it('includes all 11 required documentation sections', () => {
    expect(DOC_SECTIONS).toHaveLength(11);
  });

  it('filters documentation sections by keyword accurately', () => {
    const policyMatches = filterDocSections('policy');
    expect(policyMatches.some((s) => s.id === 'project-policies')).toBe(true);

    const ollamaMatches = filterDocSections('ollama');
    expect(ollamaMatches.some((s) => s.id === 'configuration' || s.id === 'troubleshooting')).toBe(true);

    const noMatches = filterDocSections('zzzz-nonexistent-term');
    expect(noMatches).toHaveLength(0);
  });
});
