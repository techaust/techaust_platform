# The Jaipur office, the team list and the founder's headshot

Status: merged (#251)
Tier: C
Usage: reviewer claude-opus-5-6/high: 5-h window 18 % at its start (just before a reset), weekly 10 %

## Brief
Owner, 2026-12-25 (13, the rows of that day). **PRD:** WEB-ABOUT, WEB-G-16, WEB-G-18; docs/07 §2.2, §5.7, §5.8; docs/06 §4.3, §1.5.
- About: the team list (`about.members`: small photo, name, role), Anuj Soni as COO and Head of Jaipur; the founder's new headshot; the reworded team text and bio sentence; "Where we are" with both offices.
- Contact and footer: Headquarters (Balurghat) and Branch office (Jaipur), one format, from `site.offices` and `addressLines`.
- Print: one business card per person (`CARDS`).
- **Out of scope:** the legal pages, invoices and structured data stay at Balurghat (`POSTAL_ADDRESS`, `site.locality`).

## Lead's report
Built by the lead (small, tightly coupled). `frontend-design` loaded. Three team layouts were compared (portrait beside the name, portrait above it, ruled rows); the first was kept. Checked at 320 to 1280 px, light and dark, with axe: no overflow, no violations. Photos: both were edited in ChatGPT from the people's own photos; the founder's face and hair are the earlier headshot's own pixels.

## Review
Reviewer, 2026-12-25: **APPROVE**, no critical or high findings. Two medium: the record of what was agreed for the card (row corrected to the owner's words; the owner chose to include the card) and one record question kept with the owner. Three low (a stale comment in `contact.astro`, repeated words and the order in 07, the PR number here): fixed. Visual review at 320 to 1280 px in both themes: no visible defects; both photos carry no metadata.

Not verified there: 1920 px, axe and a Tab pass (axe was run by the lead at four widths; no interactive element was added).

## Open
- The Pricing page's payment-methods line against L9 (live payments): for the owner.

## Integration
- Merged 2026-12-25 as a0111f7b (#251); staging deployed with every health check green; live the same day (production run 51789330033, approved by the owner in GitHub).
- Checked on techaust.com after the deploy: About (the team list, both photos), Contact (both addresses) and the footer show the new content; no console errors; the four health addresses answer.
- Not checked: 1920 px, and a real phone.

## Handover
Done. The next website work is the first case study, which waits for the owner's answers.
