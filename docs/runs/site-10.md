# Run: site-10, the whole website at 10/10 on every aspect

Status: brief written; waits for `footer-compact` (footer and Contact) to merge.

**Owner (2026-12-12):** "make Home page and about page and all the pages 10/10 on every aspects, so the whole website has to be 10/10 on every aspects." Earlier the same day the owner set the same bar for the footer and the Contact page, which [footer-compact](footer-compact.md) covers. This task covers every other built page of `apps/web`.

Tier C (pages built from existing parts). No data, API, form-contract, price or legal-rule changes. Copy comes only from docs/07; missing or weak text goes to the owner as one page of numbered lines with recommendations, and is never invented.

## Pages (37 built; footer and Contact excluded here)

| Batch | Template | Pages |
|---|---|---|
| 1 | Home, About | `/`, `/about` |
| 2 | Service page (one `ServicePage` template) | `/services` and the 14 `/services/*` |
| 3 | Industries | `/industries` and the 3 `/industries/*` |
| 4 | Company and proof | `/how-we-work`, `/how-we-build-ai`, `/pricing`, `/work`, `/blog`, `/get-a-quote`, `/thanks`, `/404` |
| 5 | Legal and policy | `/privacy`, `/terms`, `/cookies`, `/refund-policy`, `/delivery-policy`, `/security`, `/accessibility` |

The header, the cookie banner and the currency switch are shared by all pages, and are checked once in batch 1.

## Order

1. **Audit:** a reviewer sweeps every page live, with no code changes, and gives findings numbered per page and per template. Severity uses the scale below. Each finding has a screenshot. One browser agent runs on this PC at a time, so this starts only after footer-compact's designer and reviewer have finished.
2. **Owner:** the lead brings every copy question from the audit as one page (numbered lines, recommendation first).
3. **Fix:** the designer fixes the pages batch by batch, on one branch from `origin/main` after footer-compact. Template-level fixes come first, so one fix carries to every page that uses that template.
4. **Re-check:** a reviewer checks each batch, and a second review follows any critical or high finding. There is one PR per batch, or a single PR if everything is small.

## The 10/10 checklist (every page, both themes)

- **Layout:**
  - Check every width from 320 to 1920 px in 40 px steps, plus the edges of each breakpoint.
  - No cramped or ragged columns, no orphan words, no awkward wraps, no horizontal scroll.
  - Spacing comes only from the token scale, on one grid. Headings and body text share a vertical rhythm.
- **Type and colour:**
  - Only the type tokens are used. Body text is at least 16 px; meta text at least 12 px.
  - Contrast meets AA in both themes. The in-app theme wins over the OS theme.
  - Long words and numbers don't overflow their boxes.
- **Interaction:**
  - Hover, focus-visible and active states exist on every control and are visible on every surface.
  - Targets are at least 44 px where docs/06 asks for it, and at least 24 px everywhere else.
  - The Tab order is logical, the skip link works, and nothing traps focus. Reduced motion is respected.
- **Robustness:**
  - 200 % zoom and 320 px reflow work.
  - Windows forced-colours mode works.
  - WCAG 1.4.12 text spacing holds.
  - The page prints sensibly.
  - No layout shift on load (fonts, images, Turnstile).
  - Images have width and height, alt text, and the right loading attribute.
- **Accessibility:**
  - axe reports 0 violations at 1440, 768 and 375 px in both themes.
  - Each page has one h1 and a logical heading and landmark order.
  - Links have accessible names. External links follow the `ExternalLink` rules.
- **Content:**
  - All copy is word for word from docs/07. Prices come only from tokens.
  - No "&", no typed arrows, and nothing on the banned-phrase list (07 §1.3).
  - Every meta description is 155 characters or fewer, and every page title is unique.
- **Brand:**
  - The mark follows docs/06 and the theme, and its lockups sit on their baseline.
  - Icons are used in place of arrow characters.
- **Speed:**
  - Lighthouse stays at CI's thresholds or better.
  - No new requests and no inline styles (the CSP hashes still pass).

## Severity

- **critical:** content is broken or missing, an action can't be completed, or an axe violation blocks it.
- **high:** a visible defect at a common width, or a failed AA check.
- **medium:** a visible defect at an edge width or in one theme.
- **low:** polish.

To reach 10/10, every finding gets fixed, unless it is copy waiting for the owner.
