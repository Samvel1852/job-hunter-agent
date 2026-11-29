import { CANDIDATE } from './config.js';
import type { BaseCv } from './store.js';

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

/** A cached copy read from any design other than the configured master can never be served. */
export function isFromOtherDesign(stored: BaseCv | undefined): boolean {
  return Boolean(stored) && stored?.canvaDesignId !== CANDIDATE.canvaDesignId;
}

export function isCurrentBaseCv(stored: BaseCv | undefined, now = new Date()): stored is BaseCv {
  if (!stored?.markdown || isFromOtherDesign(stored)) return false;
  return Boolean(stored.updatedAt) && yerevanDate(stored.updatedAt) === yerevanDate(now);
}

export function resolveBaseCv(stored: BaseCv | undefined, now = new Date()) {
  if (isCurrentBaseCv(stored, now)) {
    return {
      status: 'ok' as const,
      markdown: stored.markdown,
      source: stored.source,
      updatedAt: stored.updatedAt,
      canvaDesignId: CANDIDATE.canvaDesignId,
      canvaDesignUrl: CANDIDATE.canvaDesignUrl,
    };
  }
  return {
    status: 'missing' as const,
    reason:
      'Read the current master CV from canvaDesignUrl and store it with save_base_cv (pass canvaDesignId). For daily runs, refresh from Canva on the same day before tailoring.',
    canvaDesignId: CANDIDATE.canvaDesignId,
    canvaDesignUrl: CANDIDATE.canvaDesignUrl,
  };
}

/** Builds the kv record. A Canva import must name the design it was read from, and it must be the master. */
export function baseCvRecord(
  input: { markdown: string; source: 'canva' | 'pdf' | 'manual'; canvaDesignId?: string },
  now = new Date(),
): BaseCv {
  const updatedAt = now.toISOString();
  if (input.source !== 'canva') {
    return { markdown: input.markdown, source: input.source, updatedAt };
  }
  if (input.canvaDesignId !== CANDIDATE.canvaDesignId) {
    throw new Error(
      `Canva import must come from the master design ${CANDIDATE.canvaDesignId} (${CANDIDATE.canvaDesignUrl}), got ${input.canvaDesignId ?? 'none'}.`,
    );
  }
  return { markdown: input.markdown, source: input.source, updatedAt, canvaDesignId: input.canvaDesignId };
}
