#!/usr/bin/env node
/**
 * Prepare per-job tailor artifacts from manifest (copy/read/apply via Canva MCP manually).
 * Usage: node scripts/canva-tailor-runner.mjs --manifest /tmp/canva-tailor-manifest.json
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename } from 'node:path';

const args = process.argv.slice(2);
const manifestPath = args[args.indexOf('--manifest') + 1] || '/tmp/canva-tailor-manifest.json';
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
mkdirSync('/tmp/canva-tailor-jobs', { recursive: true });

function sanitizeId(jobId) {
  return jobId.replace(/[^a-zA-Z0-9]/g, '_');
}

const pending = manifest.filter((e) => !e.done);
const index = {
  master: 'DAHcT4n9dGU',
  pending: pending.map((e) => {
    const sid = sanitizeId(e.job.id);
    const packPath = `/tmp/pack-${sid}.json`;
    const designPath = `/tmp/design-${sid}.json`;
    const pack = {
      job: e.job,
      headline: e.headline,
      summary: e.summary,
      skills: e.skills,
    };
    writeFileSync(packPath, JSON.stringify(pack, null, 2));
    return {
      jobId: e.job.id,
      sid,
      packPath,
      designPath,
      planPath: `/tmp/canva-tailor-jobs/plan-${sid}.json`,
      company: e.job.company,
      title: e.job.title,
    };
  }),
};
writeFileSync('/tmp/canva-tailor-jobs/index.json', JSON.stringify(index, null, 2));
console.log(JSON.stringify({ pending: index.pending.length, index: '/tmp/canva-tailor-jobs/index.json' }));