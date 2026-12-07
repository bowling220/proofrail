import { EXIT_CODES } from '../core/exit-codes.js';
import { inspectGitRepository } from '../git/git-client.js';
import { loadReportById } from '../history/history-store.js';
import {
  clearTeamsProfile,
  connectRepoToTeams,
  getConnectedTeamsRepo,
  getTeamsProfile,
  getTeamsStorePath,
  isAllowedTeamsEndpoint,
  saveTeamsProfile,
} from './credentials.js';
import { fetchTeamsWhoAmI, uploadReportToTeams } from './client.js';

export async function handleTeamsLogin(opts: {
  token?: string;
  endpoint?: string;
  json?: boolean;
}): Promise<number> {
  const token = (opts.token ?? process.env.PROOFVOW_TEAMS_TOKEN ?? '').trim();
  const endpoint = (opts.endpoint ?? process.env.PROOFVOW_TEAMS_ENDPOINT ?? 'http://127.0.0.1:8787').trim();

  if (!token) {
    console.error('Missing API token. Pass --token <pvt_...> or set PROOFVOW_TEAMS_TOKEN.');
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const endpointCheck = isAllowedTeamsEndpoint(endpoint);
  if (!endpointCheck.valid) {
    console.error(`Rejected endpoint: ${endpointCheck.reason}`);
    return EXIT_CODES.CONFIG_ERROR;
  }

  const candidateProfile = {
    endpoint: endpoint.replace(/\/+$/, ''),
    token,
    savedAt: new Date().toISOString(),
  };

  try {
    const info = await fetchTeamsWhoAmI(candidateProfile);
    saveTeamsProfile({
      ...candidateProfile,
      orgId: info.organization.id,
      orgSlug: info.organization.slug,
      credentialName: info.credentialName,
    });

    if (opts.json) {
      console.log(
        JSON.stringify(
          {
            loggedIn: true,
            endpoint: candidateProfile.endpoint,
            organization: info.organization,
            credentialName: info.credentialName,
            scopes: info.scopes,
            storePath: getTeamsStorePath(),
          },
          null,
          2,
        ),
      );
    } else {
      console.log(`[PASS] Authenticated with ProofVow Teams (${info.organization.name} / ${info.organization.slug}).`);
      console.log(`Credential : ${info.credentialName} (scopes: ${info.scopes.join(', ')})`);
      console.log(`Stored at  : ${getTeamsStorePath()} (outside repository)`);
    }
    return EXIT_CODES.SUCCESS;
  } catch (err) {
    console.error(`[FAIL] Teams authentication failed: ${err instanceof Error ? err.message : String(err)}`);
    return EXIT_CODES.RUNTIME_ERROR;
  }
}

export async function handleTeamsStatus(opts: { json?: boolean }): Promise<number> {
  const profile = getTeamsProfile();
  const git = await inspectGitRepository(process.cwd());
  const link = getConnectedTeamsRepo(git.repoRoot);

  if (!profile) {
    if (opts.json) {
      console.log(JSON.stringify({ loggedIn: false, connectedRepo: link }, null, 2));
    } else {
      console.log('ProofVow Teams: Not logged in (local-only open-source CLI mode active).');
      console.log('Run `proofvow teams login --token <token> --endpoint <url>` to connect a Teams workspace.');
    }
    return EXIT_CODES.SUCCESS;
  }

  let remoteStatus: unknown = null;
  let remoteError: string | null = null;
  try {
    remoteStatus = await fetchTeamsWhoAmI(profile);
  } catch (err) {
    remoteError = err instanceof Error ? err.message : String(err);
  }

  if (opts.json) {
    console.log(
      JSON.stringify(
        {
          loggedIn: true,
          endpoint: profile.endpoint,
          orgSlug: profile.orgSlug,
          credentialName: profile.credentialName,
          connectedRepo: link,
          remoteStatus,
          remoteError,
        },
        null,
        2,
      ),
    );
  } else {
    console.log(`ProofVow Teams Endpoint : ${profile.endpoint}`);
    console.log(`Organization            : ${profile.orgSlug ?? 'unknown'}`);
    console.log(`Credential              : ${profile.credentialName ?? 'saved'}`);
    console.log(
      `Connected Repository    : ${link ? `${link.repoId}${link.repoFullName ? ` (${link.repoFullName})` : ''}` : 'Not connected (run proofvow teams connect --repo <repoId>)'}`,
    );
    if (remoteError) {
      console.log(`[WARN] Remote status check failed: ${remoteError}`);
    }
  }
  return EXIT_CODES.SUCCESS;
}

export async function handleTeamsLogout(): Promise<number> {
  clearTeamsProfile();
  console.log('[PASS] Removed saved ProofVow Teams credentials from user-local config.');
  return EXIT_CODES.SUCCESS;
}

export async function handleTeamsConnect(opts: { repo?: string; json?: boolean }): Promise<number> {
  const profile = getTeamsProfile();
  if (!profile) {
    console.error('[FAIL] Not logged in to ProofVow Teams. Run `proofvow teams login` first.');
    return EXIT_CODES.RUNTIME_ERROR;
  }
  if (!opts.repo) {
    console.error('Missing --repo <repoId>. List registered repository IDs with `proofvow teams status --json`.');
    return EXIT_CODES.CONFIG_ERROR;
  }

  const git = await inspectGitRepository(process.cwd());
  let repoFullName: string | undefined;
  try {
    const whoami = await fetchTeamsWhoAmI(profile);
    const match = whoami.repositories.find((r) => r.id === opts.repo || r.full_name === opts.repo);
    if (!match) {
      console.error(`[FAIL] Repository "${opts.repo}" was not found in organization "${whoami.organization.slug}". Register it in the Teams dashboard first.`);
      return EXIT_CODES.RUNTIME_ERROR;
    }
    repoFullName = match.full_name;
    const link = connectRepoToTeams(git.repoRoot, match.id, match.full_name);
    if (opts.json) {
      console.log(JSON.stringify({ connected: true, link }, null, 2));
    } else {
      console.log(`[PASS] Connected ${git.repoRoot} to Teams repository ${match.full_name} (${match.id}).`);
      console.log('Note: Reports are NEVER uploaded automatically unless you run `proofvow teams upload` or pass `--upload`.');
    }
    return EXIT_CODES.SUCCESS;
  } catch (err) {
    console.error(`[FAIL] Could not connect repository (${repoFullName ?? opts.repo}): ${err instanceof Error ? err.message : String(err)}`);
    return EXIT_CODES.RUNTIME_ERROR;
  }
}

export async function handleTeamsUpload(
  reportId: string | undefined,
  opts: { repo?: string; developer?: string; json?: boolean },
): Promise<number> {
  const profile = getTeamsProfile();
  if (!profile) {
    console.error('[FAIL] Not logged in to ProofVow Teams. Run `proofvow teams login` first.');
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const git = await inspectGitRepository(process.cwd());
  const link = getConnectedTeamsRepo(git.repoRoot);
  const targetRepoId = opts.repo ?? link?.repoId;

  if (!targetRepoId) {
    console.error('[FAIL] Repository is not connected. Run `proofvow teams connect --repo <repoId>` or pass `--repo <repoId>`.');
    return EXIT_CODES.CONFIG_ERROR;
  }

  const report = loadReportById(git.repoRoot, reportId ?? 'latest');

  if (!report) {
    console.error('[FAIL] No local verification report found to upload. Run `proofvow check` first.');
    return EXIT_CODES.RUNTIME_ERROR;
  }

  try {
    const res = await uploadReportToTeams(profile, targetRepoId, report, opts.developer);
    if (opts.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      console.log(
        `[PASS] ${res.deduplicated ? 'Report already ingested (deduplicated)' : 'Uploaded verification report'}: ${res.reportId}`,
      );
      console.log(`Trust Level : ${res.evidenceTrustLevel} (signed: ${res.isSigned ? 'yes' : 'no'})`);
      console.log('Transmitted : Structured verification metadata, check exit codes, redacted findings, and SHA-256 fingerprint only (no source code, no credentials).');
      console.log(`Note        : ${res.notice}`);
    }
    return EXIT_CODES.SUCCESS;
  } catch (err) {
    console.error(`[FAIL] Report upload failed: ${err instanceof Error ? err.message : String(err)}`);
    return EXIT_CODES.RUNTIME_ERROR;
  }
}
