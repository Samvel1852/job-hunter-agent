import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { canvaEditUrl, resolveApplication } from '../bot/lib/apply.js';
import { packsMissingCanva, renderDigest } from '../bot/lib/digest.js';
import { parseEmailedJobs, parseReviewPage, renderIssueTable } from '../bot/lib/emailDigest.js';
import type { ApplicationPack } from '../bot/lib/store.js';

const LETTER = 'Dear Hiring Team,\n\nHello.\n\nBest regards,\nSamvel Demirtshyan';

const pack = (job: Partial<ApplicationPack['job']>, canvaUrl?: string): ApplicationPack => ({
  date: '2026-12-01',
  savedAt: '2026-12-01T05:00:00.000Z',
  job: {
    id: 'linkedin:1',
    source: 'linkedin',
    title: 'Product Owner',
    company: 'Acme',
    location: 'Yerevan, Armenia',
    region: 'armenia',
    url: 'https://www.linkedin.com/jobs/view/1',
    ...job,
  },
  fitScore: 80,
  fitReasons: ['Owned the roadmap'],
  gaps: [],
  headline: 'Product Owner',
  summary: 'Summary text',
  cvMarkdown: '# Samvel Demirtshyan',
  coverLetter: LETTER,
  ...(canvaUrl ? { canvaUrl } : {}),
});

function packsJson(html: string): unknown {
  return JSON.parse(/<script type="application\/json" id="packs">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? 'null');
}

function actions(html: string): string[] {
  return [...html.matchAll(/<a class="button[^"]*"[^>]*>[^<]*<\/a>|<span class="missing">[^<]*<\/span>/g)].map(
    (match) => match[0],
  );
}

describe('tailored Canva link', () => {
  it('normalizes a copy to its edit URL and rejects the master and non-designs', () => {
    assert.deepEqual(
      [
        canvaEditUrl('https://www.canva.com/design/DAHca5DOWpc/edit'),
        canvaEditUrl('https://www.canva.com/design/DAHca5DOWpc/AbCdEf123/view?utm_content=x'),
        canvaEditUrl('https://canva.com/design/DAHca5DOWpc'),
        canvaEditUrl('https://www.canva.com/design/DAHcT4n9dGU/TWYVzqQKXQ44lBt2cbedkg/edit'),
        canvaEditUrl('https://www.linkedin.com/jobs/view/1'),
        canvaEditUrl(undefined),
      ],
      [
        'https://www.canva.com/design/DAHca5DOWpc/edit',
        'https://www.canva.com/design/DAHca5DOWpc/edit',
        'https://www.canva.com/design/DAHca5DOWpc/edit',
        undefined,
        undefined,
        undefined,
      ],
    );
  });

  it('lists packs without a tailored copy', () => {
    assert.deepEqual(
      packsMissingCanva([
        pack({ id: 'linkedin:1' }, 'https://www.canva.com/design/DAHca5DOWpc/edit'),
        pack({ id: 'linkedin:2', title: 'Product Manager', company: 'Beta' }),
        pack({ id: 'linkedin:3', company: 'Gamma' }, 'https://www.canva.com/design/DAHcT4n9dGU/edit'),
      ]),
      [
        { jobId: 'linkedin:2', title: 'Product Manager', company: 'Beta' },
        { jobId: 'linkedin:3', title: 'Product Owner', company: 'Gamma' },
      ],
    );
  });
});

describe('apply target', () => {
  it('sends a board listing to the posting, not the CV', () => {
    assert.deepEqual(
      resolveApplication({
        title: 'Product Owner',
        listingUrl: 'https://www.linkedin.com/jobs/view/1',
        coverLetter: LETTER,
        canvaUrl: 'https://www.canva.com/design/DAHca5DOWpc/edit',
      }),
      {
        channel: 'board',
        listingUrl: 'https://www.linkedin.com/jobs/view/1',
        canvaUrl: 'https://www.canva.com/design/DAHca5DOWpc/edit',
        applyHref: 'https://www.linkedin.com/jobs/view/1',
        buttonLabel: 'Apply on listing',
        route:
          'This posting has no employer email and no separate company form. Apply opens the posting and copies the cover letter, so you can submit it there. Attach the CV from Open Canva CV.',
      },
    );
  });

  it('sends a company form to that form', () => {
    assert.deepEqual(
      resolveApplication({
        title: 'Product Manager',
        listingUrl: 'https://www.linkedin.com/jobs/view/2',
        applyUrl: 'https://jobs.acme.com/apply/2',
        coverLetter: LETTER,
        canvaUrl: 'https://www.canva.com/design/DAHca2Q4EX4/edit',
      }),
      {
        channel: 'site',
        listingUrl: 'https://www.linkedin.com/jobs/view/2',
        applyUrl: 'https://jobs.acme.com/apply/2',
        canvaUrl: 'https://www.canva.com/design/DAHca2Q4EX4/edit',
        applyHref: 'https://jobs.acme.com/apply/2',
        buttonLabel: 'Apply on company site',
        route: 'Opens the company application form and copies the cover letter so you can paste it in. Attach the CV from Open Canva CV.',
      },
    );
  });
});

describe('review page links', () => {
  const packs = [
    pack({ id: 'linkedin:1', title: 'Product Owner', company: 'Acme' }, 'https://www.canva.com/design/DAHca5DOWpc/edit'),
    pack(
      { id: 'linkedin:2', title: 'Product Manager', company: 'Beta', url: 'https://www.linkedin.com/jobs/view/2', applyUrl: 'https://jobs.beta.com/apply/2' },
      'https://www.canva.com/design/DAHca2Q4EX4/edit',
    ),
    pack({ id: 'linkedin:3', title: 'Product Lead', company: 'Gamma', url: 'https://www.linkedin.com/jobs/view/3' }),
  ];
  const html = renderDigest('2026-12-01', packs);

  it('puts Apply on the posting and the Canva CV on its own link', () => {
    assert.deepEqual(actions(html), [
      '<a class="button primary" data-action="apply" data-index="0" href="https://www.linkedin.com/jobs/view/1" target="_blank" rel="noopener">Apply on listing</a>',
      '<a class="button" data-canva href="https://www.canva.com/design/DAHca5DOWpc/edit" target="_blank" rel="noopener">Open Canva CV</a>',
      '<a class="button primary" data-action="apply" data-index="1" href="https://jobs.beta.com/apply/2" target="_blank" rel="noopener">Apply on company site</a>',
      '<a class="button" data-canva href="https://www.canva.com/design/DAHca2Q4EX4/edit" target="_blank" rel="noopener">Open Canva CV</a>',
      '<a class="button primary" data-action="apply" data-index="2" href="https://www.linkedin.com/jobs/view/3" target="_blank" rel="noopener">Apply on listing</a>',
      '<span class="missing">Canva CV missing</span>',
    ]);
  });

  it('never opens the CV from the Apply click', () => {
    const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
    const apply = script.slice(script.indexOf("dataset.action === 'apply'"));
    assert.equal(apply.includes('canvaUrl'), false);
    assert.equal(apply.includes('window.open'), false);
  });

  it('carries each role apply URL and Canva CV in the page data', () => {
    const payload = (packsJson(html) as Record<string, unknown>[]).map(({ cvHtml, coverLetter, ...rest }) => rest);
    assert.deepEqual(payload, [
      {
        id: 'linkedin:1',
        channel: 'board',
        listingUrl: 'https://www.linkedin.com/jobs/view/1',
        applyUrl: 'https://www.linkedin.com/jobs/view/1',
        canvaUrl: 'https://www.canva.com/design/DAHca5DOWpc/edit',
        cvTitle: 'Samvel Demirtshyan - Product Owner - Acme',
      },
      {
        id: 'linkedin:2',
        channel: 'site',
        listingUrl: 'https://www.linkedin.com/jobs/view/2',
        applyUrl: 'https://jobs.beta.com/apply/2',
        canvaUrl: 'https://www.canva.com/design/DAHca2Q4EX4/edit',
        cvTitle: 'Samvel Demirtshyan - Product Manager - Beta',
      },
      {
        id: 'linkedin:3',
        channel: 'board',
        listingUrl: 'https://www.linkedin.com/jobs/view/3',
        applyUrl: 'https://www.linkedin.com/jobs/view/3',
        cvTitle: 'Samvel Demirtshyan - Product Lead - Gamma',
      },
    ]);
  });

  it('reads the CV and Apply links back for the digest email', () => {
    assert.deepEqual(parseReviewPage(html), {
      date: '2026-12-01',
      jobs: [
        {
          id: 'linkedin:1',
          title: 'Product Owner',
          company: 'Acme',
          location: 'Yerevan, Armenia',
          source: 'linkedin',
          score: '80',
          canvaUrl: 'https://www.canva.com/design/DAHca5DOWpc/edit',
          applyUrl: 'https://www.linkedin.com/jobs/view/1',
        },
        {
          id: 'linkedin:2',
          title: 'Product Manager',
          company: 'Beta',
          location: 'Yerevan, Armenia',
          source: 'linkedin',
          score: '80',
          canvaUrl: 'https://www.canva.com/design/DAHca2Q4EX4/edit',
          applyUrl: 'https://jobs.beta.com/apply/2',
        },
        {
          id: 'linkedin:3',
          title: 'Product Lead',
          company: 'Gamma',
          location: 'Yerevan, Armenia',
          source: 'linkedin',
          score: '80',
          applyUrl: 'https://www.linkedin.com/jobs/view/3',
        },
      ],
    });
  });
});

describe('digest issue links', () => {
  const jobs = [
    {
      title: 'Product Owner',
      company: 'Acme',
      location: 'Yerevan, Armenia',
      source: 'linkedin',
      score: '80',
      canvaUrl: 'https://www.canva.com/design/DAHca5DOWpc/edit',
      applyUrl: 'https://www.linkedin.com/jobs/view/1',
    },
    { title: 'Product Lead', company: 'Gamma', location: 'Remote', source: 'himalayas', score: '70' },
  ];

  it('lists the Canva CV and the job apply URL on every row', () => {
    assert.equal(
      renderIssueTable(jobs),
      [
        '| # | Fit | Role | Company | Location | Source | CV | Apply |',
        '| - | --- | ---- | ------- | -------- | ------ | -- | ----- |',
        '| 1 | 80% | Product Owner | Acme | Yerevan, Armenia | linkedin | [Canva CV](https://www.canva.com/design/DAHca5DOWpc/edit) | [Apply](https://www.linkedin.com/jobs/view/1) |',
        '| 2 | 70% | Product Lead | Gamma | Remote | himalayas | missing | missing |',
      ].join('\n'),
    );
  });

  it('parses those links back when a same-day issue is edited', () => {
    assert.deepEqual(parseEmailedJobs(renderIssueTable(jobs)), jobs);
  });

  it('still parses an issue from before the CV and Apply columns', () => {
    const old = [
      '| # | Fit | Role | Company | Location | Source |',
      '| - | --- | ---- | ------- | -------- | ------ |',
      '| 1 | 71% | Product Manager | ai71 | Abu Dhabi | linkedin |',
    ].join('\n');
    assert.deepEqual(parseEmailedJobs(old), [
      { title: 'Product Manager', company: 'ai71', score: '71', location: 'Abu Dhabi', source: 'linkedin' },
    ]);
  });
});
