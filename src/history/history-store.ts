import { mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { EvidenceReport, StoredReportMeta } from '../core/types.js';
import { getUserEvidenceDir } from '../security/trust-store.js';
import { isDirectory, readJsonFileSafe, writeFileAtomic } from '../utils/fs.js';

export const REPORTS_REL_DIR = '.proofvow/reports';
export const LEGACY_REPORTS_REL_DIR = '.proofrail/reports';

export function getReportsDir(rootDir: string, useUserDir = false): string {
  if (useUserDir) {
    return getUserEvidenceDir(rootDir);
  }
  return join(rootDir, '.proofvow', 'reports');
}

export function saveEvidenceReport(
  rootDir: string,
  report: EvidenceReport,
  retentionLimit = 50,
  useUserDir = false,
): string {
  const reportsDir = getReportsDir(rootDir, useUserDir);
  mkdirSync(reportsDir, { recursive: true });
  const filePath = join(reportsDir, `${report.reportId}.json`);
  writeFileAtomic(filePath, JSON.stringify(report, null, 2) + '\n');
  pruneOldReports(rootDir, retentionLimit, useUserDir);
  return filePath;
}

export function pruneOldReports(
  rootDir: string,
  retentionLimit: number,
  useUserDir = false,
): number {
  if (retentionLimit <= 0) return 0;
  const { entries } = listHistory(rootDir, undefined, useUserDir);
  if (entries.length <= retentionLimit) {
    return 0;
  }

  const toDelete = entries.slice(retentionLimit);
  let deleted = 0;
  for (const item of toDelete) {
    try {
      unlinkSync(item.filePath);
      deleted++;
    } catch {
      // Ignore deletion errors
    }
  }
  return deleted;
}

export interface HistoryListResult {
  entries: StoredReportMeta[];
  corruptFiles: string[];
}

function collectFromDir(
  dir: string,
  currentFingerprint: string | undefined,
  seenIds: Set<string>,
  entries: StoredReportMeta[],
  corruptFiles: string[],
): void {
  if (!isDirectory(dir)) {
    return;
  }

  let files: string[];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  } catch {
    return;
  }

  for (const file of files) {
    const filePath = join(dir, file);
    const parsed = readJsonFileSafe<EvidenceReport>(filePath);
    if (
      !parsed ||
      typeof parsed.reportId !== 'string' ||
      typeof parsed.timestamp !== 'string' ||
      !parsed.summary ||
      !parsed.fingerprint
    ) {
      corruptFiles.push(file);
      continue;
    }

    if (seenIds.has(parsed.reportId)) {
      continue;
    }
    seenIds.add(parsed.reportId);

    entries.push({
      reportId: parsed.reportId,
      filePath,
      timestamp: parsed.timestamp,
      branch: parsed.repository?.branch ?? null,
      shortCommitHash: parsed.repository?.shortCommitHash ?? null,
      overallStatus: parsed.overallStatus,
      totalDurationMs: parsed.summary.totalDurationMs,
      failedCount: parsed.summary.failed + parsed.summary.timedOut,
      passedCount: parsed.summary.passed,
      fingerprint: parsed.fingerprint.value,
      stale: currentFingerprint ? parsed.fingerprint.value !== currentFingerprint : undefined,
    });
  }
}

export function listHistory(
  rootDir: string,
  currentFingerprint?: string,
  useUserDir = false,
): HistoryListResult {
  const entries: StoredReportMeta[] = [];
  const corruptFiles: string[] = [];
  const seenIds = new Set<string>();

  const dirsToCheck = useUserDir
    ? [
        getReportsDir(rootDir, true),
        join(rootDir, '.proofvow', 'reports'),
        join(rootDir, '.proofrail', 'reports'),
      ]
    : [
        join(rootDir, '.proofvow', 'reports'),
        join(rootDir, '.proofrail', 'reports'),
        getReportsDir(rootDir, true),
      ];

  for (const dir of dirsToCheck) {
    collectFromDir(dir, currentFingerprint, seenIds, entries, corruptFiles);
  }

  entries.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return { entries, corruptFiles };
}

export function loadReportById(
  rootDir: string,
  idOrLatest = 'latest',
  useUserDir = false,
): EvidenceReport | null {
  const { entries } = listHistory(rootDir, undefined, useUserDir);
  if (entries.length === 0) {
    return null;
  }

  if (idOrLatest === 'latest') {
    const latest = entries[0];
    return latest ? readJsonFileSafe<EvidenceReport>(latest.filePath) : null;
  }

  const match = entries.find(
    (e) => e.reportId === idOrLatest || e.reportId.startsWith(idOrLatest),
  );
  if (!match) {
    return null;
  }

  return readJsonFileSafe<EvidenceReport>(match.filePath);
}

export interface ReportComparison {
  olderReportId: string;
  newerReportId: string;
  statusChanged: string;
  durationDeltaMs: number;
  newlyFailedChecks: string[];
  newlyPassedChecks: string[];
  riskCountDelta: number;
  securityCountDelta: number;
}

export function compareReports(older: EvidenceReport, newer: EvidenceReport): ReportComparison {
  const olderStatusById = new Map(older.checks.map((c) => [c.id, c.status]));
  const newlyFailedChecks: string[] = [];
  const newlyPassedChecks: string[] = [];

  for (const check of newer.checks) {
    const prev = olderStatusById.get(check.id);
    if ((check.status === 'failed' || check.status === 'timed_out') && prev === 'passed') {
      newlyFailedChecks.push(check.name);
    }
    if (check.status === 'passed' && (prev === 'failed' || prev === 'timed_out')) {
      newlyPassedChecks.push(check.name);
    }
  }

  return {
    olderReportId: older.reportId,
    newerReportId: newer.reportId,
    statusChanged: `${older.overallStatus} -> ${newer.overallStatus}`,
    durationDeltaMs: newer.summary.totalDurationMs - older.summary.totalDurationMs,
    newlyFailedChecks,
    newlyPassedChecks,
    riskCountDelta: newer.riskFindings.length - older.riskFindings.length,
    securityCountDelta: newer.securityFindings.length - older.securityFindings.length,
  };
}

export interface RecurringFailure {
  checkId: string;
  checkName: string;
  failureCount: number;
  lastFailedAt: string;
}

export function findRecurringFailures(
  rootDir: string,
  maxReports = 20,
  useUserDir = false,
): RecurringFailure[] {
  const { entries } = listHistory(rootDir, undefined, useUserDir);
  const counts = new Map<string, RecurringFailure>();

  for (const meta of entries.slice(0, maxReports)) {
    const report = readJsonFileSafe<EvidenceReport>(meta.filePath);
    if (!report) continue;
    for (const check of report.checks) {
      if (check.status === 'failed' || check.status === 'timed_out') {
        const existing = counts.get(check.id);
        if (existing) {
          existing.failureCount += 1;
        } else {
          counts.set(check.id, {
            checkId: check.id,
            checkName: check.name,
            failureCount: 1,
            lastFailedAt: report.timestamp,
          });
        }
      }
    }
  }

  return Array.from(counts.values())
    .filter((f) => f.failureCount >= 2)
    .sort((a, b) => b.failureCount - a.failureCount);
}
