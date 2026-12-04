#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { renderDigest } from '../bot/lib/digest.js';
import { defaultCvMarkdown, parseReviewPageToApplicationPacks } from '../bot/lib/packImport.js';
import { skillsForJob } from './lib/skillOrders.js';
import { mergeApplicationPacks, readPersistedPack, writePersistedPack, writeReviewPage } from '../bot/lib/store.js';

import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const resultsPath = join(here, 'fixtures/canva-tailor-results-2026-12-03-04.json');
const results = JSON.parse(await readFile(resultsPath, 'utf8'));
const byId = new Map(results.map((r) => [r.jobId, r.canvaUrl]));

const cv = await defaultCvMarkdown();

function skillsMarkdown(jobId) {
  const skills = skillsForJob(jobId);
  return `## Product & Technical Skills\n\n${skills.map((s) => `- ${s}`).join('\n')}\n\n## Languages`;
}

for (const date of ['2026-12-03', '2026-12-04']) {
  const html = await readFile(`review/${date}.html`, 'utf8');
  const fromPage = parseReviewPageToApplicationPacks(html, date, cv);
  const enriched = [];
  for (const pack of fromPage) {
    const persisted = await readPersistedPack(pack.job.id);
    const base = persisted ?? pack;
    const canvaUrl = byId.get(pack.job.id);
    if (!canvaUrl) throw new Error(`Missing Canva URL for ${pack.job.id}`);
    let cvMarkdown = base.cvMarkdown;
    if (cvMarkdown.includes('## Product & Technical Skills')) {
      cvMarkdown = cvMarkdown.replace(
        /## Product & Technical Skills\n\n[\s\S]*?\n\n## Languages/,
        skillsMarkdown(pack.job.id),
      );
    }
    cvMarkdown = cvMarkdown.replace(/^Technical Product Manager$/m, base.headline).replace(/^Product Manager$/m, base.headline);
    const next = {
      ...base,
      ...pack,
      date,
      cvMarkdown,
      canvaUrl,
      savedAt: new Date().toISOString(),
    };
    await writePersistedPack(next);
    enriched.push(next);
  }
  const sorted = [...enriched].sort((a, b) => b.fitScore - a.fitScore);
  const out = renderDigest(date, sorted);
  await writeReviewPage(date, out);
  console.log(date, sorted.length, 'packs, review republished');
}