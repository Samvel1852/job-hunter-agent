import { defineTool } from '@cursor/bdk/tools';
import { z } from 'zod';
import { CANDIDATE } from '../lib/config.js';
import { baseCvRecord, isFromOtherDesign, isStaleContent, readImportedBaseCv, resolveBaseCv } from '../lib/cvSource.js';
import { keys, type BaseCv } from '../lib/store.js';

export default defineTool({
  description:
    "Load the candidate's master CV (Markdown). Status 'missing' means the current Canva master has not been imported yet today: read canvaDesignUrl and store it with save_base_cv before tailoring. A copy saved from an older design is discarded and never reused. A copy of this design whose content revision differs from cv/base-cv.md is discarded and replaced by that imported file.",
  inputSchema: z.object({}),
  effect: 'read',
  async execute(_input, ctx) {
    const now = new Date();
    const imported = await readImportedBaseCv();
    const stored = (await ctx.host.kv.get(keys.baseCv)) as BaseCv | undefined;
    const otherDesign = isFromOtherDesign(stored);
    const stale = isStaleContent(stored, imported);
    if (otherDesign || stale) await ctx.host.kv.delete(keys.baseCv);
    if (stale && imported) {
      const record = baseCvRecord(
        { markdown: imported, source: 'canva', canvaDesignId: CANDIDATE.canvaDesignId },
        now,
      );
      await ctx.host.kv.put(keys.baseCv, record);
      return resolveBaseCv(record, now, imported);
    }
    return resolveBaseCv(otherDesign ? undefined : stored, now, imported);
  },
});
