import type { EvidenceReport } from '../core/types.js';

interface SarifResult {
  ruleId: string;
  level: 'error' | 'warning' | 'note';
  message: { text: string };
  locations?: Array<{
    physicalLocation: {
      artifactLocation: { uri: string };
      region?: { startLine: number };
    };
  }>;
}

interface SarifRule {
  id: string;
  name: string;
  shortDescription: { text: string };
  defaultConfiguration: { level: 'error' | 'warning' | 'note' };
}

function mapSeverityToSarif(severity: string): 'error' | 'warning' | 'note' {
  switch (severity) {
    case 'critical':
    case 'high':
      return 'error';
    case 'medium':
      return 'warning';
    default:
      return 'note';
  }
}

/**
 * Renders a SARIF 2.1.0 document for GitHub Code Scanning and IDE integrations.
 * Clearly distinguishes heuristic findings from policy violations and failed checks.
 */
export function renderSarifReport(report: EvidenceReport): string {
  const rulesMap = new Map<string, SarifRule>();
  const results: SarifResult[] = [];

  const registerRule = (
    id: string,
    name: string,
    description: string,
    level: 'error' | 'warning' | 'note',
  ): void => {
    if (!rulesMap.has(id)) {
      rulesMap.set(id, {
        id,
        name,
        shortDescription: { text: description },
        defaultConfiguration: { level },
      });
    }
  };

  for (const finding of report.securityFindings) {
    const level = mapSeverityToSarif(finding.severity);
    registerRule(finding.ruleId, finding.title, `${finding.explanation} (Heuristic)`, level);
    results.push({
      ruleId: finding.ruleId,
      level,
      message: {
        text: `[Heuristic Security] ${finding.title}. ${finding.recommendation}${finding.redactedMatch ? ` (Match: ${finding.redactedMatch})` : ''}`,
      },
      locations: [
        {
          physicalLocation: {
            artifactLocation: { uri: finding.file },
            ...(finding.line ? { region: { startLine: finding.line } } : {}),
          },
        },
      ],
    });
  }

  for (const risk of report.riskFindings) {
    const level = mapSeverityToSarif(risk.severity);
    registerRule(risk.id, risk.title, `${risk.explanation} (Heuristic)`, level);
    const primaryFile = risk.files[0];
    results.push({
      ruleId: risk.id,
      level,
      message: {
        text: `[Heuristic Risk] ${risk.title}: ${risk.explanation}${risk.recommendation ? ` ${risk.recommendation}` : ''}`,
      },
      ...(primaryFile
        ? {
            locations: [
              {
                physicalLocation: {
                  artifactLocation: { uri: primaryFile },
                },
              },
            ],
          }
        : {}),
    });
  }

  for (const violation of report.policyViolations) {
    const ruleId = `policy:${violation.policyName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const level = mapSeverityToSarif(violation.severity);
    registerRule(ruleId, violation.policyName, violation.reason, level);
    const primaryFile = violation.matchedFiles[0];
    results.push({
      ruleId,
      level,
      message: { text: `[Policy Violation] ${violation.reason}` },
      ...(primaryFile
        ? {
            locations: [
              {
                physicalLocation: {
                  artifactLocation: { uri: primaryFile },
                },
              },
            ],
          }
        : {}),
    });
  }

  for (const tamper of report.tamperFindings ?? []) {
    const level = mapSeverityToSarif(tamper.severity);
    registerRule(tamper.id, tamper.title, tamper.explanation, level);
    const primaryFile = tamper.files[0];
    results.push({
      ruleId: tamper.id,
      level,
      message: { text: `[Integrity / Tamper] ${tamper.title}: ${tamper.explanation}` },
      ...(primaryFile
        ? {
            locations: [
              {
                physicalLocation: {
                  artifactLocation: { uri: primaryFile },
                },
              },
            ],
          }
        : {}),
    });
  }

  for (const check of report.checks) {
    if (check.status === 'failed' || check.status === 'timed_out') {
      const ruleId = `check:${check.id}`;
      registerRule(ruleId, check.name, `Verification command failed: ${check.displayCommand}`, 'error');
      results.push({
        ruleId,
        level: 'error',
        message: {
          text: `[Verification ${check.status.toUpperCase()}] ${check.name} (${check.displayCommand}): ${check.reason ?? 'non-zero exit code'}`,
        },
      });
    }
  }

  const sarif = {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'ProofVow',
            version: report.proofvowVersion,
            informationUri: 'https://bowling220.github.io/proofvow/',
            rules: Array.from(rulesMap.values()),
          },
        },
        results,
      },
    ],
  };

  return JSON.stringify(sarif, null, 2);
}
