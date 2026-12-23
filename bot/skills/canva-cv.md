---
description: Use when the master CV must be imported from Canva, or to create a tailored Canva copy of the CV for a saved application pack.
---

# Canva CV

The master CV is the Canva design `DAHcT4n9dGU`
(https://www.canva.com/design/DAHcT4n9dGU/TWYVzqQKXQ44lBt2cbedkg/edit), a one-column layout
that runs onto a second page. Canva tools come from
the Cursor account connector and are advertised by name (they usually contain `design`,
`editing` or `export`). If no Canva tools are available, say so and fall back to the Markdown CV.

## Import the master CV

1. Fetch this design by its URL. This is the only master. Do not open another CV design.
2. Rebuild it as Markdown in the design's order: `# Name`, headline line, contact line with
   the Telegram, GitHub and LinkedIn links, then `##` sections (Professional Summary,
   Products I Managed, Experience, Education, Product & Technical Skills, Languages) with
   `-` bullets. Keep every fact, number and link exactly as written, except Optimax Dev:
   that role is locked (see below) even if this design still shows Frontend Engineer,
   Product Manager, or Software Engineer (Product & Growth). Do not add a Soft Skills
   section or a skill chip that is not on the design. `cv/base-cv.md` is the reference shape.
3. Call `save_base_cv` with `source: "canva"` and `canvaDesignId: "DAHcT4n9dGU"`. The
   host replaces the Optimax block with the locked text if the import still has the old
   title.

## Tailored copy for one pack

Never edit the master design in place.

1. Create a copy of design `DAHcT4n9dGU` named `CV - <Company> - <Job title>`. If the
   connector cannot copy designs, skip Canva tailoring for this run and leave `canvaUrl` empty.
2. Read the full job posting first. In the copy you may change text only in these places:
   the headline (line under the name), the professional summary paragraph, the skill chips,
   the wording or emphasis of existing experience bullets on roles other than Optimax Dev
   (same employers, titles, dates, and metrics as the master — reword only), and the Optimax
   Dev block which you must set to the locked text below if the copied master still shows
   Frontend Engineer, Product Manager, or Software Engineer (Product & Growth). Do not
   change layout, section order, icons, links, fonts, alignments, the 0.6 cm gaps, or
   page count; chip width may change only to fit the label as below. Never add a page.
   Never edit employers,
   dates, job titles (except Optimax Dev as locked), degrees, certifications, or invent metrics.
   - Headline: exactly `Technical Product Manager` or `Technical Product Owner` for technical
     roles, or `Product Manager` or `Product Owner` for non-technical roles. Pick Manager or
     Owner to match the posting title. No other words.
   - Professional summary: no longer than the master summary (at most 373 characters and
     45 words). Reword toward the role using only master-CV facts. If the new text would
     grow the box or push the `PRODUCTS I MANAGED` section, shorten it or cancel.
   - Skill chips: reorder or rephrase chip labels using skills already on the master CV; do
     not add chips that are not on the master. After label changes, apply the skill chip layout:
     text box width equals ink width (no right slack inside the box); pill is label plus 16 px
     padding left and right, 20 px height, one line; pack pills left to right across the skills
     content width with 8 px gaps; last row stays left-aligned; shrink the skills section height
     to the last row plus 0.6 cm below it.
   - Experience bullets: emphasize responsibilities that match the posting on roles other
     than Optimax Dev; keep every fact truthful and do not add new bullets.
   - **Locked Optimax Dev** (required on every copy, including when the master design still
     shows Frontend Engineer, Product Manager, or Software Engineer (Product & Growth)).
     Title, company, dates, and bullets stay exactly:
     `Technical Product Manager · Optimax Dev`
     `Feb 2026 – Present`
     `- Delivered 15+ production features with end-to-end ownership.`
     `- Contributed to a micro-frontend architecture across 4 independent modules.`
     Never write Frontend Engineer, Software Engineer (Product & Growth), or Product Manager
     for Optimax Dev. Do not rephrase those two bullets. Do not add Optimax bullets. The CV
     headline may still be Technical Product Manager. Tailoring may emphasize other roles only.
     Do not edit master `DAHcT4n9dGU` in place; correct this block on the copy.
   Commit the edit transaction only when the preview matches the master layout apart from
   those tailored texts. Cancel if any step fails, anything moves, or a second page appears.
3. Export the copy as PDF when the connector supports it.
4. Re-save the pack with `save_application` (same job and content) adding `canvaUrl` set to the
   copy's edit URL, `https://www.canva.com/design/<copy id>/edit`. Never the master id, and never
   an export or download URL.
