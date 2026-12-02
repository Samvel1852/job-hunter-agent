#!/usr/bin/env node
/**
 * Rebuild review/YYYY-MM-DD.html by merging packs from prior review pages and state/packs.
 * Usage: node --import tsx scripts/rebuild-merged-digest.mjs 2026-12-01
 */
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { renderDigest } from '../bot/lib/digest.js';
import { defaultCvMarkdown, parseReviewPageToApplicationPacks } from '../bot/lib/packImport.js';
import { deliveredFile, mergeApplicationPacks, writePersistedPack, writeReviewPage } from '../bot/lib/store.js';

const date = process.argv[2];
if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error('Usage: node --import tsx scripts/rebuild-merged-digest.mjs YYYY-MM-DD');
  process.exit(2);
}

const gitShow = (ref, path) => execFileSync('git', ['show', `${ref}:${path}`], { encoding: 'utf8' });

const cvMarkdown = await defaultCvMarkdown();
const manualHtml = gitShow('6b0211c', `review/${date}.html`);
const automationHtml = gitShow('4c5eada', `review/${date}.html`);
const manualPacks = parseReviewPageToApplicationPacks(manualHtml, date, cvMarkdown).map((pack) => ({
  ...pack,
  savedAt: '2026-12-01T00:31:06.000Z',
}));
const automationPacks = parseReviewPageToApplicationPacks(automationHtml, date, cvMarkdown).map((pack) => ({
  ...pack,
  savedAt: '2026-12-01T19:09:10.000Z',
}));
const packs = mergeApplicationPacks(manualPacks, automationPacks);

for (const pack of packs) {
  await writePersistedPack(pack);
}

const delivered = JSON.parse(gitShow('4c5eada', 'state/delivered.json'));
for (const job of delivered.jobs ?? []) {
  if (job.jobId === 'linkedin:4496392538' || job.jobId === 'linkedin:4463378788') {
    job.skipEmail = true;
  }
}
await writeFile(deliveredFile, `${JSON.stringify(delivered, null, 2)}\n`);

const sorted = [...packs].sort((a, b) => b.fitScore - a.fitScore);
const html = renderDigest(date, sorted);
await writeReviewPage(date, html);
console.log(JSON.stringify({ date, count: sorted.length, path: `review/${date}.html` }, null, 2));