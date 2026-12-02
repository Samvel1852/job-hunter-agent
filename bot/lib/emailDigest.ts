export type DigestJob = {
  id?: string;
  title: string;
  company: string;
  location?: string;
  source?: string;
  score?: string;
  canvaUrl?: string;
  applyUrl?: string;
};

export type DeliveredJob = {
  date?: string;
  jobId?: string;
  fingerprint?: string;
  /** Delivered without a digest email, by choice. Never emailed later, on any date. */
  skipEmail?: boolean;
};

export type PriorDigest = {
  title?: string;
  body?: string;
};

const DIGEST_TITLE = /^(\d+) new matches for (\d{4}-\d{2}-\d{2})$/;

function clean(value: string): string {
  return value
    .toLowerCase()
    .replace(/\b(inc|incorporated|llc|ltd|limited|gmbh|group|holding|holdings|armenia|senior|sr|junior|jr|lead)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Same employer and role, ignoring seniority words and punctuation. */
export function roleKey(company: string, title: string): string {
  return `${clean(company)}|${clean(title)}`;
}

function cell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function link(label: string, url?: string): string {
  return url && /^https:\/\/[^\s()|]+$/.test(url) ? `[${label}](${url})` : 'missing';
}

const LINK = /^\[[^\]]*\]\((https:\/\/[^\s()]+)\)$/;

export function renderIssueTable(jobs: DigestJob[]): string {
  const lines = [
    '| # | Fit | Role | Company | Location | Source | CV | Apply |',
    '| - | --- | ---- | ------- | -------- | ------ | -- | ----- |',
  ];
  jobs.forEach((job, index) => {
    const score = String(job.score ?? '').replace(/%$/, '') || '0';
    lines.push(
      `| ${index + 1} | ${score}% | ${cell(job.title)} | ${cell(job.company)} | ${cell(job.location ?? '')} | ${cell(job.source ?? '')} | ${link('Canva CV', job.canvaUrl)} | ${link('Apply', job.applyUrl)} |`,
    );
  });
  return lines.join('\n');
}

function splitRow(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '\\' && line[index + 1] === '|') {
      current += '|';
      index += 1;
      continue;
    }
    if (char === '|') {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim() !== '') cells.push(current.trim());
  return cells;
}

/** Roles previously listed in a digest issue body. */
export function parseEmailedJobs(body: string): DigestJob[] {
  const jobs: DigestJob[] = [];
  for (const line of body.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|')) continue;
    const cells = splitRow(trimmed);
    const fields = cells.filter((value, index) => value !== '' || (index !== 0 && index !== cells.length - 1));
    if (!/^\d+$/.test(fields[0] ?? '')) continue;
    const title = fields[2] ?? '';
    const company = fields[3] ?? '';
    if (title === '' || company === '') continue;
    const canvaUrl = LINK.exec(fields[6] ?? '')?.[1];
    const applyUrl = LINK.exec(fields[7] ?? '')?.[1];
    jobs.push({
      title,
      company,
      score: (fields[1] ?? '').replace(/%$/, ''),
      location: fields[4] ?? '',
      source: fields[5] ?? '',
      ...(canvaUrl ? { canvaUrl } : {}),
      ...(applyUrl ? { applyUrl } : {}),
    });
  }
  return jobs;
}

function fingerprintRole(fingerprint: string): string {
  const pipe = fingerprint.indexOf('|');
  const company = pipe === -1 ? fingerprint : fingerprint.slice(0, pipe);
  const title = pipe === -1 ? '' : fingerprint.slice(pipe + 1);
  return roleKey(company, title);
}

function sameRecord(job: DigestJob, role: string, record: DeliveredJob): boolean {
  if (job.id !== undefined && job.id !== '' && record.jobId === job.id) return true;
  return record.fingerprint !== undefined && record.fingerprint !== '' && fingerprintRole(record.fingerprint) === role;
}

function blockedByEarlierDelivery(job: DigestJob, role: string, delivered: DeliveredJob[], date: string): boolean {
  return delivered.some((record) => {
    if (record.skipEmail === true) return sameRecord(job, role, record);
    if (record.date !== undefined && record.date >= date) return false;
    return sameRecord(job, role, record);
  });
}

/** Date from a digest issue title, such as "11 new matches for 2026-11-24". */
export function digestIssueDate(title: string): string | undefined {
  return DIGEST_TITLE.exec(title)?.[2];
}

/**
 * Roles on this page that are not already listed in a digest issue and were
 * not saved in the delivered ledger before this date. Today's ledger entries
 * stay eligible: those packs are saved before the first send. A ledger entry
 * marked skipEmail is never eligible.
 */
export function selectJobsToEmail(input: {
  jobs: DigestJob[];
  date: string;
  delivered?: DeliveredJob[];
  priorIssues?: PriorDigest[];
  /** When true, resend all roles on the page (still respects skipEmail). Ignores prior digest issues. */
  ignorePriorDigest?: boolean;
}): DigestJob[] {
  const delivered = input.delivered ?? [];
  const emailed = new Set<string>();
  let sameDateOpaque = false;
  if (!input.ignorePriorDigest) {
    for (const issue of input.priorIssues ?? []) {
      const when = DIGEST_TITLE.exec(issue.title ?? '')?.[2];
      if (when === undefined) continue;
      const parsed = parseEmailedJobs(issue.body ?? '');
      if (parsed.length === 0) {
        if (when === input.date) sameDateOpaque = true;
        continue;
      }
      for (const job of parsed) emailed.add(roleKey(job.company, job.title));
    }
  }

  const selected: DigestJob[] = [];
  const seenIds = new Set<string>();
  const seenRoles = new Set<string>();
  for (const job of input.jobs) {
    if (job.title.trim() === '') continue;
    const role = roleKey(job.company, job.title);
    if ((job.id !== undefined && job.id !== '' && seenIds.has(job.id)) || seenRoles.has(role)) continue;
    if (job.id !== undefined && job.id !== '') seenIds.add(job.id);
    seenRoles.add(role);
    if (emailed.has(role)) continue;
    if (blockedByEarlierDelivery(job, role, delivered, input.date)) continue;
    selected.push(job);
  }
  if (sameDateOpaque) return [];
  return selected;
}

export type DailyEmailPlan =
  | { action: 'send'; jobs: DigestJob[] }
  | { action: 'skip'; reason: 'already-sent'; additions: DigestJob[] };

/**
 * One digest email per calendar day. A digest issue for this date means the
 * email already went out, so this plan never sends again, even when the title,
 * the role count, or the job list differs. New roles are returned as additions
 * for a silent edit of that issue.
 */
export function planDailyEmail(input: {
  jobs: DigestJob[];
  date: string;
  delivered?: DeliveredJob[];
  priorIssues?: PriorDigest[];
  /** Explicit resend: deliver every eligible role on the page again (e.g. corrected Canva links). */
  resend?: boolean;
}): DailyEmailPlan {
  if (input.resend) {
    const jobs = selectJobsToEmail({ ...input, ignorePriorDigest: true });
    if (jobs.length === 0) {
      return { action: 'skip', reason: 'already-sent', additions: [] };
    }
    return { action: 'send', jobs };
  }
  const fresh = selectJobsToEmail(input);
  const alreadySent = (input.priorIssues ?? []).some((issue) => digestIssueDate(issue.title ?? '') === input.date);
  if (alreadySent || fresh.length === 0) {
    return { action: 'skip', reason: 'already-sent', additions: alreadySent ? fresh : [] };
  }
  return { action: 'send', jobs: fresh };
}

export function mergeDigestJobs(existing: DigestJob[], additions: DigestJob[]): DigestJob[] {
  const merged: DigestJob[] = [];
  const seen = new Set<string>();
  for (const job of [...existing, ...additions]) {
    if (job.title.trim() === '') continue;
    const role = roleKey(job.company, job.title);
    if (seen.has(role)) continue;
    seen.add(role);
    merged.push(job);
  }
  return merged;
}

export function renderDigestIssueBody(input: {
  date: string;
  reviewUrl: string;
  jobs: DigestJob[];
  errors?: string[];
  mention?: string;
}): string {
  const title = `${input.jobs.length} new matches for ${input.date}`;
  const lines = [
    `**${title}**`,
    '',
    `Review page: ${input.reviewUrl}`,
    '',
    renderIssueTable(input.jobs),
    '',
    input.errors && input.errors.length > 0 ? `Sources with errors: ${input.errors.join('; ')}` : '',
    '',
    input.mention ?? '',
  ];
  return lines.filter((line, index, all) => line !== '' || all[index - 1] !== '').join('\n');
}

function decodeHtml(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

type PagePack = { id?: unknown; applyUrl?: unknown; listingUrl?: unknown; canvaUrl?: unknown };

function pagePacks(html: string): Map<string, PagePack> {
  const raw = /<script type="application\/json" id="packs">([\s\S]*?)<\/script>/.exec(html)?.[1];
  const byId = new Map<string, PagePack>();
  if (!raw) return byId;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return byId;
    for (const item of parsed as PagePack[]) {
      if (typeof item?.id === 'string') byId.set(item.id, item);
    }
  } catch {
    return byId;
  }
  return byId;
}

const text = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined);

/** Date and roles on a review page, with each role's Canva CV and the job's own apply URL. */
export function parseReviewPage(html: string): { date?: string; jobs: DigestJob[] } {
  const date = /<h1>.*?·\s*(\d{4}-\d{2}-\d{2})<\/h1>/.exec(html)?.[1];
  const packs = pagePacks(html);
  const seenIds = new Set<string>();
  const seenRoles = new Set<string>();
  const jobs: DigestJob[] = [];
  for (const block of html.split('<article').slice(1)) {
    const id = decodeHtml(/data-job="([^"]+)"/.exec(block)?.[1] ?? '');
    const title = decodeHtml(/<h2>(.*?)<\/h2>/.exec(block)?.[1] ?? '');
    const meta = decodeHtml(/<div class="meta">(.*?)<\/div>/.exec(block)?.[1] ?? '');
    const [company = '', location = ''] = meta.split(' · ').map((part) => part.trim());
    const source = decodeHtml(/<span class="badge">(.*?)<\/span>/.exec(block)?.[1] ?? '');
    const score = /<div class="score">(\d+)%/.exec(block)?.[1] ?? '';
    if (!title) continue;
    const role = roleKey(company, title);
    if ((id && seenIds.has(id)) || seenRoles.has(role)) continue;
    if (id) seenIds.add(id);
    seenRoles.add(role);
    const pack = packs.get(id);
    const canvaUrl = text(pack?.canvaUrl);
    const applyUrl = text(pack?.applyUrl) ?? text(pack?.listingUrl);
    jobs.push({
      id,
      title,
      company,
      location,
      source,
      score,
      ...(canvaUrl ? { canvaUrl } : {}),
      ...(applyUrl ? { applyUrl } : {}),
    });
  }
  return { date, jobs };
}
