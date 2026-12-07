import { createServer } from 'node:http';
import { mkdtempSync, rmSync, existsSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  clearTeamsProfile,
  connectRepoToTeams,
  getConnectedTeamsRepo,
  getTeamsProfile,
  getTeamsStorePath,
  isAllowedTeamsEndpoint,
  saveTeamsProfile,
} from '../../src/teams/credentials.js';
import { buildSanitizedUploadPayload, fetchTeamsWhoAmI, uploadReportToTeams } from '../../src/teams/client.js';
import type { EvidenceReport } from '../../src/core/types.js';

function makeSampleReport(): EvidenceReport {
  return {
    schemaVersion: '1.1.0',
    reportId: 'pv-2026-12-07T12-00-00-000Z-abc123',
    proofvowVersion: '0.1.0-beta.1',
    proofrailVersion: '0.1.0-beta.1',
    timestamp: '2026-12-07T12:00:00.000Z',
    repository: {
      name: 'sample-app',
      rootDir: '/tmp/sample-app',
      isGitRepo: true,
      branch: 'main',
      detachedHead: false,
      commitHash: '1234567890abcdef1234567890abcdef12345678',
      shortCommitHash: '1234567',
      scope: 'working-tree',
    },
    snapshot: {
      kind: 'working-tree',
      executionBackend: 'local-unsandboxed',
      preFingerprint: 'a'.repeat(64),
      postFingerprint: 'a'.repeat(64),
      mutatedDuringRun: false,
      configFingerprint: 'b'.repeat(64),
      note: 'Local run',
    },
    project: {
      adapterId: 'js-ts',
      projectType: 'TypeScript',
      language: 'typescript',
      packageManager: 'npm',
      workspacesCount: 0,
    },
    fingerprint: {
      algorithm: 'sha256',
      value: 'a'.repeat(64),
      fileCount: 2,
      note: 'SHA-256 working-tree fingerprint',
    },
    attestation: {
      signed: false,
      storageLocation: 'user-local',
      trustLevel: 'local-unsigned',
      note: 'Unsigned local report',
    },
    changedFiles: [],
    testPlan: {
      relatedTestFiles: [],
      potentiallyUntestedFiles: [],
      strategy: 'full-suite',
      rationale: 'Full suite',
      recommendedChecks: ['tests'],
      confidence: 'high',
      notes: [],
    },
    riskFindings: [],
    securityFindings: [],
    tamperFindings: [],
    checks: [
      {
        id: 'tests',
        name: 'Test suite',
        category: 'tests',
        displayCommand: 'npm test',
        status: 'passed',
        exitCode: 0,
        durationMs: 420,
        stdout: 'SUPER_SECRET_STDOUT_SHOULD_NOT_BE_UPLOADED',
        stderr: 'SUPER_SECRET_STDERR_SHOULD_NOT_BE_UPLOADED',
        startedAt: '2026-12-07T12:00:00.000Z',
        finishedAt: '2026-12-07T12:00:00.420Z',
      },
    ],
    policyViolations: [],
    skippedChecks: [],
    warnings: [],
    overallStatus: 'passed',
    summary: { passed: 1, failed: 0, skipped: 0, unavailable: 0, timedOut: 0, totalDurationMs: 420 },
    disclaimer: 'Local report',
  };
}

describe('ProofVow Teams CLI integration', () => {
  const tempDirs: string[] = [];
  const prevConfigDir = process.env.PROOFVOW_CONFIG_DIR;

  afterEach(() => {
    if (prevConfigDir === undefined) delete process.env.PROOFVOW_CONFIG_DIR;
    else process.env.PROOFVOW_CONFIG_DIR = prevConfigDir;
    for (const d of tempDirs.splice(0)) {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it('rejects insecure remote HTTP endpoints and allows HTTPS or localhost', () => {
    expect(isAllowedTeamsEndpoint('http://teams.example.com').valid).toBe(false);
    expect(isAllowedTeamsEndpoint('https://api.proofvow.example').valid).toBe(true);
    expect(isAllowedTeamsEndpoint('http://127.0.0.1:8787').valid).toBe(true);
  });

  it('strips raw stdout/stderr and preserves unsigned provenance in upload payloads', () => {
    const payload = buildSanitizedUploadPayload('repo_123', makeSampleReport(), 'dev-alice');
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain('SUPER_SECRET_STDOUT_SHOULD_NOT_BE_UPLOADED');
    expect(serialized).not.toContain('SUPER_SECRET_STDERR_SHOULD_NOT_BE_UPLOADED');
    expect(serialized).toContain('local-unsigned');
  });

  it('stores credentials outside the repository and uploads reports to Teams API', async () => {
    const configDir = mkdtempSync(join(tmpdir(), 'pv-teams-cfg-'));
    const repoDir = mkdtempSync(join(tmpdir(), 'pv-teams-repo-'));
    tempDirs.push(configDir, repoDir);
    process.env.PROOFVOW_CONFIG_DIR = configDir;

    let receivedBody: Record<string, unknown> | null = null;
    const server = createServer(async (req, res) => {
      if (req.headers.authorization !== 'Bearer pvt_test_token_1234567890123456') {
        res.statusCode = 401;
        res.end(JSON.stringify({ error: 'Unauthorized' }));
        return;
      }
      if (req.url === '/api/ingest/whoami') {
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            credentialId: 'cred_1',
            credentialName: 'laptop',
            scopes: ['reports:write', 'repos:read'],
            organization: {
              id: 'org_1',
              slug: 'acme',
              name: 'Acme',
              planId: 'starter',
              subscriptionStatus: 'active',
              isEntitled: true,
            },
            repositories: [{ id: 'repo_1', name: 'sample-app', full_name: 'acme/sample-app', default_branch: 'main' }],
          }),
        );
        return;
      }
      if (req.url === '/api/ingest/reports' && req.method === 'POST') {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(Buffer.from(c));
        receivedBody = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
        res.statusCode = 201;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            id: 'run_1',
            reportId: 'pv-2026-12-07T12-00-00-000Z-abc123',
            deduplicated: false,
            evidenceTrustLevel: 'local-unsigned',
            isSigned: false,
            notice: 'Stored as unsigned local report.',
          }),
        );
        return;
      }
      res.statusCode = 404;
      res.end();
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;

    try {
      const profile = {
        endpoint: `http://127.0.0.1:${port}`,
        token: 'pvt_test_token_1234567890123456',
        savedAt: new Date().toISOString(),
      };
      saveTeamsProfile(profile);
      expect(getTeamsStorePath().startsWith(realpathSync(configDir))).toBe(true);
      expect(existsSync(join(repoDir, 'teams.json'))).toBe(false);

      const whoami = await fetchTeamsWhoAmI(profile);
      expect(whoami.organization.slug).toBe('acme');

      connectRepoToTeams(repoDir, 'repo_1', 'acme/sample-app');
      expect(getConnectedTeamsRepo(repoDir)?.repoId).toBe('repo_1');

      const uploadRes = await uploadReportToTeams(profile, 'repo_1', makeSampleReport(), 'alice');
      expect(uploadRes.isSigned).toBe(false);
      expect(uploadRes.evidenceTrustLevel).toBe('local-unsigned');
      expect(receivedBody?.repoId).toBe('repo_1');

      clearTeamsProfile();
      expect(getTeamsProfile()).toBeNull();
    } finally {
      server.close();
    }
  });
});
