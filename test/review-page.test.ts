import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { after, describe, it } from 'node:test';
import { renderDigest } from '../bot/lib/digest.js';
import { parseReviewPage } from '../bot/lib/emailDigest.js';
import { wouldDropPublishedJobs, writeReviewPage, type ApplicationPack } from '../bot/lib/store.js';

const pack = (id: string, title: string, company: string): ApplicationPack => ({
  date: '2026-12-20',
  savedAt: '2026-12-20T19:00:00.000Z',
  job: {
    id,
    source: 'linkedin',
    title,
    company,
    location: 'Remote',
    region: 'eu',
    url: `https://www.linkedin.com/jobs/view/${id.split(':')[1] ?? '1'}`,
  },
  fitScore: 70,
  fitReasons: ['fits'],
  gaps: [],
  headline: 'Product Manager',
  summary: 'Summary with enough characters to satisfy validations and imports comfortably for automated tests.',
  cvMarkdown: '# Samvel Demirtshyan\n\n'.padEnd(420, 'x'),
  coverLetter:
    'Dear Hiring Team,\n\nParagraph one.\n\nParagraph two.\n\nParagraph three.\n\nBest regards,\nSamvel Demirtshyan',
  canvaUrl: 'https://www.canva.com/design/DAHeS0Av4tc/edit',
});

const emailedDecember: Record<string, number> = {
  '2026-12-03': 8,
  '2026-12-04': 15,
  '2026-12-05': 9,
  '2026-12-06': 3,
  '2026-12-07': 10,
  '2026-12-08': 12,
  '2026-12-09': 6,
  '2026-12-10': 9,
  '2026-12-11': 13,
  '2026-12-12': 7,
  '2026-12-13': 4,
  '2026-12-14': 12,
  '2026-12-15': 8,
  '2026-12-16': 14,
  '2026-12-17': 9,
  '2026-12-18': 19,
  '2026-12-19': 4,
  '2026-12-20': 7,
};

describe('wouldDropPublishedJobs', () => {
  const two = renderDigest('2026-12-20', [
    pack('linkedin:1', 'Product Owner', 'Acme'),
    pack('linkedin:2', 'Product Manager', 'Beta'),
  ]);
  const one = renderDigest('2026-12-20', [pack('linkedin:1', 'Product Owner', 'Acme')]);
  const empty = renderDigest('2026-12-20', []);
  const extra = renderDigest('2026-12-20', [
    pack('linkedin:1', 'Product Owner', 'Acme'),
    pack('linkedin:2', 'Product Manager', 'Beta'),
    pack('linkedin:3', 'Product Owner', 'Gamma'),
  ]);

  it('rejects an empty overwrite of a published page', () => {
    assert.equal(wouldDropPublishedJobs(two, empty), true);
  });

  it('rejects a shorter list than the published page', () => {
    assert.equal(wouldDropPublishedJobs(two, one), true);
  });

  it('allows a first write and a same-or-longer list', () => {
    assert.equal(wouldDropPublishedJobs('', two), false);
    assert.equal(wouldDropPublishedJobs(empty, two), false);
    assert.equal(wouldDropPublishedJobs(two, two), false);
    assert.equal(wouldDropPublishedJobs(two, extra), false);
  });
});

describe('writeReviewPage', () => {
  let dir = '';
  after(() => (dir !== '' ? rm(dir, { recursive: true, force: true }) : undefined));

  it('keeps published roles when a later run writes an empty or shorter page', async () => {
    dir = await mkdtemp(join(tmpdir(), 'review-page-'));
    const full = renderDigest('2026-12-20', [
      pack('linkedin:1', 'Product Owner', 'Acme'),
      pack('linkedin:2', 'Product Manager', 'Beta'),
    ]);
    await writeReviewPage('2026-12-20', full, dir);
    await writeReviewPage('2026-12-20', renderDigest('2026-12-20', []), dir);
    await writeReviewPage('2026-12-20', renderDigest('2026-12-20', [pack('linkedin:1', 'Product Owner', 'Acme')]), dir);
    const kept = parseReviewPage(await readFile(join(dir, '2026-12-20.html'), 'utf8'));
    assert.deepEqual(
      kept.jobs.map((job) => job.company),
      ['Acme', 'Beta'],
    );
  });
});

describe('review pages match the emailed digest', () => {
  it('keeps the 2026-12-20 seven-role email on the review page', () => {
    const page = parseReviewPage(readFileSync('review/2026-12-20.html', 'utf8'));
    assert.deepEqual(
      page.jobs.map((job) => job.company),
      ['Five to Nine', 'EWOR', 'AA Inclusion', 'STACKIT', 'HII', 'Voya Financial', 'HP'],
    );
  });

  it('does not leave December review pages empty or shorter than their digest emails', () => {
    const counts: Record<string, number> = {};
    for (const [date, expected] of Object.entries(emailedDecember)) {
      const page = parseReviewPage(readFileSync(`review/${date}.html`, 'utf8'));
      counts[date] = page.jobs.length;
      assert.equal(page.jobs.length, expected, `${date} html=${page.jobs.length} email=${expected}`);
    }
    assert.deepEqual(counts, emailedDecember);
  });
});
