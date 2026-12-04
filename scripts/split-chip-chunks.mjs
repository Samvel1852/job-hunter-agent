#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const planPath = process.argv[2];
const outDir = process.argv[3] || '/tmp/chip-chunks';
if (!planPath) {
  console.error('Usage: node scripts/split-chip-chunks.mjs <plan.json> [outDir]');
  process.exit(2);
}
const plan = JSON.parse(readFileSync(planPath, 'utf8'));
mkdirSync(outDir, { recursive: true });
const chunk = 20;
const chunks = [];
for (let i = 0; i < plan.chip_ops.length; i += chunk) {
  chunks.push(plan.chip_ops.slice(i, i + chunk));
}
chunks.forEach((c, i) => writeFileSync(`${outDir}/chunk-${i}.json`, JSON.stringify(c)));
writeFileSync(
  `${outDir}/meta.json`,
  JSON.stringify({
    transaction_id: plan.transaction_id,
    page1_ops: plan.page1_ops,
    chunkCount: chunks.length,
  }),
);
console.log(JSON.stringify({ chunks: chunks.length, outDir }));