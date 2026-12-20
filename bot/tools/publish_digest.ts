import { defineTool } from '@cursor/bdk/tools';
import { z } from 'zod';
import { packsMissingCanva, renderDigest } from '../lib/digest.js';
import { parseReviewPage } from '../lib/emailDigest.js';
import { loadPacks, readReviewPage, today, wouldDropPublishedJobs, writeReviewPage } from '../lib/store.js';

export default defineTool({
  description:
    "Build the review page for a day's saved application packs (default: today), merging every pack already persisted for that date with packs from this session instead of replacing earlier runs. Never replaces a published day's page with a shorter or empty list — that page is the digest email source of truth. The page previews every tailored CV and cover letter, links each role's tailored Canva CV, and has an Apply link to the job's own posting or form. Call it after every pack is re-saved with its canvaUrl. It refuses while any pack has no tailored Canva copy unless allowMissingCanva is set, which is only for runs where the Canva connector is unavailable.",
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
    const stored = await loadPacks(ctx.host.kv, day, { reviewPage: false });
    const existingHtml = await readReviewPage(day);
    const nextHtml = renderDigest(day, stored);
    const preservedExisting = wouldDropPublishedJobs(existingHtml, nextHtml);
    if (!preservedExisting) {
      const missing = packsMissingCanva(stored);
      if (missing.length > 0 && !allowMissingCanva) {
        throw new Error(
          `No tailored Canva CV for ${missing.map((item) => `${item.jobId} (${item.title} · ${item.company})`).join('; ')}. Create each copy with the canva-cv skill and re-save the pack with canvaUrl, then publish again. If this session has no Canva tools, publish again with allowMissingCanva: true.`,
        );
      }
    }
    const html = preservedExisting ? existingHtml : nextHtml;
    const published = parseReviewPage(html);
    const reviewPath =
      published.jobs.length > 0 ? await writeReviewPage(day, nextHtml) : undefined;
    const publishedHtml = reviewPath ? await readReviewPage(day) : html;
    const page = parseReviewPage(publishedHtml);
    const jobIds = page.jobs.map((job) => job.id).filter((id): id is string => typeof id === 'string' && id !== '');
    const path = `digests/${day}.html`;
    await ctx.host.files.write(path, publishedHtml, { scope: 'deployment' });
    const record = await ctx.artifacts.tag({
      kind: 'daily-digest',
      key: `digest:${day}`,
      title: `${page.jobs.length} job matches · ${day}`,
      data: {
        date: day,
        count: page.jobs.length,
        jobIds,
        preservedExisting,
      },
      contents: publishedHtml,
      contentType: 'text/html',
    });
    return {
      date: day,
      count: page.jobs.length,
      jobIds,
      preservedExisting,
      missingCanva: preservedExisting ? [] : packsMissingCanva(stored).map((item) => item.jobId),
      artifactId: record.id,
      downloadPath: `/v1/artifacts/${record.id}/content`,
      reviewPath,
      localPath: ctx.host.files.materializedPath(path, { scope: 'deployment' }),
    };
  },
});
