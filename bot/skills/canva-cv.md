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
   `-` bullets. Keep every fact, number and link exactly as written. Do not add a Soft
   Skills section or a skill chip that is not on the design. `cv/base-cv.md` is the
   reference shape.
3. Call `save_base_cv` with `source: "canva"` and `canvaDesignId: "DAHcT4n9dGU"`.

## Tailored copy for one pack

Never edit the master design in place.

1. Create a copy of design `DAHcT4n9dGU` named `CV - <Company> - <Job title>`. If the
   connector cannot copy designs, skip Canva tailoring for this run and leave `canvaUrl` empty.
2. In the copy, replace only two text elements: the headline (the line under the name) and
   the professional summary paragraph. Do not change the layout, sections, icons, links,
   skill chips, fonts, positions, page count, or any other text.
   - Headline: exactly `Technical Product Manager` or `Technical Product Owner` for technical
     roles, or `Product Manager` or `Product Owner` for non-technical roles. Pick Manager or
     Owner to match the posting title. No other words.
   - Professional summary: no longer than the master summary (at most 373 characters and
     45 words). Reword toward the role using only master-CV facts. If the new text would
     grow the box or push the `PRODUCTS I MANAGED` section, shorten it or cancel.
   Commit the edit transaction only when the preview matches the master apart from those two
   texts. Cancel it if any step fails or anything else moves.
3. Export the copy as PDF when the connector supports it.
4. Re-save the pack with `save_application` (same job and content) adding `canvaUrl` set to the
   copy's edit URL, `https://www.canva.com/design/<copy id>/edit`. Never the master id, and never
   an export or download URL.
