#!/usr/bin/env node
/**
 * Build page1 + chip batch files from design JSON + pack.
 * Usage: node scripts/prepare-canva-job-batches.mjs <design.json> <pack.json> <outDir>
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const designPath = process.argv[2];
const packPath = process.argv[3];
const outDir = process.argv[4];
if (!designPath || !packPath || !outDir) {
  console.error('Usage: node scripts/prepare-canva-job-batches.mjs <design.json> <pack.json> <outDir>');
  process.exit(2);
}
const root = fileURLToPath(new URL('..', import.meta.url));
mkdirSync(outDir, { recursive: true });
const planPath = join(outDir, 'plan.json');
execFileSync(
  process.execPath,
  [join(root, 'scripts/build-canva-tailor-ops.mjs'), designPath, packPath],
  { env: { ...process.env, PLAN_OUT: planPath }, stdio: 'inherit' },
);
const plan = JSON.parse(readFileSync(planPath, 'utf8'));
writeFileSync(join(outDir, 'page1.json'), JSON.stringify(plan.page1_ops));
const b1 = plan.chip_ops.slice(0, 100);
const b2 = plan.chip_ops.slice(100);
writeFileSync(join(outDir, 'chips-batch-1.json'), JSON.stringify(b1));
writeFileSync(join(outDir, 'chips-batch-2.json'), JSON.stringify(b2));
writeFileSync(
  join(outDir, 'meta.json'),
  JSON.stringify({
    transaction_id: plan.transaction_id,
    design_id: plan.design_id,
    job_id: plan.job_id,
    batch1: b1.length,
    batch2: b2.length,
  }),
);
console.log(JSON.stringify({ job_id: plan.job_id, batch1: b1.length, batch2: b2.length }));