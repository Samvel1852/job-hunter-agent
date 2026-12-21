import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import {
  ALLOWED_HEADLINES,
  applyLockedOptimaxExperience,
  hasLockedOptimaxExperience,
  isAllowedHeadline,
  MASTER_SUMMARY,
  MAX_SUMMARY_CHARS,
  MAX_SUMMARY_WORDS,
  OPTIMAX_LOCKED_MARKDOWN,
  summaryWithinCap,
  validateTailoredPack,
  type TailoredPackFields,
} from '../bot/lib/tailoring.js';

describe('tailoring rules', () => {
  it('allows only the four headlines', () => {
    assert.deepEqual(
      [...ALLOWED_HEADLINES],
      ['Technical Product Manager', 'Technical Product Owner', 'Product Manager', 'Product Owner'],
    );
    for (const headline of ALLOWED_HEADLINES) assert.equal(isAllowedHeadline(headline), true);
    for (const headline of [
      'Senior Product Manager',
      'Technical Product Manager | Fintech',
      'technical product manager',
      'Product Manager ',
      'Product Lead',
    ]) {
      assert.equal(isAllowedHeadline(headline), false, headline);
    }
  });

  it('caps the summary at the master length in characters and words', () => {
    assert.equal(MAX_SUMMARY_CHARS, 373);
    assert.equal(MAX_SUMMARY_WORDS, 45);
    assert.equal(summaryWithinCap(MASTER_SUMMARY), true);
    assert.equal(summaryWithinCap(`${MASTER_SUMMARY} More.`), false);
    assert.equal(summaryWithinCap('a '.repeat(46)), false);
    assert.equal(summaryWithinCap('x'.repeat(374)), false);
    assert.equal(summaryWithinCap(''), false);
  });

  it('matches the summary in the imported master CV', async () => {
    const cv = await readFile(new URL('../cv/base-cv.md', import.meta.url), 'utf8');
    assert.ok(cv.includes(MASTER_SUMMARY));
    assert.match(cv, /Wind Forecast/);
    assert.match(cv, /Aviation Weather/);
    assert.doesNotMatch(cv, /## Soft Skills/);
  });

  it('locks Optimax Dev as Technical Product Manager with the two production-feature bullets', async () => {
    const cv = await readFile(new URL('../cv/base-cv.md', import.meta.url), 'utf8');
    assert.ok(cv.includes(OPTIMAX_LOCKED_MARKDOWN));
    assert.equal(hasLockedOptimaxExperience(cv), true);
    assert.match(cv, /^Technical Product Manager$/m);
    assert.match(cv, /Optimax Dev — Technical Product Manager/);
    assert.doesNotMatch(cv, /Optimax Dev — Frontend Engineer/);
    assert.doesNotMatch(cv, /Optimax Dev — Product Manager/);
    assert.doesNotMatch(cv, /Optimax Dev — Software Engineer \(Product & Growth\)/);
    assert.equal(
      applyLockedOptimaxExperience(`## Experience

### Optimax Dev — Frontend Engineer — Feb 2026 – Present

- Delivered 15+ production features with end-to-end ownership.
- Contributed to micro-frontend architecture across 4 independent frontend modules.

### NextStack LLC — Product Manager / Full-Stack Engineer — Sep 2024 – Feb 2026
`),
      `## Experience

${OPTIMAX_LOCKED_MARKDOWN}

### NextStack LLC — Product Manager / Full-Stack Engineer — Sep 2024 – Feb 2026
`,
    );
    assert.equal(
      applyLockedOptimaxExperience(`## Experience

### Optimax Dev — Product Manager — Feb 2026 – Present

- Invented an extra bullet.

### NextStack LLC
`),
      `## Experience

${OPTIMAX_LOCKED_MARKDOWN}

### NextStack LLC
`,
    );
    assert.equal(
      applyLockedOptimaxExperience(`## Experience

### Optimax Dev — Software Engineer (Product & Growth) — Feb 2026 – Present

- Delivered 15+ production features with end-to-end ownership.
- Contributed to a micro-frontend architecture across 4 independent modules.

### NextStack LLC
`),
      `## Experience

${OPTIMAX_LOCKED_MARKDOWN}

### NextStack LLC
`,
    );
    assert.equal(hasLockedOptimaxExperience('### Optimax Dev — Frontend Engineer — Feb 2026 – Present\n\n- x'), false);
    assert.equal(
      hasLockedOptimaxExperience(
        '### Optimax Dev — Software Engineer (Product & Growth) — Feb 2026 – Present\n\n- x',
      ),
      false,
    );
    assert.equal(
      hasLockedOptimaxExperience('### Optimax Dev — Technical Product Manager — Feb 2026 – Present\n\n- x'),
      false,
    );
    assert.equal(
      hasLockedOptimaxExperience(`${OPTIMAX_LOCKED_MARKDOWN}\n- Extra Optimax bullet.\n\n### NextStack LLC\n`),
      false,
    );
  });

  it('accepts a full tailored pack object that follows headline and summary rules', async () => {
    const cv = await readFile(new URL('../cv/base-cv.md', import.meta.url), 'utf8');
    const pack: TailoredPackFields = {
      headline: 'Product Manager',
      summary:
        'Product Manager with a software engineering background, strong in product strategy, roadmaps, user research, PRDs, analytics, and cross-functional delivery. Customer-focused and analytical, with experience improving onboarding, adoption, and monetization on technical products.',
      cvMarkdown: cv.replace(
        'Technical Product Manager',
        'Product Manager',
      ).replace(MASTER_SUMMARY, 'Product Manager with a software engineering background, strong in product strategy, roadmaps, user research, PRDs, analytics, and cross-functional delivery. Customer-focused and analytical, with experience improving onboarding, adoption, and monetization on technical products.'),
      canvaUrl: 'https://www.canva.com/design/DAHctest1234/edit',
    };
  assert.equal(validateTailoredPack(pack).ok, true);
    assert.equal(isAllowedHeadline(pack.headline), true);
    assert.equal(summaryWithinCap(pack.summary), true);
  });

  it('rejects tailored packs with invalid headline, summary, or Optimax block', () => {
    const base: TailoredPackFields = {
      headline: 'Product Manager',
      summary: MASTER_SUMMARY,
      cvMarkdown: `${'x'.repeat(400)}\n\n${OPTIMAX_LOCKED_MARKDOWN}\n`,
    };
    assert.equal(validateTailoredPack(base).ok, true);
    assert.equal(validateTailoredPack({ ...base, headline: 'Senior Product Manager' }).ok, false);
    assert.equal(validateTailoredPack({ ...base, summary: `${MASTER_SUMMARY}!` }).ok, false);
    assert.equal(validateTailoredPack({ ...base, cvMarkdown: 'short' }).ok, false);
    assert.equal(validateTailoredPack({ ...base, cvMarkdown: 'x'.repeat(400) }).ok, false);
    assert.equal(
      validateTailoredPack({
        ...base,
        cvMarkdown: `${'x'.repeat(400)}\n\n### Optimax Dev — Frontend Engineer — Feb 2026 – Present\n`,
      }).ok,
      false,
    );
    assert.equal(
      validateTailoredPack({
        ...base,
        cvMarkdown: `${'x'.repeat(400)}\n\n### Optimax Dev — Software Engineer (Product & Growth) — Feb 2026 – Present\n`,
      }).ok,
      false,
    );
    assert.equal(
      validateTailoredPack({
        ...base,
        cvMarkdown: `${'x'.repeat(400)}\n\n### Optimax Dev — Technical Product Manager — Feb 2026 – Present\n`,
      }).ok,
      false,
    );
  });
});
