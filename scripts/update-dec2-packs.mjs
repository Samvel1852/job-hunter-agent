#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { MASTER_SUMMARY } from '../bot/lib/tailoring.js';
import { parseReviewPageToApplicationPacks, defaultCvMarkdown } from '../bot/lib/packImport.js';
import { writePersistedPack } from '../bot/lib/store.js';

const CANVA = {
  'linkedin:4455221353': 'https://www.canva.com/design/DAHcnMal2PU/edit',
  'linkedin:4497216375': 'https://www.canva.com/design/DAHcnAl_4Q4/edit',
  'linkedin:4497608765': 'https://www.canva.com/design/DAHcnD3gYS4/edit',
  'linkedin:4495297631': 'https://www.canva.com/design/DAHcnOqtpWE/edit',
  'linkedin:4469588420': 'https://www.canva.com/design/DAHcnIoi8P0/edit',
  'linkedin:4495155861': 'https://www.canva.com/design/DAHcnA96I1U/edit',
  'linkedin:4496633554': 'https://www.canva.com/design/DAHcnMthRNE/edit',
};

const SUMMARY = {
  'linkedin:4455221353':
    'Product Manager with a software engineering background and experience building digital products from discovery to launch. Skilled in product strategy, onboarding and trial journeys, product analytics, experimentation, and cross-functional delivery. Customer-focused and analytical, with a strong interest in self-service adoption, conversion, and retention.',
  'linkedin:4497216375':
    'Technical Product Manager with a software engineering background and experience shipping platform products from discovery to launch. Skilled in product strategy, requirements definition, APIs, analytics, and cross-functional delivery with engineering. Customer-focused and analytical, with a strong interest in reliable platform experiences and operational scale.',
  'linkedin:4497608765':
    'Product Manager with a software engineering background and experience building regulated, data-heavy products. Skilled in product strategy, requirements definition, workflow design, analytics, and cross-functional delivery. Customer-focused and analytical, with a strong interest in risk controls, operational efficiency, and trustworthy user journeys.',
  'linkedin:4495297631':
    'Product Manager with a software engineering background and experience shipping consumer and platform products. Skilled in product strategy, roadmaps, requirements definition, analytics, and cross-functional delivery. Customer-focused and analytical, with a strong interest in trading workflows, reliability, and user trust in complex products.',
  'linkedin:4469588420':
    'Product Manager with a software engineering background and experience building engaging digital products. Skilled in product strategy, user research, roadmaps, experimentation, analytics, and cross-functional delivery. Customer-focused and analytical, with a strong interest in retention, conversion, and high-stakes user journeys.',
  'linkedin:4495155861':
    'Product Manager with a software engineering background and experience coordinating complex delivery across teams. Skilled in product strategy, operations-aware roadmaps, stakeholder management, requirements definition, and analytics. Customer-focused and analytical, with a strong interest in supply, fulfillment, and network efficiency.',
  'linkedin:4496633554':
    'Product Manager with a software engineering background and experience building regulated, workflow-heavy products. Skilled in product strategy, requirements definition, stakeholder management, analytics, and cross-functional delivery. Customer-focused and analytical, with a strong interest in payments journeys, controls, and reliable execution.',
};

const HEADLINE = {
  'linkedin:4497216375': 'Technical Product Manager',
};

const html = await readFile('review/2026-12-02.html', 'utf8');
const cv = await defaultCvMarkdown();
const packs = parseReviewPageToApplicationPacks(html, '2026-12-02', cv);
for (const pack of packs) {
  const id = pack.job.id;
  const summary = SUMMARY[id] ?? pack.summary;
  const headline = HEADLINE[id] ?? pack.headline;
  const canvaUrl = CANVA[id];
  const cvMarkdown = cv
    .replace(/^Technical Product Manager$/m, headline)
    .replace(MASTER_SUMMARY, summary);
  const next = {
    ...pack,
    headline,
    summary,
    cvMarkdown,
    canvaUrl,
    savedAt: new Date().toISOString(),
  };
  await writePersistedPack(next);
  console.log(id, canvaUrl);
}