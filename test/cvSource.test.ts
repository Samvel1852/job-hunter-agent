import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CANDIDATE } from '../bot/lib/config.js';
import {
  baseCvRecord,
  contentRevision,
  isFromOtherDesign,
  isStaleContent,
  readImportedBaseCv,
  resolveBaseCv,
} from '../bot/lib/cvSource.js';

describe('master CV source', () => {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  it('points at the one-column master design', () => {
    assert.equal(CANDIDATE.canvaDesignId, 'DAHcT4n9dGU');
    assert.equal(CANDIDATE.canvaDesignUrl, 'https://www.canva.com/design/DAHcT4n9dGU/TWYVzqQKXQ44lBt2cbedkg/edit');
  });

  it('invalidates a copy cached today from the previous master', () => {
    const stored = {
      markdown: '# Samvel Demirtshyan\n\nOld master without Wind Forecast.',
      source: 'canva',
      updatedAt: now.toISOString(),
      canvaDesignId: 'DAHaQ8hNl3g',
    };
    assert.equal(isFromOtherDesign(stored), true);
    const result = resolveBaseCv(stored);
    assert.equal(result.status, 'missing');
    assert.equal(result.canvaDesignId, 'DAHcT4n9dGU');
    assert.match(result.canvaDesignUrl, /DAHcT4n9dGU/);
  });

  it('invalidates a cached copy that does not name its design', () => {
    const stored = { markdown: '# Samvel Demirtshyan\n\nUnknown source.', source: 'canva', updatedAt: now.toISOString() };
    assert.equal(isFromOtherDesign(stored), true);
    assert.equal(resolveBaseCv(stored).status, 'missing');
  });

  it('asks for a fresh Canva read when the current design was not refreshed today', () => {
    const result = resolveBaseCv({
      markdown: '# Samvel Demirtshyan\n\nYesterday copy.',
      source: 'canva',
      updatedAt: yesterday.toISOString(),
      canvaDesignId: CANDIDATE.canvaDesignId,
    });
    assert.equal(result.status, 'missing');
  });

  it('reuses the CV only after it was imported from the current master today', () => {
    const markdown = '# Samvel Demirtshyan\n\nCurrent layout.';
    const result = resolveBaseCv(
      {
        markdown,
        source: 'canva',
        updatedAt: now.toISOString(),
        canvaDesignId: CANDIDATE.canvaDesignId,
      },
      now,
      markdown,
    );
    assert.equal(result.status, 'ok');
    if (result.status === 'ok') {
      assert.match(result.markdown, /Current layout/);
      assert.equal(result.contentRevision, contentRevision(markdown));
    }
  });

  it('discards a same-design cache when its content revision is not the imported file', () => {
    const imported = '# Samvel Demirtshyan\n\nLive master with Wind Forecast.';
    const stored = {
      markdown: '# Samvel Demirtshyan\n\nCached copy from before the in-place edit.',
      source: 'canva',
      updatedAt: now.toISOString(),
      canvaDesignId: CANDIDATE.canvaDesignId,
    };
    assert.equal(isStaleContent(stored, imported), true);
    const result = resolveBaseCv(stored, now, imported);
    assert.equal(result.status, 'ok');
    if (result.status === 'ok') {
      assert.equal(result.markdown, imported);
      assert.equal(result.contentRevision, contentRevision(imported));
      assert.equal(result.canvaDesignId, 'DAHcT4n9dGU');
    }
  });

  it('rejects a different design id instead of serving the imported file', () => {
    const imported = '# Samvel Demirtshyan\n\nLive master with Wind Forecast.';
    const stored = {
      markdown: imported,
      source: 'canva',
      updatedAt: now.toISOString(),
      canvaDesignId: 'DAHaQ8hNl3g',
    };
    assert.equal(isFromOtherDesign(stored), true);
    assert.equal(isStaleContent(stored, imported), false);
    const result = resolveBaseCv(stored, now, imported);
    assert.equal(result.status, 'missing');
    assert.equal('markdown' in result, false);
    assert.equal(result.canvaDesignId, 'DAHcT4n9dGU');
  });

  it('imports the live master, including both apps and without the removed sections', async () => {
    const markdown = await readImportedBaseCv();
    assert.ok(markdown);
    assert.match(markdown, /Aviation Weather/);
    assert.match(markdown, /Wind Forecast/);
    assert.match(markdown, /Node\.js\/NestJS/);
    assert.match(markdown, /### Optimax Dev — Technical Product Manager — Feb 2026 – Present/);
    assert.match(markdown, /Delivered 15\+ production features with end-to-end ownership/);
    assert.match(markdown, /micro-frontend architecture across 4 independent modules/);
    assert.doesNotMatch(markdown, /Optimax Dev — Frontend Engineer/);
    assert.doesNotMatch(markdown, /Optimax Dev — Software Engineer \(Product & Growth\)/);
    assert.doesNotMatch(markdown, /Optimax Dev — Product Manager/);
    assert.doesNotMatch(markdown, /glasses sales/);
    assert.doesNotMatch(markdown, /## Soft Skills/);
    assert.doesNotMatch(markdown, /· NestJS ·/);
    assert.doesNotMatch(markdown, /· Requirements ·/);
  });

  it('stores a Canva import only when it names the master design', () => {
    const markdown = '# Samvel Demirtshyan';
    assert.throws(() => baseCvRecord({ markdown, source: 'canva', canvaDesignId: 'DAHaQ8hNl3g' }), /DAHcT4n9dGU/);
    assert.throws(() => baseCvRecord({ markdown, source: 'canva' }), /DAHcT4n9dGU/);
    assert.deepEqual(baseCvRecord({ markdown, source: 'canva', canvaDesignId: 'DAHcT4n9dGU' }, now), {
      markdown,
      source: 'canva',
      updatedAt: now.toISOString(),
      canvaDesignId: 'DAHcT4n9dGU',
      contentRevision: contentRevision(markdown),
    });
  });
});
