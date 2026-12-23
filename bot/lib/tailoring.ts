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

/**
 * Frozen Optimax Dev experience. Title, dates, and these two bullets are required on
 * every CV. Never "Frontend Engineer", "Software Engineer (Product & Growth)", or
 * "Product Manager" for this employer. The CV headline may still be Technical Product Manager.
 */
export const OPTIMAX_LOCKED_MARKDOWN = `### Optimax Dev — Technical Product Manager — Feb 2026 – Present

- Delivered 15+ production features with end-to-end ownership.
- Contributed to a micro-frontend architecture across 4 independent modules.`;

const OPTIMAX_EXPERIENCE_BLOCK = /###[^\n]*Optimax[^\n]*\n(?:\n)?(?:[ \t]*- [^\n]*\n)*/;

const FORBIDDEN_OPTIMAX_TITLE =
  /###[^\n]*Optimax[^\n]*(Frontend Engineer|Software Engineer \(Product & Growth\)|(?<!Technical )Product Manager)/;

/** Replace any Optimax experience block with the locked title, dates, and two bullets. */
export function applyLockedOptimaxExperience(markdown: string): string {
  const text = markdown.replace(/\r\n/g, '\n');
  if (OPTIMAX_EXPERIENCE_BLOCK.test(text)) {
    return text.replace(OPTIMAX_EXPERIENCE_BLOCK, `${OPTIMAX_LOCKED_MARKDOWN}\n`);
  }
  if (/## Experience\n/.test(text)) {
    return text.replace(/## Experience\n\n?/, `## Experience\n\n${OPTIMAX_LOCKED_MARKDOWN}\n\n`);
  }
  return text;
}

export function hasLockedOptimaxExperience(markdown: string): boolean {
  const text = markdown.replace(/\r\n/g, '\n');
  if (FORBIDDEN_OPTIMAX_TITLE.test(text)) return false;
  const idx = text.indexOf(OPTIMAX_LOCKED_MARKDOWN);
  if (idx === -1) return false;
  const after = text.slice(idx + OPTIMAX_LOCKED_MARKDOWN.length);
  return /^\n*($|### |## )/.test(after);
}

export type TailoredPackFields = {
  headline: string;
  summary: string;
  cvMarkdown: string;
  canvaUrl?: string;
};

/** Validates fields that save_application enforces for headline, summary, and Optimax. */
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
  if (!hasLockedOptimaxExperience(fields.cvMarkdown)) {
    return {
      ok: false,
      reason:
        'cvMarkdown must keep the locked Optimax Dev experience: Technical Product Manager, Feb 2026 – Present, and the two production-feature bullets',
    };
  }
  return { ok: true };
}