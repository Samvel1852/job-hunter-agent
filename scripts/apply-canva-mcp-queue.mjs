#!/usr/bin/env node
/**
 * Apply /tmp/canva-mcp-queue.json items via Cursor agent dynamic tools API.
 * Usage: node scripts/apply-canva-mcp-queue.mjs [startIndex] [endIndexExclusive]
 */
import { readFileSync } from 'node:fs';
import { connect } from 'node:net';

const start = Number(process.argv[2] ?? 0);
const end = process.argv[3] ? Number(process.argv[3]) : undefined;
const queue = JSON.parse(readFileSync('/tmp/canva-mcp-queue.json', 'utf8'));
const slice = queue.slice(start, end);

const sockPath = process.env.CURSOR_AGENT_SOCKET || '/run/cursor/api.sock';

function request(payload) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const socket = connect(sockPath);
    socket.setEncoding('utf8');
    socket.on('data', (d) => chunks.push(d));
    socket.on('error', reject);
    socket.on('end', () => resolve(chunks.join('')));
    socket.write(`${JSON.stringify(payload)}\n`);
    socket.end();
  });
}

for (const item of slice) {
  const body = {
    method: 'mcp/call',
    params: {
      namespace: 'Canva',
      toolName: 'edit-design',
      arguments: item.args,
    },
  };
  process.stderr.write(`apply ${item.id} …\n`);
  try {
    const res = await request(body);
    process.stdout.write(`${item.id}\t${res.slice(0, 200).replace(/\s+/g, ' ')}\n`);
  } catch (e) {
    process.stderr.write(`${item.id}\tfail\t${e.message}\n`);
    process.exit(1);
  }
}