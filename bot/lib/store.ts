import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { HostKvApi } from '@cursor/bdk';
import { parseReviewPage } from './emailDigest.js';
import { defaultCvMarkdown, parseReviewPageToApplicationPacks } from './packImport.js';
import { CANDIDATE } from './config.js';
import { sameOpening } from './sources/index.js';

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');

export type ApplicationPack = {
  date: string;
  savedAt: string;
  job: {
    id: string;
    source: string;
    title: string;
    company: string;
    location: string;
    region: string;
    url: string;
    applyUrl?: string;
    employerEmail?: string;
  };
  fitScore: number;
  fitReasons: string[];
  gaps: string[];
  headline: string;
  summary: string;
  cvMarkdown: string;
  coverLetter: string;
  canvaUrl?: string;
};

export type SeenRecord = { date: string; jobId: string; fingerprint?: string; skipEmail?: boolean };

export const deliveredFile = join(projectRoot, 'state/delivered.json');
export const reviewDir = join(projectRoot, 'review');
export const packsDir = join(projectRoot, 'state/packs');

export function packFileName(jobId: string): string {
  return `${jobId.replace(/:/g, '__')}.json`;
}

export type BaseCv = {
  markdown: string;
  source: string;
  updatedAt: string;
  canvaDesignId?: string;
  /** SHA-256 of the imported markdown. Absent on caches written before this field existed. */
  contentRevision?: string;
};

export const keys = {
  baseCv: 'cv:base',
  seenJob: (jobId: string) => `seen:job:${jobId}`,
  seenFingerprint: (fp: string) => `seen:fp:${fp}`,
  day: (date: string) => `day:${date}`,
  pack: (jobId: string) => `pack:${jobId}`,
};

export function today(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CANDIDATE.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

type DeliveredFile = { jobs?: SeenRecord[] };

export async function readDelivered(file = deliveredFile): Promise<SeenRecord[]> {
  try {
    const parsed = JSON.parse(await readFile(file, 'utf8')) as DeliveredFile;
    return Array.isArray(parsed.jobs) ? parsed.jobs : [];
  } catch {
    return [];
  }
}

export async function rememberDelivered(record: SeenRecord, file = deliveredFile): Promise<void> {
  const jobs = await readDelivered(file);
  const index = jobs.findIndex((job) => job.jobId === record.jobId);
  if (index === -1) {
    jobs.push(record);
  } else {
    jobs[index] = { ...jobs[index], ...record };
  }
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify({ jobs }, null, 2)}\n`);
}

export async function writePersistedPack(pack: ApplicationPack): Promise<void> {
  await mkdir(packsDir, { recursive: true });
  await writeFile(join(packsDir, packFileName(pack.job.id)), `${JSON.stringify(pack, null, 2)}\n`);
}

export async function readPersistedPack(jobId: string): Promise<ApplicationPack | undefined> {
  try {
    return JSON.parse(await readFile(join(packsDir, packFileName(jobId)), 'utf8')) as ApplicationPack;
  } catch {
    return undefined;
  }
}

export async function listPersistedPackFiles(): Promise<string[]> {
  try {
    const names = await readdir(packsDir);
    return names.filter((name) => name.endsWith('.json'));
  } catch {
    return [];
  }
}

export async function loadPersistedPacksForDate(date: string): Promise<ApplicationPack[]> {
  const files = await listPersistedPackFiles();
  const packs: ApplicationPack[] = [];
  for (const file of files) {
    try {
      const pack = JSON.parse(await readFile(join(packsDir, file), 'utf8')) as ApplicationPack;
      if (pack.date === date) packs.push(pack);
    } catch {
      continue;
    }
  }
  return packs;
}

/** Combine packs for one calendar day; newer savedAt wins per job id. */
export function mergeApplicationPacks(...groups: ApplicationPack[][]): ApplicationPack[] {
  const byId = new Map<string, ApplicationPack>();
  for (const pack of groups.flat()) {
    const existing = byId.get(pack.job.id);
    if (!existing || pack.savedAt > existing.savedAt) byId.set(pack.job.id, pack);
  }
  return [...byId.values()];
}

async function packsFromExistingReviewPage(date: string, wantIds: string[]): Promise<ApplicationPack[]> {
  if (wantIds.length === 0) return [];
  try {
    const html = await readFile(join(reviewDir, `${date}.html`), 'utf8');
    const cvMarkdown = await defaultCvMarkdown();
    const imported = parseReviewPageToApplicationPacks(html, date, cvMarkdown);
    const want = new Set(wantIds);
    return imported.filter((pack) => want.has(pack.job.id));
  } catch {
    return [];
  }
}

export async function wasDelivered(
  kv: HostKvApi,
  jobId: string,
  fp: string,
  file = deliveredFile,
): Promise<SeenRecord | undefined> {
  const byId = (await kv.get(keys.seenJob(jobId))) as SeenRecord | undefined;
  if (byId) return byId;
  const byFp = (await kv.get(keys.seenFingerprint(fp))) as SeenRecord | undefined;
  if (byFp) return byFp;
  const jobs = await readDelivered(file);
  return jobs.find(
    (job) =>
      job.jobId === jobId ||
      (job.fingerprint !== undefined && (job.fingerprint === fp || sameOpening(job.fingerprint, fp))),
  );
}

export async function dayJobIds(kv: HostKvApi, date: string, file = deliveredFile): Promise<string[]> {
  const fromKv = ((await kv.get(keys.day(date))) as string[] | undefined) ?? [];
  const fromFile = (await readDelivered(file)).filter((job) => job.date === date).map((job) => job.jobId);
  return [...new Set([...fromKv, ...fromFile])];
}

export async function readReviewPage(date: string, dir = reviewDir): Promise<string> {
  try {
    return await readFile(join(dir, `${date}.html`), 'utf8');
  } catch {
    return '';
  }
}

function reviewJobKeys(html: string): string[] {
  return parseReviewPage(html)
    .jobs.map((job) => job.id || `${job.company}|${job.title}`)
    .filter((key) => key !== '|');
}

/** True when `nextHtml` would remove roles already published on this date. */
export function wouldDropPublishedJobs(existingHtml: string, nextHtml: string): boolean {
  const existing = reviewJobKeys(existingHtml);
  if (existing.length === 0) return false;
  const next = new Set(reviewJobKeys(nextHtml));
  if (next.size === 0) return true;
  return existing.some((key) => !next.has(key));
}

export async function writeReviewPage(date: string, html: string, dir = reviewDir): Promise<string> {
  const path = join(dir, `${date}.html`);
  await mkdir(dir, { recursive: true });
  const existing = await readReviewPage(date, dir);
  if (wouldDropPublishedJobs(existing, html)) {
    return path;
  }
  await writeFile(path, html);
  return path;
}

export async function loadPacks(
  kv: HostKvApi,
  date: string,
  options: { reviewPage?: boolean } = {},
): Promise<ApplicationPack[]> {
  const ids = await dayJobIds(kv, date);
  const fromKv = (await Promise.all(ids.map((id) => kv.get(keys.pack(id))))).filter(Boolean) as ApplicationPack[];
  const fromDiskById = (await Promise.all(ids.map((id) => readPersistedPack(id)))).filter(Boolean) as ApplicationPack[];
  const fromDiskForDate = await loadPersistedPacksForDate(date);
  let merged = mergeApplicationPacks(fromDiskForDate, fromDiskById, fromKv).filter((pack) => pack.date === date);
  if (options.reviewPage !== false) {
    const have = new Set(merged.map((pack) => pack.job.id));
    const missingIds = ids.filter((id) => !have.has(id));
    if (missingIds.length > 0) {
      const fromReview = await packsFromExistingReviewPage(date, missingIds);
      merged = mergeApplicationPacks(merged, fromReview);
    }
  }
  return merged.sort((a, b) => b.fitScore - a.fitScore);
}
