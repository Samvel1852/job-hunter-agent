#!/usr/bin/env node
/**
 * Build edit-design operations for one tailored CV copy.
 * Usage: node scripts/build-canva-tailor-ops.mjs <read-design.json> <pack-json-or-jobId>
 */
import { readFile, writeFile } from 'node:fs/promises';
import { buildChipPackOperations, extractChipPairs } from './lib/canvaSkillPack.js';
import { skillsForJob } from './lib/skillOrders.js';

const designPath = process.argv[2];
const packArg = process.argv[3];
if (!designPath || !packArg) {
  console.error('Usage: node scripts/build-canva-tailor-ops.mjs <read-design.json> <pack.json|jobId>');
  process.exit(2);
}

const design = JSON.parse(await readFile(designPath, 'utf8'));
const pack = packArg.endsWith('.json')
  ? JSON.parse(await readFile(packArg, 'utf8'))
  : JSON.parse(await readFile(`state/packs/${packArg.replace(':', '__')}.json`, 'utf8'));

const page1 = design.design_content.pages[0];
const page2 = design.design_content.pages[1];
function chars(el) {
  return (el.textRegions ?? []).map((r) => r.characters ?? '').join('').trim();
}
let headlineId;
let summaryId;
for (const el of page1.elements) {
  if (el.type !== 'text') continue;
  const c = chars(el);
  if (
    c === 'Technical Product Manager' ||
    c === 'Product Manager' ||
    c === 'Technical Product Owner' ||
    c === 'Product Owner'
  ) {
    headlineId = el.locator_id;
  }
  if (c.includes('engineering background') || c.includes('software engineering')) {
    if (el.top > 200 && el.top < 400) summaryId = el.locator_id;
  }
}

const skills = pack.skills ?? skillsForJob(pack.job.id);

const { pairs, startTop } = extractChipPairs(page2);
const { operations: chipOps } = buildChipPackOperations(pairs, skills, startTop);

const title = `CV - ${pack.job.company} - ${pack.job.title}`;
const ops = [
  { type: 'update_title', title },
  ...(headlineId ? [{ type: 'replace_text', locator_id: headlineId, text: pack.headline }] : []),
  ...(summaryId ? [{ type: 'replace_text', locator_id: summaryId, text: pack.summary }] : []),
  ...chipOps,
];

const out = {
  transaction_id: design.transaction.transaction_id,
  design_id: design.design_metadata?.id,
  job_id: pack.job.id,
  page1_ops: ops.filter((o) => o.type === 'update_title' || o.locator_id?.includes(page1.locator_id?.split('-')[0])),
  chip_ops: chipOps,
  all_ops: ops,
};
const planPath = process.env.PLAN_OUT || '/tmp/canva-tailor-plan.json';
await writeFile(planPath, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ transaction_id: out.transaction_id, ops: ops.length, skills: skills.length }));