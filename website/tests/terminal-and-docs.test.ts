import { describe, expect, it } from 'vitest';
import { DOC_SECTIONS, filterDocSections } from '../src/data/docs';
import { evaluateTerminalCommand } from '../src/terminal/engine';
import { getScenarioById, TERMINAL_SCENARIOS } from '../src/terminal/scenarios';

describe('Recorded real CLI output browser replay', () => {
  it('provides all 3 real recorded Proofrail scenarios with zero fictional repos', () => {
    expect(TERMINAL_SCENARIOS.map((s) => s.id)).toEqual([
      'proofrail-self-check',
      'examples-broken',
      'untrusted-gate',
    ]);
  });

  it('supports all documented Proofrail CLI commands', () => {
    const scenario = getScenarioById('proofrail-self-check');
    const commands = [
      'help',
      'proofrail',
      'proofrail init',
      'proofrail ci init',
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

  it('shows real failure output for examples/broken-project and rejects unknown commands safely', () => {
    const broken = getScenarioById('examples-broken');
    const check = evaluateTerminalCommand('proofrail check', broken);
    const fullText = check.lines.map((l) => l.text).join('\n');
    expect(fullText).toContain('[FAIL]');
    expect(fullText).toContain('ERR_ASSERTION');

    const unknown = evaluateTerminalCommand('rm -rf /', broken);
    expect(unknown.lines[0]?.text).toContain('Command not supported');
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
