import { defineTool } from '@cursor/bdk/tools';
import { z } from 'zod';
import { baseCvRecord } from '../lib/cvSource.js';
import { keys } from '../lib/store.js';

export default defineTool({
  description:
    'Store the master CV as Markdown after importing it from Canva or a PDF, so later runs reuse it. Keep every fact exactly as written in the source. For a Canva import, pass the canvaDesignId you read (it must be the master design from get_base_cv).',
  inputSchema: z.object({
    markdown: z.string().min(200),
    source: z.enum(['canva', 'pdf', 'manual']),
    canvaDesignId: z.string().optional(),
  }),
  effect: 'write',
  async execute(input, ctx) {
    const record = baseCvRecord(input);
    await ctx.host.kv.put(keys.baseCv, record);
    return {
      saved: true,
      source: record.source,
      updatedAt: record.updatedAt,
      canvaDesignId: record.canvaDesignId,
      contentRevision: record.contentRevision,
      characters: record.markdown.length,
    };
  },
});
