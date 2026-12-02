#!/usr/bin/env node
/**
 * Rebuild review/YYYY-MM-DD.html from state/packs for that date.
 * Usage: node --import tsx scripts/republish-review-date.mjs 2026-12-02
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { renderDigest } from '../bot/lib/digest.js';
import { writeReviewPage } from '../bot/lib/store.js';

const date = process.argv[2];
if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error('Usage: node --import tsx scripts/republish-review-date.mjs YYYY-MM-DD');
  process.exit(2);
}

const packsDir = join(process.cwd(), 'state', 'packs');
const files = await readdir(packsDir);
const packs = [];
for (const file of files) {
  if (!file.endsWith('.json')) continue;
  const pack = JSON.parse(await readFile(join(packsDir, file), 'utf8'));
  if (pack.date === date) packs.push(pack);
}
if (packs.length === 0) {
  console.error(`No packs in state/packs with date ${date}`);
  process.exit(1);
}
const sorted = [...packs].sort((a, b) => b.fitScore - a.fitScore);
const html = renderDigest(date, sorted);
await writeReviewPage(date, html);
console.log(JSON.stringify({ date, count: sorted.length, path: `review/${date}.html` }, null, 2));