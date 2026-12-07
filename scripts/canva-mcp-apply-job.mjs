#!/usr/bin/env node
/**
 * Apply prepared Canva tailor batches via dynamic MCP (stdin JSON lines from coordinator).
 * Each line: { "namespace":"Canva", "toolName":"edit-design", "arguments":{...} }
 * Build lines: node scripts/canva-mcp-apply-job.mjs <jobDir>
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const jobDir = process.argv[2];
if (!jobDir) {
  console.error('Usage: node scripts/canva-mcp-apply-job.mjs <jobDir>');
  process.exit(2);
}
const meta = JSON.parse(readFileSync(join(jobDir, 'meta.json'), 'utf8'));
const page1 = JSON.parse(readFileSync(join(jobDir, 'page1.json'), 'utf8'));
const tx = meta.transaction_id;
const emit = (args) => console.log(JSON.stringify({ namespace: 'Canva', toolName: 'edit-design', arguments: args }));

emit({
  transaction_id: tx,
  page_index: 1,
  operations: page1,
  finalize: 'keep_open',
  user_intent: `${meta.job_id} page1`,
});

const chunkDir = join(jobDir, 'chunks');
const chunks = readdirSync(chunkDir)
  .filter((f) => /^chunk-\d+\.json$/.test(f))
  .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
for (const f of chunks) {
  const ops = JSON.parse(readFileSync(join(chunkDir, f), 'utf8'));
  emit({
    transaction_id: tx,
    page_index: 2,
    operations: ops,
    finalize: 'keep_open',
    user_intent: `${meta.job_id} ${f}`,
  });
}
emit({ transaction_id: tx, finalize: 'commit', user_intent: `${meta.job_id} commit` });