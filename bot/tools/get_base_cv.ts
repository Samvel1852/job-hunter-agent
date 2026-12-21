import { defineTool } from '@cursor/bdk/tools';
import { z } from 'zod';
import { CANDIDATE } from '../lib/config.js';
import {
  baseCvRecord,
  contentRevision,
  isFromOtherDesign,
  isStaleContent,
  readImportedBaseCv,
  resolveBaseCv,
} from '../lib/cvSource.js';
import { keys, type BaseCv } from '../lib/store.js';
import { applyLockedOptimaxExperience } from '../lib/tailoring.js';

function serveBaseCv(result: ReturnType<typeof resolveBaseCv>) {
  if (result.status !== 'ok') return result;
  const markdown = applyLockedOptimaxExperience(result.markdown);
  return { ...result, markdown, contentRevision: contentRevision(markdown) };
}

export default defineTool({
  description:
    "Load the candidate's master CV (Markdown). Status 'missing' means the current Canva master has not been imported yet today: read canvaDesignUrl and store it with save_base_cv before tailoring. A copy saved from an older design is discarded and never reused. A copy of this design whose content revision differs from cv/base-cv.md is discarded and replaced by that imported file. Served Markdown always locks Optimax Dev to Software Engineer (Product & Growth) with the two production-feature bullets.",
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
        {
          markdown: applyLockedOptimaxExperience(imported),
          source: 'canva',
          canvaDesignId: CANDIDATE.canvaDesignId,
        },
        now,
      );
      await ctx.host.kv.put(keys.baseCv, record);
      return serveBaseCv(resolveBaseCv(record, now, record.markdown));
    }
    return serveBaseCv(resolveBaseCv(otherDesign ? undefined : stored, now, imported));
  },
});
