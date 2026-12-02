import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { describe, it } from 'node:test';
import {
  ALLOWED_HEADLINES,
  isAllowedHeadline,
  MASTER_SUMMARY,
  MAX_SUMMARY_CHARS,
  MAX_SUMMARY_WORDS,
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

  it('rejects tailored packs with invalid headline or summary', () => {
    const base: TailoredPackFields = {
      headline: 'Product Manager',
      summary: MASTER_SUMMARY,
      cvMarkdown: 'x'.repeat(400),
    };
    assert.equal(validateTailoredPack(base).ok, true);
    assert.equal(validateTailoredPack({ ...base, headline: 'Senior Product Manager' }).ok, false);
    assert.equal(validateTailoredPack({ ...base, summary: `${MASTER_SUMMARY}!` }).ok, false);
    assert.equal(validateTailoredPack({ ...base, cvMarkdown: 'short' }).ok, false);
  });
});
