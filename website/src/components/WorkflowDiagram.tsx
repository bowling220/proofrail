export function WorkflowDiagram() {
  return (
    <div className="panel" style={{ padding: '28px 20px', overflowX: 'auto' }}>
      <svg
        viewBox="0 0 920 176"
        width="100%"
        role="img"
        aria-label="Workflow diagram: Coding Agent produces Git Changes, which Proofrail verifies to produce Verification Evidence"
        style={{ display: 'block', minWidth: 640, height: 'auto' }}
      >
        {/* Subtle horizontal infrastructure rails */}
        <line x1="20" y1="36" x2="900" y2="36" stroke="#1e1e24" strokeWidth="1" />
        <line x1="20" y1="140" x2="900" y2="140" stroke="#1e1e24" strokeWidth="1" />

        {/* Animated connectors */}
        <line x1="206" y1="88" x2="254" y2="88" stroke="#34d399" strokeWidth="2" className="flow-dash" />
        <polygon points="256,88 248,83 248,93" fill="#34d399" />

        <line x1="440" y1="88" x2="488" y2="88" stroke="#34d399" strokeWidth="2" className="flow-dash" />
        <polygon points="490,88 482,83 482,93" fill="#34d399" />

        <line x1="674" y1="88" x2="722" y2="88" stroke="#34d399" strokeWidth="2" className="flow-dash" />
        <polygon points="724,88 716,83 716,93" fill="#34d399" />

        {/* Node 1: Coding Agent */}
        <g transform="translate(20, 48)">
          <rect width="186" height="80" rx="8" fill="#111116" stroke="#27272f" strokeWidth="1.5" />
          <text x="16" y="28" fill="#71717a" fontFamily="JetBrains Mono, monospace" fontSize="11">
            01 · SOURCE
          </text>
          <text x="16" y="51" fill="#f4f4f5" fontFamily="Inter, sans-serif" fontWeight="600" fontSize="15">
            Coding Agent
          </text>
          <text x="16" y="69" fill="#a1a1aa" fontFamily="Inter, sans-serif" fontSize="12">
            AI agents or human devs
          </text>
        </g>

        {/* Node 2: Git Changes */}
        <g transform="translate(256, 48)">
          <rect width="184" height="80" rx="8" fill="#111116" stroke="#27272f" strokeWidth="1.5" />
          <text x="16" y="28" fill="#71717a" fontFamily="JetBrains Mono, monospace" fontSize="11">
            02 · DIFF
          </text>
          <text x="16" y="51" fill="#f4f4f5" fontFamily="Inter, sans-serif" fontWeight="600" fontSize="15">
            Git Changes
          </text>
          <text x="16" y="69" fill="#a1a1aa" fontFamily="Inter, sans-serif" fontSize="12">
            Staged, unstaged, branch
          </text>
        </g>

        {/* Node 3: Proofrail */}
        <g transform="translate(490, 48)">
          <rect width="184" height="80" rx="8" fill="#0d1914" stroke="#10b981" strokeWidth="1.75" />
          <text x="16" y="28" fill="#34d399" fontFamily="JetBrains Mono, monospace" fontSize="11">
            03 · VERIFY
          </text>
          <text x="16" y="51" fill="#f4f4f5" fontFamily="Inter, sans-serif" fontWeight="600" fontSize="15">
            Proofrail CLI
          </text>
          <text x="16" y="69" fill="#a1a1aa" fontFamily="Inter, sans-serif" fontSize="12">
            Real checks + risk + policy
          </text>
        </g>

        {/* Node 4: Verification Evidence */}
        <g transform="translate(724, 48)">
          <rect width="176" height="80" rx="8" fill="#111116" stroke="#27272f" strokeWidth="1.5" />
          <text x="16" y="28" fill="#34d399" fontFamily="JetBrains Mono, monospace" fontSize="11">
            04 · RECORD
          </text>
          <text x="16" y="51" fill="#f4f4f5" fontFamily="Inter, sans-serif" fontWeight="600" fontSize="15">
            Evidence Report
          </text>
          <text x="16" y="69" fill="#a1a1aa" fontFamily="Inter, sans-serif" fontSize="12">
            Exit codes + SHA-256 JSON
          </text>
        </g>
      </svg>
    </div>
  );
}
