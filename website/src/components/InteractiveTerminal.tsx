import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Terminal as TerminalIcon } from 'lucide-react';
import { evaluateTerminalCommand, SUGGESTED_COMMANDS } from '../terminal/engine';
import {
  getScenarioById,
  TERMINAL_SCENARIOS,
  type ScenarioId,
  type TerminalLine,
} from '../terminal/scenarios';

interface InteractiveTerminalProps {
  initialScenario?: ScenarioId;
  compact?: boolean;
}

function getToneClass(tone: TerminalLine['tone']): string {
  switch (tone) {
    case 'cmd':
      return 't-cmd';
    case 'pass':
      return 't-pass';
    case 'fail':
      return 't-fail';
    case 'warn':
      return 't-warn';
    case 'info':
      return 't-info';
    case 'muted':
      return 't-muted';
    default:
      return '';
  }
}

export function InteractiveTerminal({
  initialScenario = 'proofrail-self-check',
  compact = false,
}: InteractiveTerminalProps) {
  const [scenarioId, setScenarioId] = useState<ScenarioId>(initialScenario);
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [isRunning, setIsRunning] = useState(false);

  const outputRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const scenario = getScenarioById(scenarioId);

  const clearPendingTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  const runCommand = (rawCommand: string, targetScenario = scenario, replaceBuffer = false) => {
    const trimmed = rawCommand.trim();
    if (!trimmed) return;

    clearPendingTimers();
    const evaluation = evaluateTerminalCommand(trimmed, targetScenario);

    setCmdHistory((prev) => (prev[0] === trimmed ? prev : [trimmed, ...prev.slice(0, 29)]));
    setHistoryIndex(-1);

    if (evaluation.clear) {
      setLines([]);
      setIsRunning(false);
      return;
    }

    const headerLine: TerminalLine = { text: `$ ${trimmed}`, tone: 'cmd' };
    if (replaceBuffer) {
      setLines([headerLine]);
    } else {
      setLines((prev) => [...prev, ...(prev.length > 0 ? [{ text: '' }] : []), headerLine]);
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const hasDelays = !prefersReducedMotion && evaluation.lines.some((l) => (l.delayMs ?? 0) > 0);
    if (!hasDelays) {
      setLines((prev) => [...prev, ...evaluation.lines]);
      setIsRunning(false);
      return;
    }

    setIsRunning(true);
    let elapsed = 0;
    evaluation.lines.forEach((line, idx) => {
      elapsed += line.delayMs ?? 45;
      const timerId = window.setTimeout(() => {
        setLines((prev) => [...prev, line]);
        if (idx === evaluation.lines.length - 1) {
          setIsRunning(false);
        }
      }, elapsed);
      timersRef.current.push(timerId);
    });
  };

  // Run initial verification preview when mounting or switching scenarios
  useEffect(() => {
    const active = getScenarioById(scenarioId);
    runCommand('proofrail check', active, true);
    return () => clearPendingTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioId]);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [lines]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    runCommand(input);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length === 0) return;
      const next = Math.min(historyIndex + 1, cmdHistory.length - 1);
      setHistoryIndex(next);
      setInput(cmdHistory[next] ?? '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        setInput('');
      } else {
        const next = historyIndex - 1;
        setHistoryIndex(next);
        setInput(cmdHistory[next] ?? '');
      }
    }
  };

  const handleReset = () => {
    clearPendingTimers();
    runCommand('proofrail check', scenario, true);
    setInput('');
  };

  return (
    <div className="terminal-shell" aria-label="Interactive Proofrail terminal simulation">
      <div className="terminal-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="terminal-dots" aria-hidden="true">
            <span className="terminal-dot" />
            <span className="terminal-dot" />
            <span className="terminal-dot" />
          </div>
          <TerminalIcon size={14} color="#a1a1aa" aria-hidden="true" />
          <span className="terminal-title">
            {scenario.repoName} ({scenario.branch})
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="terminal-sim-badge">Recorded Real CLI Output</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleReset}
            aria-label="Reset terminal simulation"
            style={{ padding: '4px 8px' }}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div className="terminal-scenarios" role="tablist" aria-label="Example repository scenarios">
        {TERMINAL_SCENARIOS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === scenarioId}
            className={`scenario-tab${item.id === scenarioId ? ' active' : ''}`}
            onClick={() => setScenarioId(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        ref={outputRef}
        className="terminal-body"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        style={compact ? { height: 340 } : { height: 410 }}
        onClick={() => inputRef.current?.focus()}
      >
        {lines.map((line, idx) => (
          <div key={idx} className={`terminal-line ${getToneClass(line.tone)}`}>
            {line.text || '\u00A0'}
          </div>
        ))}
        {isRunning && (
          <div className="terminal-line t-muted">Running simulated verification...</div>
        )}
      </div>

      <form className="terminal-input-row" onSubmit={handleSubmit}>
        <label htmlFor="proofrail-term-input" className="sr-only">
          Enter a simulated Proofrail CLI command
        </label>
        <span className="terminal-prompt" aria-hidden="true">
          $
        </span>
        <input
          id="proofrail-term-input"
          ref={inputRef}
          type="text"
          className="terminal-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder='Type a command (e.g. "proofrail explain" or "help")...'
          autoComplete="off"
          spellCheck={false}
        />
        <button type="submit" className="btn btn-secondary btn-sm">
          Run
        </button>
      </form>

      <div className="terminal-suggestions" aria-label="Suggested commands">
        <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
          Try:
        </span>
        {SUGGESTED_COMMANDS.map((cmd) => (
          <button
            key={cmd}
            type="button"
            className="cmd-chip"
            onClick={() => runCommand(cmd)}
          >
            {cmd}
          </button>
        ))}
      </div>
    </div>
  );
}
