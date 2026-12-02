import { defineTool } from '@cursor/bdk/tools';
import { z } from 'zod';
import { packsMissingCanva, renderDigest } from '../lib/digest.js';
import { loadPacks, today, writeReviewPage } from '../lib/store.js';

export default defineTool({
  description:
    "Build the review page for a day's saved application packs (default: today), merging every pack already persisted for that date with packs from this session instead of replacing earlier runs. The page previews every tailored CV and cover letter, links each role's tailored Canva CV, and has an Apply link to the job's own posting or form. Call it after every pack is re-saved with its canvaUrl. It refuses while any pack has no tailored Canva copy unless allowMissingCanva is set, which is only for runs where the Canva connector is unavailable.",
  inputSchema: z.object({
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    allowMissingCanva: z.boolean().optional(),
  }),
  effect: 'write',
  async execute({ date, allowMissingCanva }, ctx) {
    const day = date ?? today();
    const packs = await loadPacks(ctx.host.kv, day);
    const missing = packsMissingCanva(packs);
    if (missing.length > 0 && !allowMissingCanva) {
      throw new Error(
        `No tailored Canva CV for ${missing.map((item) => `${item.jobId} (${item.title} · ${item.company})`).join('; ')}. Create each copy with the canva-cv skill and re-save the pack with canvaUrl, then publish again. If this session has no Canva tools, publish again with allowMissingCanva: true.`,
      );
    }
    const html = renderDigest(day, packs);
    const reviewPath = packs.length > 0 ? await writeReviewPage(day, html) : undefined;
    const path = `digests/${day}.html`;
    await ctx.host.files.write(path, html, { scope: 'deployment' });
    const record = await ctx.artifacts.tag({
      kind: 'daily-digest',
      key: `digest:${day}`,
      title: `${packs.length} job matches · ${day}`,
      data: { date: day, count: packs.length, jobIds: packs.map((pack) => pack.job.id) },
      contents: html,
      contentType: 'text/html',
    });
    return {
      date: day,
      count: packs.length,
      missingCanva: missing.map((item) => item.jobId),
      artifactId: record.id,
      downloadPath: `/v1/artifacts/${record.id}/content`,
      reviewPath,
      localPath: ctx.host.files.materializedPath(path, { scope: 'deployment' }),
    };
  },
});
