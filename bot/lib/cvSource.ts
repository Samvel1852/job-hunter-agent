import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANDIDATE } from './config.js';
import type { BaseCv } from './store.js';

const importedBaseCvPath = join(dirname(fileURLToPath(import.meta.url)), '../../cv/base-cv.md');

function yerevanDate(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CANDIDATE.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Identity of an imported CV. Whitespace around the file does not change the revision. */
export function contentRevision(markdown: string): string {
  const normalized = markdown.replace(/\r\n/g, '\n').trim();
  return createHash('sha256').update(normalized).digest('hex');
}

/** The Markdown copy of the current Canva master. Undefined when the file cannot be read. */
export async function readImportedBaseCv(): Promise<string | undefined> {
  try {
    return await readFile(importedBaseCvPath, 'utf8');
  } catch {
    return undefined;
  }
}

/** A cached copy read from any design other than the configured master can never be served. */
export function isFromOtherDesign(stored: BaseCv | undefined): boolean {
  return Boolean(stored) && stored?.canvaDesignId !== CANDIDATE.canvaDesignId;
}

/**
 * Same design id, different text. An in-place Canva edit keeps the design id, so the
 * imported file's revision is what makes a stale host.kv copy unusable.
 */
export function isStaleContent(stored: BaseCv | undefined, importedMarkdown: string | undefined): boolean {
  if (!importedMarkdown || !stored?.markdown || isFromOtherDesign(stored)) return false;
  return contentRevision(stored.markdown) !== contentRevision(importedMarkdown);
}

export function isCurrentBaseCv(stored: BaseCv | undefined, now = new Date()): stored is BaseCv {
  if (!stored?.markdown || isFromOtherDesign(stored)) return false;
  return Boolean(stored.updatedAt) && yerevanDate(stored.updatedAt) === yerevanDate(now);
}

function missingBaseCv() {
  return {
    status: 'missing' as const,
    reason:
      'Read the current master CV from canvaDesignUrl and store it with save_base_cv (pass canvaDesignId). For daily runs, refresh from Canva on the same day before tailoring.',
    canvaDesignId: CANDIDATE.canvaDesignId,
    canvaDesignUrl: CANDIDATE.canvaDesignUrl,
  };
}

function readyBaseCv(markdown: string, source: string, updatedAt: string) {
  return {
    status: 'ok' as const,
    markdown,
    source,
    updatedAt,
    contentRevision: contentRevision(markdown),
    canvaDesignId: CANDIDATE.canvaDesignId,
    canvaDesignUrl: CANDIDATE.canvaDesignUrl,
  };
}

export function resolveBaseCv(stored: BaseCv | undefined, now = new Date(), importedMarkdown?: string) {
  if (isFromOtherDesign(stored)) return missingBaseCv();
  if (isStaleContent(stored, importedMarkdown) && importedMarkdown) {
    return readyBaseCv(importedMarkdown, 'canva', now.toISOString());
  }
  if (isCurrentBaseCv(stored, now)) {
    return readyBaseCv(stored.markdown, stored.source, stored.updatedAt);
  }
  return missingBaseCv();
}

/** Builds the kv record. A Canva import must name the design it was read from, and it must be the master. */
export function baseCvRecord(
  input: { markdown: string; source: 'canva' | 'pdf' | 'manual'; canvaDesignId?: string },
  now = new Date(),
): BaseCv {
  const updatedAt = now.toISOString();
  const revision = contentRevision(input.markdown);
  if (input.source !== 'canva') {
    return { markdown: input.markdown, source: input.source, updatedAt, contentRevision: revision };
  }
  if (input.canvaDesignId !== CANDIDATE.canvaDesignId) {
    throw new Error(
      `Canva import must come from the master design ${CANDIDATE.canvaDesignId} (${CANDIDATE.canvaDesignUrl}), got ${input.canvaDesignId ?? 'none'}.`,
    );
  }
  return {
    markdown: input.markdown,
    source: input.source,
    updatedAt,
    canvaDesignId: input.canvaDesignId,
    contentRevision: revision,
  };
}
