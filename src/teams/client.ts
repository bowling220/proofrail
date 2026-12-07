import type { EvidenceReport } from '../core/types.js';
import type { TeamsCredentialProfile } from './credentials.js';

export interface TeamsWhoAmIResponse {
  credentialId: string;
  credentialName: string;
  scopes: string[];
  organization: {
    id: string;
    slug: string;
    name: string;
    planId: string;
    subscriptionStatus: string;
    isEntitled: boolean;
  };
  repositories: Array<{ id: string; name: string; full_name: string; default_branch: string }>;
}

export interface TeamsUploadResponse {
  id: string;
  reportId: string;
  deduplicated: boolean;
  evidenceTrustLevel: string;
  isSigned: boolean;
  notice: string;
}

/**
 * Strips raw stdout/stderr and any source code blobs, transmitting ONLY structured
 * verification metadata, redacted findings, check outcomes, and SHA-256 fingerprints.
 * Never upgrades unsigned local reports into signed evidence.
 */
export function buildSanitizedUploadPayload(
  repoId: string,
  report: EvidenceReport,
  developerLabel?: string,
): Record<string, unknown> {
  return {
    repoId,
    developerLabel,
    report: {
      schemaVersion: report.schemaVersion,
      reportId: report.reportId,
      proofvowVersion: report.proofvowVersion,
      timestamp: report.timestamp,
      repository: {
        name: report.repository.name,
        branch: report.repository.branch,
        commitHash: report.repository.commitHash,
        shortCommitHash: report.repository.shortCommitHash,
        scope: report.repository.scope,
      },
      fingerprint: {
        algorithm: report.fingerprint.algorithm,
        value: report.fingerprint.value,
        fileCount: report.fingerprint.fileCount,
      },
      attestation: {
        signed: report.attestation.signed,
        trustLevel: report.attestation.trustLevel,
        note: report.attestation.note,
      },
      overallStatus: report.overallStatus,
      summary: report.summary,
      checks: report.checks.map((c) => ({
        id: c.id,
        name: c.name,
        category: c.category,
        displayCommand: c.displayCommand,
        status: c.status,
        exitCode: c.exitCode,
        durationMs: c.durationMs,
        reason: c.reason,
      })),
      riskFindings: report.riskFindings.map((r) => ({
        id: r.id,
        category: r.category,
        severity: r.severity,
        title: r.title,
        explanation: r.explanation,
        files: r.files,
      })),
      securityFindings: report.securityFindings.map((s) => ({
        id: s.id,
        ruleId: s.ruleId,
        severity: s.severity,
        title: s.title,
        explanation: s.explanation,
        file: s.file,
        line: s.line,
        redactedMatch: s.redactedMatch,
        recommendation: s.recommendation,
      })),
      tamperFindings: report.tamperFindings.map((t) => ({
        id: t.id,
        category: t.category,
        severity: t.severity,
        title: t.title,
        explanation: t.explanation,
        files: t.files,
        blocking: t.blocking,
      })),
      policyViolations: report.policyViolations.map((p) => ({
        policyName: p.policyName,
        severity: p.severity,
        matchedFiles: p.matchedFiles,
        missingOrFailedChecks: p.missingOrFailedChecks,
        reason: p.reason,
      })),
    },
  };
}

export async function fetchTeamsWhoAmI(profile: TeamsCredentialProfile): Promise<TeamsWhoAmIResponse> {
  const resp = await fetch(`${profile.endpoint}/api/ingest/whoami`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${profile.token}`,
      Accept: 'application/json',
    },
  });
  const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Teams API error (${resp.status})`);
  }
  return data as unknown as TeamsWhoAmIResponse;
}

export async function uploadReportToTeams(
  profile: TeamsCredentialProfile,
  repoId: string,
  report: EvidenceReport,
  developerLabel?: string,
): Promise<TeamsUploadResponse> {
  const payload = buildSanitizedUploadPayload(repoId, report, developerLabel);
  const resp = await fetch(`${profile.endpoint}/api/ingest/reports`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${profile.token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
  if (!resp.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Upload failed (${resp.status})`);
  }
  return data as unknown as TeamsUploadResponse;
}
