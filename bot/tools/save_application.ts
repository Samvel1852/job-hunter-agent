import { defineTool } from '@cursor/bdk/tools';
import { z } from 'zod';
import { canvaEditUrl } from '../lib/apply.js';
import { DAILY_LIMIT } from '../lib/config.js';
import { isShortCoverLetter } from '../lib/letter.js';
import { fingerprint } from '../lib/sources/index.js';
import {
  ALLOWED_HEADLINES,
  hasLockedOptimaxExperience,
  MAX_SUMMARY_CHARS,
  MAX_SUMMARY_WORDS,
  summaryWithinCap,
} from '../lib/tailoring.js';
import {
  dayJobIds,
  keys,
  rememberDelivered,
  today,
  wasDelivered,
  writePersistedPack,
  type ApplicationPack,
} from '../lib/store.js';

export default defineTool({
  description:
    "Save one reviewed job's application pack (fit analysis, tailored headline, summary, full CV markdown and cover letter) into today's shortlist. cvMarkdown may reorder skills and reword other roles for emphasis using only master-CV facts; the Optimax Dev block must stay Software Engineer (Product & Growth), Feb 2026 – Present, with the two production-feature bullets unchanged. Enforces headline whitelist, summary cap, locked Optimax experience, daily limit, and never accepts a job delivered before.",
  inputSchema: z.object({
    job: z.object({
      id: z.string(),
      source: z.string(),
      title: z.string(),
      company: z.string(),
      location: z.string(),
      region: z.string(),
      url: z.string().url(),
      applyUrl: z.string().url().optional(),
      employerEmail: z.string().email().optional(),
    }),
    fitScore: z.number().min(0).max(100),
    fitReasons: z.array(z.string()).min(1).max(6),
    gaps: z.array(z.string()).max(5),
    headline: z.enum(ALLOWED_HEADLINES),
    summary: z
      .string()
      .min(150)
      .refine(
        summaryWithinCap,
        `Summary must be at most ${MAX_SUMMARY_CHARS} characters and ${MAX_SUMMARY_WORDS} words (the master summary length).`,
      ),
    cvMarkdown: z
      .string()
      .min(400)
      .refine(
        hasLockedOptimaxExperience,
        'cvMarkdown must keep the locked Optimax Dev experience: Software Engineer (Product & Growth), Feb 2026 – Present, and the two production-feature bullets.',
      ),
    coverLetter: z
      .string()
      .refine(isShortCoverLetter, 'Cover letter must be the short note: Dear Hiring Team, three paragraphs, Best regards, Samvel Demirtshyan.'),
    canvaUrl: z
      .string()
      .url()
      .refine(
        (url) => canvaEditUrl(url) !== undefined,
        'canvaUrl must be the tailored copy, https://www.canva.com/design/<id>/edit, not the master design.',
      )
      .transform((url) => canvaEditUrl(url) as string)
      .optional(),
  }),
  effect: 'write',
  dryRunResult: ({ job }) => ({ saved: false, jobId: job.id, dryRun: true }),
  async execute(input, ctx) {
    const { kv } = ctx.host;
    const date = today();
    const fp = fingerprint(input.job);
    const ids = await dayJobIds(kv, date);

    if (ids.includes(input.job.id)) {
      const existing = (await kv.get(keys.pack(input.job.id))) as ApplicationPack | undefined;
      const canvaUrl = input.canvaUrl ?? existing?.canvaUrl;
      const pack: ApplicationPack = {
        ...input,
        ...(canvaUrl ? { canvaUrl } : {}),
        date,
        savedAt: new Date().toISOString(),
      };
      await kv.put(keys.pack(input.job.id), pack);
      await writePersistedPack(pack);
      await rememberDelivered({ date, jobId: input.job.id, fingerprint: fp });
      return { saved: true, updated: true, jobId: input.job.id, todayCount: ids.length };
    }
    const seen = await wasDelivered(kv, input.job.id, fp);
    if (seen) {
      throw new Error(`Already delivered on ${seen.date} (${seen.jobId}). Pick another job.`);
    }
    if (ids.length >= DAILY_LIMIT) {
      throw new Error(`Daily limit of ${DAILY_LIMIT} reached for ${date}. Call publish_digest.`);
    }

    const pack: ApplicationPack = { ...input, date, savedAt: new Date().toISOString() };
    const seenRecord = { date, jobId: input.job.id, fingerprint: fp };
    await rememberDelivered(seenRecord);
    await writePersistedPack(pack);
    await kv.put(keys.pack(input.job.id), pack);
    await kv.put(keys.seenJob(input.job.id), seenRecord);
    await kv.put(keys.seenFingerprint(fp), seenRecord);
    await kv.put(keys.day(date), [...ids, input.job.id]);

    await ctx.artifacts.tag({
      kind: 'application',
      key: `application:${input.job.id}`,
      title: `${input.job.title} · ${input.job.company}`,
      data: {
        date,
        jobId: input.job.id,
        title: input.job.title,
        company: input.job.company,
        url: input.job.url,
        fitScore: input.fitScore,
      },
      contents: `${input.cvMarkdown}\n\n---\n\n# Cover letter\n\n${input.coverLetter}`,
      contentType: 'text/markdown',
    });

    return {
      saved: true,
      jobId: input.job.id,
      todayCount: ids.length + 1,
      remainingToday: DAILY_LIMIT - ids.length - 1,
    };
  },
});
