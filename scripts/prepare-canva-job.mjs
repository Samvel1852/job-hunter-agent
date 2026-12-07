#!/usr/bin/env node
/** After read-design JSON saved: build plan and split chip batches (100 + rest). */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const designPath = process.argv[2];
const packPath = process.argv[3];
const outDir = process.argv[4];
if (!designPath || !packPath || !outDir) {
  console.error('Usage: node scripts/prepare-canva-job.mjs <design.json> <pack.json> <outDir>');
  process.exit(2);
}
mkdirSync(outDir, { recursive: true });
mkdirSync(join(outDir, 'chunks'), { recursive: true });

const { execSync } = await import('node:child_process');
const env = { ...process.env, PLAN_OUT: join(outDir, 'plan.json') };
execSync(
  `node scripts/build-canva-tailor-ops.mjs "${designPath}" "${packPath}"`,
  { cwd: new URL('..', import.meta.url).pathname.replace(/\/$/, '') || '.', env, stdio: 'inherit' },
);

const plan = JSON.parse(readFileSync(join(outDir, 'plan.json'), 'utf8'));
const chips = plan.chip_ops;
const batch1 = chips.slice(0, 100);
const batch2 = chips.slice(100);
writeFileSync(join(outDir, 'page1.json'), JSON.stringify(plan.page1_ops));
writeFileSync(join(outDir, 'chips-1.json'), JSON.stringify(batch1));
writeFileSync(join(outDir, 'chips-2.json'), JSON.stringify(batch2));
writeFileSync(
  join(outDir, 'meta.json'),
  JSON.stringify({
    transaction_id: plan.transaction_id,
    design_id: plan.design_id,
    job_id: plan.job_id,
    batch1: batch1.length,
    batch2: batch2.length,
  }),
);
console.log(JSON.stringify({ outDir, batch1: batch1.length, batch2: batch2.length }));