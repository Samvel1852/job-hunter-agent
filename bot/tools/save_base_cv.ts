import { defineTool } from '@cursor/bdk/tools';
import { z } from 'zod';
import { baseCvRecord } from '../lib/cvSource.js';
import { keys } from '../lib/store.js';
import { applyLockedOptimaxExperience } from '../lib/tailoring.js';

export default defineTool({
  description:
    'Store the master CV as Markdown after importing it from Canva or a PDF, so later runs reuse it. Keep every fact exactly as written in the source, then lock Optimax Dev to Software Engineer (Product & Growth) (Feb 2026 – Present) with the two production-feature bullets even if Canva still shows Frontend Engineer, Product Manager, or Technical Product Manager. For a Canva import, pass the canvaDesignId you read (it must be the master design from get_base_cv). Never edit master DAHcT4n9dGU in place.',
  inputSchema: z.object({
    markdown: z.string().min(200),
    source: z.enum(['canva', 'pdf', 'manual']),
    canvaDesignId: z.string().optional(),
  }),
  effect: 'write',
  async execute(input, ctx) {
    const record = baseCvRecord({ ...input, markdown: applyLockedOptimaxExperience(input.markdown) });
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
