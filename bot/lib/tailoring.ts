/** Technical roles take the first two; non-technical roles take the last two. */
export const ALLOWED_HEADLINES = [
  'Technical Product Manager',
  'Technical Product Owner',
  'Product Manager',
  'Product Owner',
] as const;

export type Headline = (typeof ALLOWED_HEADLINES)[number];

/** The master Canva summary. A tailored summary may not be longer, in characters or in words. */
export const MASTER_SUMMARY =
  'Technical Product Manager with a software engineering background and experience building digital products from discovery to launch. Skilled in product strategy, roadmaps, user research, requirements definition, analytics, and cross-functional delivery. Customer-focused and analytical, with a strong interest in improving user journeys, conversion, and product performance.';

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export const MAX_SUMMARY_CHARS = MASTER_SUMMARY.length;
export const MAX_SUMMARY_WORDS = wordCount(MASTER_SUMMARY);

export function isAllowedHeadline(text: string): text is Headline {
  return (ALLOWED_HEADLINES as readonly string[]).includes(text);
}

export function summaryWithinCap(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.length > 0 && trimmed.length <= MAX_SUMMARY_CHARS && wordCount(trimmed) <= MAX_SUMMARY_WORDS;
}

export type TailoredPackFields = {
  headline: string;
  summary: string;
  cvMarkdown: string;
  canvaUrl?: string;
};

/** Validates fields that save_application enforces for headline and summary. */
export function validateTailoredPack(fields: TailoredPackFields): { ok: true } | { ok: false; reason: string } {
  if (!isAllowedHeadline(fields.headline)) {
    return { ok: false, reason: `Headline must be one of: ${ALLOWED_HEADLINES.join(', ')}` };
  }
  if (!summaryWithinCap(fields.summary)) {
    return {
      ok: false,
      reason: `Summary must be at most ${MAX_SUMMARY_CHARS} characters and ${MAX_SUMMARY_WORDS} words`,
    };
  }
  if (fields.cvMarkdown.trim().length < 400) {
    return { ok: false, reason: 'cvMarkdown is too short' };
  }
  return { ok: true };
}