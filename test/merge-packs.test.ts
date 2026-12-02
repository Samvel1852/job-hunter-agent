import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mergeApplicationPacks, type ApplicationPack } from '../bot/lib/store.js';

function pack(id: string, score: number, savedAt: string, date = '2026-12-01'): ApplicationPack {
  return {
    date,
    savedAt,
    job: {
      id,
      source: 'linkedin',
      title: `Role ${id}`,
      company: 'Acme',
      location: 'Remote',
      region: 'eu',
      url: `https://www.linkedin.com/jobs/view/${id.split(':')[1] ?? '1'}`,
    },
    fitScore: score,
    fitReasons: ['fits'],
    gaps: [],
    headline: 'Product Manager',
    summary: 'Summary with enough characters to satisfy validations and imports comfortably for automated tests.',
    cvMarkdown: '# Samvel Demirtshyan\n\n'.padEnd(420, 'x'),
    coverLetter:
      'Dear Hiring Team,\n\nParagraph one.\n\nParagraph two.\n\nParagraph three.\n\nBest regards,\nSamvel Demirtshyan',
    canvaUrl: 'https://www.canva.com/design/DAHcbK15u6k/edit',
  };
}

describe('mergeApplicationPacks', () => {
  it('keeps every job id across multiple runs on the same date', () => {
    const morning = [pack('linkedin:4496392538', 54, '2026-12-01T00:31:06.000Z')];
    const evening = [
      pack('linkedin:4494831755', 88, '2026-12-01T19:09:10.000Z'),
      pack('linkedin:4496567242', 70, '2026-12-01T19:09:10.000Z'),
    ];
    const merged = mergeApplicationPacks(morning, evening).sort((a, b) => a.job.id.localeCompare(b.job.id));
    assert.deepEqual(
      merged.map((item) => item.job.id),
      ['linkedin:4494831755', 'linkedin:4496392538', 'linkedin:4496567242'],
    );
  });

  it('prefers the newer savedAt when the same job id appears twice', () => {
    const older = pack('linkedin:1', 40, '2026-12-01T10:00:00.000Z');
    const newer = { ...pack('linkedin:1', 92, '2026-12-01T22:00:00.000Z'), headline: 'Product Owner' };
    assert.deepEqual(mergeApplicationPacks([older], [newer]), [newer]);
  });
});