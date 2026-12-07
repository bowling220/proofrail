import type { EvidenceReport } from '../core/types.js';

export interface ReportFormatOptions {
  stale?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMs(ms: number): string {
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(2)}s`;
}

export function renderMarkdownReport(
  report: EvidenceReport,
  options: ReportFormatOptions = {},
): string {
  const freshness =
    options.stale === undefined ? 'Recorded at verification time' : options.stale ? 'STALE (repo changed since run)' : 'CURRENT';
  const lines: string[] = [];

  lines.push(`# ProofVow Verification Report`);
  lines.push('');
  lines.push(`- **Overall Status:** \`${report.overallStatus.toUpperCase()}\``);
  lines.push(`- **Report ID:** \`${report.reportId}\``);
  lines.push(`- **ProofVow Version:** \`${report.proofvowVersion}\``);
  lines.push(`- **Timestamp:** ${report.timestamp}`);
  lines.push(`- **Evidence Freshness:** ${freshness}`);
  lines.push(`- **Snapshot:** \`${report.snapshot.kind}\` (backend: \`${report.snapshot.executionBackend}\`, mutated during run: \`${report.snapshot.mutatedDuringRun}\`)`);
  lines.push(`- **Attestation:** \`${report.attestation.trustLevel}\` (stored: \`${report.attestation.storageLocation}\`)`);
  lines.push(`- **Repository:** ${report.repository.name} (branch: \`${report.repository.branch ?? 'n/a'}\`, commit: \`${report.repository.shortCommitHash ?? 'none'}\`, scope: \`${report.repository.scope}\`)`);
  lines.push(`- **Project:** ${report.project.projectType} (${report.project.packageManager})`);
  lines.push(`- **Working-Tree Fingerprint:** \`sha256:${report.fingerprint.value}\``);
  lines.push(`- **Total Duration:** ${formatMs(report.summary.totalDurationMs)}`);
  lines.push('');

  if (report.tamperFindings.length > 0) {
    lines.push('## Verification Integrity / Tamper Findings');
    lines.push('');
    for (const t of report.tamperFindings) {
      lines.push(`- **[${t.severity.toUpperCase()}] ${t.title}**: ${t.explanation}`);
    }
    lines.push('');
  }

  lines.push('## Verified Command Execution (Factual Exit Codes)');
  lines.push('');
  if (report.checks.length === 0) {
    lines.push('_No verification commands were executed._');
  } else {
    lines.push('| Status | Check | Command | Exit Code | Duration |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const c of report.checks) {
      lines.push(
        `| \`${c.status.toUpperCase()}\` | ${c.name} | \`${c.displayCommand}\` | ${c.exitCode ?? 'n/a'} | ${formatMs(c.durationMs)} |`,
      );
    }
  }
  lines.push('');

  if (report.skippedChecks.length > 0) {
    lines.push('## Skipped Checks (Never Counted as Passing)');
    lines.push('');
    for (const s of report.skippedChecks) {
      lines.push(`- **${s.name}** (\`${s.category}\`): ${s.reason}`);
    }
    lines.push('');
  }

  if (report.policyViolations.length > 0) {
    lines.push('## Policy Violations');
    lines.push('');
    for (const v of report.policyViolations) {
      lines.push(`- **[${v.severity.toUpperCase()}] ${v.policyName}**: ${v.reason}`);
    }
    lines.push('');
  }

  if (report.securityFindings.length > 0) {
    lines.push('## Security Findings (Heuristic — Not a Complete Security Audit)');
    lines.push('');
    for (const f of report.securityFindings) {
      const loc = f.line ? `${f.file}:${f.line}` : f.file;
      lines.push(
        `- **[${f.severity.toUpperCase()}] ${f.title}** (\`${loc}\`)${f.redactedMatch ? ` — Match: \`${f.redactedMatch}\`` : ''}. ${f.recommendation}`,
      );
    }
    lines.push('');
  }

  if (report.riskFindings.length > 0) {
    lines.push('## Change-Risk Analysis (Heuristic)');
    lines.push('');
    for (const r of report.riskFindings) {
      lines.push(`- **[${r.severity.toUpperCase()}] ${r.title}**: ${r.explanation} (${r.files.slice(0, 5).join(', ')})`);
    }
    lines.push('');
  }

  if (report.changedFiles.length > 0) {
    lines.push(`## Changed Files (${report.changedFiles.length})`);
    lines.push('');
    for (const f of report.changedFiles.slice(0, 50)) {
      lines.push(`- \`${f.path}\` (${f.status}, +${f.additions}/-${f.deletions})`);
    }
    lines.push('');
  }

  if (report.warnings.length > 0) {
    lines.push('## Unresolved Warnings');
    lines.push('');
    for (const w of report.warnings) {
      lines.push(`- ${w}`);
    }
    lines.push('');
  }

  lines.push('---');
  lines.push(`_${report.disclaimer}_`);
  lines.push('');
  return lines.join('\n');
}

export function renderHtmlReport(
  report: EvidenceReport,
  options: ReportFormatOptions = {},
): string {
  const freshness =
    options.stale === undefined ? 'Recorded at run time' : options.stale ? 'STALE' : 'CURRENT';
  const statusColor =
    report.overallStatus === 'passed'
      ? '#34d399'
      : report.overallStatus === 'failed'
        ? '#f87171'
        : '#fbbf24';

  const checkRows =
    report.checks.length === 0
      ? '<tr><td colspan="5">No commands executed.</td></tr>'
      : report.checks
          .map(
            (c) => `<tr>
  <td><strong>${escapeHtml(c.status.toUpperCase())}</strong></td>
  <td>${escapeHtml(c.name)}</td>
  <td><code>${escapeHtml(c.displayCommand)}</code></td>
  <td>${c.exitCode !== null ? escapeHtml(String(c.exitCode)) : 'n/a'}</td>
  <td>${escapeHtml(formatMs(c.durationMs))}</td>
</tr>`,
          )
          .join('\n');

  const securityItems =
    report.securityFindings.length === 0
      ? '<p class="muted">No heuristic security findings.</p>'
      : `<ul>${report.securityFindings
          .map(
            (f) =>
              `<li><strong>[${escapeHtml(f.severity.toUpperCase())}] ${escapeHtml(f.title)}</strong> (${escapeHtml(f.file)}${f.line ? `:${f.line}` : ''})${f.redactedMatch ? ` — <code>${escapeHtml(f.redactedMatch)}</code>` : ''}</li>`,
          )
          .join('')}</ul>`;

  const riskItems =
    report.riskFindings.length === 0
      ? '<p class="muted">No heuristic risk findings.</p>'
      : `<ul>${report.riskFindings
          .map(
            (r) =>
              `<li><strong>[${escapeHtml(r.severity.toUpperCase())}] ${escapeHtml(r.title)}</strong> — ${escapeHtml(r.explanation)}</li>`,
          )
          .join('')}</ul>`;

  const policyItems =
    report.policyViolations.length === 0
      ? '<p class="muted">No policy violations.</p>'
      : `<ul>${report.policyViolations
          .map(
            (v) =>
              `<li><strong>[${escapeHtml(v.severity.toUpperCase())}] ${escapeHtml(v.policyName)}</strong> — ${escapeHtml(v.reason)}</li>`,
          )
          .join('')}</ul>`;

  const skippedItems =
    report.skippedChecks.length === 0
      ? ''
      : `<section><h2>Skipped Checks (Never Counted as Passing)</h2><ul>${report.skippedChecks
          .map((s) => `<li><strong>${escapeHtml(s.name)}</strong>: ${escapeHtml(s.reason)}</li>`)
          .join('')}</ul></section>`;

  const warningItems =
    report.warnings.length === 0
      ? ''
      : `<section><h2>Warnings</h2><ul>${report.warnings
          .map((w) => `<li>${escapeHtml(w)}</li>`)
          .join('')}</ul></section>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ProofVow Report — ${escapeHtml(report.repository.name)} (${escapeHtml(report.reportId)})</title>
  <style>
    body { margin: 0; background: #09090b; color: #f4f4f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; padding: 32px 20px; }
    main { max-width: 960px; margin: 0 auto; }
    h1, h2 { margin: 0 0 12px; letter-spacing: -0.02em; }
    h2 { margin-top: 28px; font-size: 1.15rem; border-bottom: 1px solid #27272f; padding-bottom: 6px; }
    .meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; background: #111116; border: 1px solid #27272f; border-radius: 8px; padding: 16px; margin: 16px 0; font-size: 0.9rem; }
    .status { display: inline-block; padding: 4px 10px; border-radius: 4px; font-family: monospace; font-weight: 700; border: 1px solid ${statusColor}; color: ${statusColor}; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 0.88rem; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #27272f; }
    th { background: #111116; color: #a1a1aa; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: #18181f; padding: 2px 5px; border-radius: 4px; }
    .muted { color: #a1a1aa; }
    footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #27272f; font-size: 0.82rem; color: #71717a; }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>ProofVow Verification Report</h1>
      <span class="status">${escapeHtml(report.overallStatus.toUpperCase())}</span>
    </header>
    <div class="meta">
      <div><strong>Repository:</strong> ${escapeHtml(report.repository.name)}</div>
      <div><strong>Branch / Commit:</strong> <code>${escapeHtml(report.repository.branch ?? 'n/a')}</code> / <code>${escapeHtml(report.repository.shortCommitHash ?? 'none')}</code></div>
      <div><strong>Project:</strong> ${escapeHtml(report.project.projectType)}</div>
      <div><strong>Duration:</strong> ${escapeHtml(formatMs(report.summary.totalDurationMs))}</div>
      <div><strong>Freshness:</strong> ${escapeHtml(freshness)}</div>
      <div><strong>Fingerprint:</strong> <code>sha256:${escapeHtml(report.fingerprint.value.slice(0, 16))}...</code></div>
    </div>
    <section>
      <h2>Verified Command Execution (Factual Exit Codes)</h2>
      <table>
        <thead><tr><th>Status</th><th>Check</th><th>Command</th><th>Exit</th><th>Duration</th></tr></thead>
        <tbody>${checkRows}</tbody>
      </table>
    </section>
    ${skippedItems}
    <section><h2>Policy Violations</h2>${policyItems}</section>
    <section><h2>Security Findings (Heuristic)</h2>${securityItems}</section>
    <section><h2>Change-Risk Analysis (Heuristic)</h2>${riskItems}</section>
    ${warningItems}
    <footer>${escapeHtml(report.disclaimer)}</footer>
  </main>
</body>
</html>
`;
}
