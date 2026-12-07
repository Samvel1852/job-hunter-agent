#!/usr/bin/env node
/**
 * Print edit-design payload JSON from artifact file (for coordinator MCP apply).
 * Usage: node scripts/mcp-apply-payload-file.mjs /path/to/payload.json
 */
import { readFileSync } from 'node:fs';
const path = process.argv[2];
if (!path) {
  console.error('Usage: node scripts/mcp-apply-payload-file.mjs <payload.json>');
  process.exit(2);
}
const body = JSON.parse(readFileSync(path, 'utf8'));
console.log(JSON.stringify({ namespace: 'Canva', toolName: 'edit-design', arguments: body }));