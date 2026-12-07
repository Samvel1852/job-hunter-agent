#!/usr/bin/env node
/**
 * Emit edit-design payloads from /opt/cursor/artifacts/*-half*.json for manual MCP apply.
 * Usage: node scripts/apply-canva-artifact-payloads.mjs [sid ...]
 */
import { readdirSync, readFileSync } from 'node:fs';

const sids =
  process.argv.length > 2
    ? process.argv.slice(2)
    : [
        'linkedin_4498518556',
        'linkedin_4497199935',
        'google_careers_124525448498422470',
        'linkedin_4497512733',
      ];
const base = '/opt/cursor/artifacts';
for (const sid of sids) {
  const page1 = JSON.parse(readFileSync(`${base}/${sid}-p1.json`, 'utf8'));
  console.log(JSON.stringify({ sid, step: 'page1', file: `${base}/${sid}-p1.json`, ops: page1.length }));
  for (const n of [1, 2, 3]) {
  const path = `${base}/${sid}-half${n}.json`;
  const body = JSON.parse(readFileSync(path, 'utf8'));
  console.log(JSON.stringify({ sid, step: `half${n}`, file: path, ops: body.operations.length, tx: body.transaction_id }));
  }
  const commit = JSON.parse(readFileSync(`${base}/${sid}-commit.json`, 'utf8'));
  console.log(JSON.stringify({ sid, step: 'commit', file: `${base}/${sid}-commit.json`, tx: commit.transaction_id }));
}