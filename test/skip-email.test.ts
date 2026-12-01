import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { parseReviewPage, planDailyEmail, type DeliveredJob, type DigestJob } from '../bot/lib/emailDigest.js';

const date = '2026-12-01';
const skipped: DeliveredJob[] = [
  {
    date,
    jobId: 'linkedin:4496392538',
    fingerprint: 'flight centre travel group|senior product manager hotel reshopping barcelona',
    skipEmail: true,
  },
  {
    date,
    jobId: 'linkedin:4463378788',
    fingerprint: 'spotify|senior product manager audiobooks format foundations',
    skipEmail: true,
  },
];
const flightCentre: DigestJob = {
  id: 'linkedin:4496392538',
  title: 'Senior Product Manager Hotel Reshopping - Barcelona',
  company: 'Flight Centre Travel Group',
  score: '54',
};
const fresh: DigestJob = { id: 'linkedin:9', title: 'Product Owner', company: 'Acme', score: '80' };

describe('roles delivered without an email', () => {
  it('are never emailed on their own date', () => {
    assert.deepEqual(planDailyEmail({ jobs: [flightCentre], date, delivered: skipped, priorIssues: [] }), {
      action: 'skip',
      reason: 'already-sent',
      additions: [],
    });
  });

  it('are never emailed under another id on a later date', () => {
    assert.deepEqual(
      planDailyEmail({
        jobs: [{ ...flightCentre, id: 'google-jobs:7' }],
        date: '2026-12-02',
        delivered: skipped,
        priorIssues: [],
      }),
      { action: 'skip', reason: 'already-sent', additions: [] },
    );
  });

  it('do not stop the same-day email for new roles', () => {
    assert.deepEqual(
      planDailyEmail({
        jobs: [fresh, flightCentre],
        date,
        delivered: [...skipped, { date, jobId: 'linkedin:9', fingerprint: 'acme|product owner' }],
        priorIssues: [],
      }),
      { action: 'send', jobs: [fresh] },
    );
  });

  it('still emails new roles on the merged 2026-12-01 page but never Flight Centre or Spotify', () => {
    const page = parseReviewPage(readFileSync('review/2026-12-01.html', 'utf8'));
    const ledger = JSON.parse(readFileSync('state/delivered.json', 'utf8')) as { jobs: DeliveredJob[] };
    const plan = planDailyEmail({ jobs: page.jobs, date, delivered: ledger.jobs, priorIssues: [] });
    assert.equal(plan.action, 'send');
    if (plan.action !== 'send') return;
    const ids = new Set(plan.jobs.map((job) => job.id));
    assert.equal(ids.has('linkedin:4496392538'), false);
    assert.equal(ids.has('linkedin:4463378788'), false);
    assert.equal(plan.jobs.length, 13);
  });
});
