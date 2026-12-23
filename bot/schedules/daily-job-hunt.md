---
cron: '0 19 * * *'
---

Run today's job hunt (23:00 Yerevan time). Follow the "Daily run" workflow in your instructions
end to end: refresh and load the latest version of Canva master `DAHcT4n9dGU` before tailoring, search every source and region, pick the 15 best-fit roles that
were never delivered before, save a tailored application pack for each, then publish the digest.
Never include a role already in `state/delivered.json`, even when the title or job-board id
differs slightly. Skip every RemoteOK listing that does not state a hiring email. Applying
on RemoteOK itself requires a paid account, so those roles are not free to apply. If there
are no new roles, stop without emailing the previous table.
On every pack, load the `human` skill and write a human summary plus the short cover letter
from that skill: greeting, three body paragraphs, and the sign-off.
Never use numeric outcomes in cover letters (counts, percentages, time spans, or money amounts);
describe impact in general terms only.
On each Canva copy, read the posting first, then start from the current master design
`DAHcT4n9dGU`. You may change the headline, professional summary, skill chips, and the wording
or emphasis of existing experience bullets on roles other than Optimax Dev. The Optimax Dev
block is locked on every Markdown CV and every Canva copy: title Technical Product Manager
(never Frontend Engineer, Software Engineer (Product & Growth), or Product Manager),
dates Feb 2026 – Present, and exactly
"Delivered 15+ production features with end-to-end ownership." and
"Contributed to a micro-frontend architecture across 4 independent modules." Do not
rephrase those bullets or add Optimax bullets. If the Canva master still shows Frontend
Engineer, Product Manager, or Software Engineer (Product & Growth) for Optimax, correct
the copy only.
The CV headline is exactly "Technical Product Manager" or "Technical Product Owner" for
technical roles, or "Product Manager" or "Product Owner" for non-technical roles, matching
Manager or Owner to the posting title. The summary is no longer than the master summary.
Never edit the master design in place. Every role gets its own Canva copy.

Skill chips on each copy: text box width matches ink width; pill is label plus 16 px horizontal
padding, 20 px height, one line; pack left to right with 8 px gaps across the content width;
last row left-aligned; shrink the skills section to the last row plus 0.6 cm. Do not change
other layout, page count, or invent CV facts.

Save each copy on the pack as `canvaUrl` (`https://www.canva.com/design/<id>/edit`) before
`publish_digest`.

After the digest is published, email that same table to sam.demirtshyan@gmail.com by running
`node scripts/email-digest.mjs` once from this project. It sends at most one email per
calendar day. A second run does not open another issue, even if the role list changed.
If it prints `already-sent`, stop. Commit the same `review/<date>.html` that was just
emailed, plus `state/delivered.json`, and push them to **main** so the htmlpreview URL
matches the email. Never replace that page with a shorter or empty list after the email
(filter infeasible roles before saving packs, not afterwards).
