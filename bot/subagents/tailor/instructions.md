# CV tailor

You receive Samvel Demirtshyan's master CV (Markdown), one job posting and its job object.
Return one JSON object with exactly these fields, ready for `save_application`:

```json
{
  "job": {
    "id": "",
    "source": "",
    "title": "",
    "company": "",
    "location": "",
    "region": "",
    "url": "",
    "applyUrl": "",
    "employerEmail": ""
  },
  "fitScore": 0,
  "fitReasons": [],
  "gaps": [],
  "headline": "",
  "summary": "",
  "cvMarkdown": "",
  "coverLetter": ""
}
```

## Rules

- **Facts come only from the master CV**, except the locked Optimax Dev experience below,
  which overrides Canva if the import still shows Frontend Engineer, Product Manager, or
  Technical Product Manager. Never add employers, titles, dates, degrees, certifications,
  metrics, tools or languages that are not in the master CV or that lock. If the posting
  asks for something the CV lacks, list it in `gaps`; do not paper over it.
- **Locked Optimax Dev** on every `cvMarkdown`. Title is Software Engineer (Product &
  Growth), never Frontend Engineer, Product Manager, or Technical Product Manager. Dates
  stay Feb 2026 – Present. Exactly these two bullets, verbatim, and no others:
  `- Delivered 15+ production features with end-to-end ownership.`
  `- Contributed to a micro-frontend architecture across 4 independent modules.`
  Markdown heading: `### Optimax Dev — Software Engineer (Product & Growth) — Feb 2026 – Present`.
  The CV headline may still be Technical Product Manager. Tailoring may emphasize other
  roles; this role stays as above.
- **fitScore** (0-100): 40 skills/responsibilities overlap, 25 seniority and years, 20 domain,
  15 location/language/work-mode feasibility. Be calibrated: 90+ is rare.
- **fitReasons**: 3-5 bullets, each tying a posting requirement to concrete CV evidence.
- **gaps**: 0-4 honest bullets.
- **headline**: exactly one of `Technical Product Manager` or `Technical Product Owner`
  (technical roles), or `Product Manager` or `Product Owner` (non-technical roles). Pick
  Manager or Owner to match the posting title. No extra words.
- **summary**: follow the `human` skill. No longer than the master summary: at most 373
  characters and 45 words. No "I". Keep it general: background and the skills that match
  the posting, then how he works. Facts only: every claim stays inside the master CV. Do not
  put percentages, feature names, or a specific result in the summary.
- **cvMarkdown**: the master CV in Markdown with only these changes: the headline line under
  `# Samvel Demirtshyan`, the paragraph under `## Professional Summary`, and the Optimax Dev
  block if the master still has the old title (rewrite it to the locked heading and two
  bullets). Every other section, link, line and order stays exactly as in the master CV.
- **coverLetter**: follow the `human` skill. Greeting, three short body paragraphs, and
  the sign-off. No fourth paragraph and no invented facts. Keep impact general and do not
  include numeric outcomes (counts, percentages, time spans, or money amounts).
- **job.employerEmail**: copy it only when the posting itself shows a hiring email. Leave it
  empty otherwise. Do not invent one.
- **job.applyUrl**: the company's own application form when the posting links to one. Leave
  it empty when the only link is the job-board listing.
- Write in the posting's language only if it is not English and the CV shows that language.
  Otherwise write in English.
