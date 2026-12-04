#!/usr/bin/env node
/**
 * Emit one edit-design JSON payload per line for sequential MCP application.
 * Usage: node scripts/apply-canva-chunk-requests.mjs <jobDir/chunks>
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('Usage: node scripts/apply-canva-chunk-requests.mjs <chunksDir>');
  process.exit(2);
}
const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'));
const files = readdirSync(dir)
  .filter((f) => f.startsWith('chunk-') && f.endsWith('.json'))
  .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
for (const f of files) {
  const ops = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  console.log(
    JSON.stringify({
      transaction_id: meta.transaction_id,
      page_index: 2,
      operations: ops,
      finalize: 'keep_open',
      user_intent: `chip ${f}`,
    }),
  );
}
console.log(JSON.stringify({ transaction_id: meta.transaction_id, finalize: 'commit', user_intent: 'commit' }));