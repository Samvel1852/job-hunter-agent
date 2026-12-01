import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ApplicationPack } from './store.js';

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function listItems(block: string, heading: string): string[] {
  const section = new RegExp(`<h3>${heading}</h3>\\s*<ul>(.*?)</ul>`, 's').exec(block)?.[1] ?? '';
  const items: string[] = [];
  for (const match of section.matchAll(/<li>(.*?)<\/li>/gs)) {
    items.push(decodeHtml(match[1].replace(/<[^>]+>/g, '').trim()));
  }
  return items.filter((item) => item !== '');
}

type PagePack = {
  canvaUrl?: string;
  applyUrl?: string;
  listingUrl?: string;
  coverLetter?: string;
};

function pagePacks(html: string): Map<string, PagePack> {
  const raw = /<script type="application\/json" id="packs">(\[.*?\])<\/script>/s.exec(html)?.[1];
  const out = new Map<string, PagePack>();
  if (!raw) return out;
  try {
    const rows = JSON.parse(raw) as Array<PagePack & { id?: string }>;
    for (const row of rows) {
      if (row.id) out.set(row.id, row);
    }
  } catch {
    return out;
  }
  return out;
}

function postingUrl(block: string): string | undefined {
  const viewPosting = /View posting<\/a>/.test(block)
    ? /href="(https:\/\/[^"]+)"/.exec(block.split('View posting')[0] ?? '')?.[1]
    : undefined;
  return viewPosting ? decodeHtml(viewPosting) : undefined;
}

function canvaUrl(block: string, embedded?: PagePack): string | undefined {
  const fromLink =
    /href="(https:\/\/www\.canva\.com\/design\/[^"]+\/edit)"/.exec(block)?.[1] ??
    /data-canva href="([^"]+)"/.exec(block)?.[1];
  if (fromLink) return decodeHtml(fromLink);
  return embedded?.canvaUrl;
}

/** Rebuild application packs from a published review page (for same-day merge backfills). */
export function parseReviewPageToApplicationPacks(html: string, date: string, cvMarkdown: string): ApplicationPack[] {
  const embedded = pagePacks(html);
  const packs: ApplicationPack[] = [];
  for (const block of html.split('<article').slice(1)) {
    const id = decodeHtml(/data-job="([^"]+)"/.exec(block)?.[1] ?? '');
    if (!id) continue;
    const title = decodeHtml(/<h2>(.*?)<\/h2>/.exec(block)?.[1] ?? '');
    const meta = decodeHtml(/<div class="meta">(.*?)<\/div>/.exec(block)?.[1] ?? '');
    const [company = '', location = ''] = meta.split(' · ').map((part) => part.trim());
    const badges = [...block.matchAll(/<span class="badge">(.*?)<\/span>/gs)].map((m) => decodeHtml(m[1]));
    const source = badges[0] ?? 'linkedin';
    const region = badges[1] ?? '';
    const fitScore = Number(/<div class="score">(\d+)%/.exec(block)?.[1] ?? '0');
    const headline = decodeHtml(/<h3>Tailored headline<\/h3><p>(.*?)<\/p>/s.exec(block)?.[1] ?? 'Product Manager');
    const summary = decodeHtml(/<h3>Tailored professional summary<\/h3><p>(.*?)<\/p>/s.exec(block)?.[1] ?? '');
    const coverMatch = /<div class="doc letter">([\s\S]*?)<\/div>/.exec(block);
    const pagePack = embedded.get(id);
    const coverLetter = decodeHtml((pagePack?.coverLetter ?? coverMatch?.[1] ?? '').trim());
    const url = postingUrl(block) ?? pagePack?.listingUrl ?? pagePack?.applyUrl ?? '';
    if (!title || !company || !url) continue;
    packs.push({
      date,
      savedAt: '1970-01-01T00:00:00.000Z',
      job: {
        id,
        source,
        title,
        company,
        location,
        region,
        url,
        ...(pagePack?.applyUrl || url ? { applyUrl: pagePack?.applyUrl ?? url } : {}),
      },
      fitScore,
      fitReasons: listItems(block, 'Why it fits'),
      gaps: listItems(block, 'Gaps to address'),
      headline,
      summary: summary || headline,
      cvMarkdown,
      coverLetter,
      ...(canvaUrl(block, pagePack) ? { canvaUrl: canvaUrl(block, pagePack) } : {}),
    });
  }
  return packs;
}

export async function defaultCvMarkdown(): Promise<string> {
  return readFile(join(projectRoot, 'cv/base-cv.md'), 'utf8');
}