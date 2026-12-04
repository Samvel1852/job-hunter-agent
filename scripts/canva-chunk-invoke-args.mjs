#!/usr/bin/env node
/** Print one edit-design arguments object per line for chunks + commit. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const jobDir = process.argv[2];
const fromChunk = Number(process.argv[3] ?? 0);
if (!jobDir) {
  console.error('Usage: node canva-chunk-invoke-args.mjs <jobDir> [fromChunk]');
  process.exit(2);
}
const meta = JSON.parse(readFileSync(join(jobDir, 'meta.json'), 'utf8'));
const tx = meta.transaction_id;
const chunks = readdirSync(join(jobDir, 'chunks'))
  .filter((f) => /^chunk-\d+\.json$/.test(f))
  .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
for (const f of chunks) {
  const n = Number(f.match(/\d+/)[0]);
  if (n < fromChunk) continue;
  const ops = JSON.parse(readFileSync(join(jobDir, 'chunks', f), 'utf8'));
  console.log(
    JSON.stringify({
      transaction_id: tx,
      page_index: 2,
      operations: ops,
      finalize: 'keep_open',
      user_intent: `${meta.job_id} ${f}`,
    }),
  );
}
console.log(
  JSON.stringify({
    transaction_id: tx,
    finalize: 'commit',
    user_intent: `${meta.job_id} commit`,
  }),
);