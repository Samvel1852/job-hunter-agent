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
});
