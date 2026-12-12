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

## Audit (reviewer, 2026-12-12, on e4902fcb; copied by the lead from the reviewer's reply)

0 critical, 1 high, 7 medium, 9 low. axe: 222 runs (37 pages × 1440/768/375 × light/dark), 0 violations; extra screens (form errors, quote steps, menus, dialogs) 0. Lighthouse mobile: Accessibility, Best Practices, SEO 100 on every indexable page (local); Performance passed CI's ≥ 95 assertion (run 48955460752; local Performance trace failed with NO_NAVSTART). FCP/LCP 0.86–1.51 s, pages 74–77 KB. Passed: width sweep 320–1920 (40 px steps + breakpoint edges, no scroll or clipping), targets, keyboard and focus (17 templates), menus, theme, currency, cookie dialog, headings and landmarks, images, external links, canonicals, titles, descriptions, sitemap, console. Evidence: `.logs/site-10/` (results/*.json, screenshots).

| # | Sev | Where | Finding | Fix |
|---|---|---|---|---|
| W-01 | high | all pages, print | No `@media print`: the dark theme prints near-blank; CTA band and footer print mist on white; nav, Menu, theme and currency switches print | Print layer in `global.css` (paper = light tokens), plain footer and `CTABand` in print, hide header controls and CTAs, `break-inside: avoid` on cards, rows, FAQ; check with `page.pdf()` both themes |
| W-02 | medium | card and step titles | `.t-h4` lacks `text-wrap: balance` (`global.css:233-237`): "MVP and SaaS / Development", "2-week sprints with / demos", "Interviews and data / samples", "Launch and look after / it." | `text-wrap: balance` on `.t-h4` |
| W-03 | medium | lists, tables, dl | No `text-wrap: pretty` on `li, dt, dd, th, td`: lone last words on privacy, cookies, accessibility, security, care-plan rows, pricing; hyphen splits "e- / way", "East- / coast" | `li, dt, dd, th, td, figcaption, label { text-wrap: pretty }`; CopyText keeps "e-way", "e-invoicing", "East-coast" unbroken |
| W-04 | medium | hero h1 | Home "Build it right. / Automate the / rest." at 480; dev-subscription h1 orphan at 600–640 | Each home sentence its own balanced block; re-check service heroes after W-02 |
| W-05 | medium | CLS | `/delivery-policy` CLS 0.113 (> 0.1) when Archivo swaps; priced pages shift when `archivo-rupee.woff2` loads late (0.050, 0.024) | Preload the rupee subset on ₹ pages or fold ₹ into the Latin subset; tune the fallback's size-adjust and ascent |
| W-06 | medium | text spacing 1.4.12, 320 px | `/refund-policy` h1 "cancellations" overflows | `overflow-wrap: break-word` and `hyphens: auto` on display sizes and `.t-h2` |
| W-07 | medium | legal tables, 320–375 | `/privacy` and `/cookies` tables scroll sideways and cut words | Stacked rows with labels below 48rem (docs/06 §5.2) |
| W-08 | low | form spinner | Infinite rotation under reduced motion (`forms.css:358-361`) | Static busy state under reduce |
| W-09 | low | 9 pages | Arrow icons read "right arrow" (`CopyText.astro:133`) | Hidden words: owner chose "to" and "with" |
| W-10 | low | logo | Both header logos and the footer logo always download | One `<picture>` or inline SVG; footer `loading="lazy"` |
| W-11 | low | header 768–1279 | Differs from docs/06 §4.2 | Owner: keep today's header; update docs/06 |
| W-12 | low | footer | "Cookie settings" is a link that opens a dialog | `role="button"` when enhanced, or a button with a no-JS link |
| W-13 | low | robots.txt | Two `User-agent: *` groups (Cloudflare's managed block + ours) | None in code; note for the owner's Cloudflare review |
| W-14 | low | JSON-LD | `areaServed` "International" vs "Worldwide"; breadcrumbs lack Home; no `Person` on /about | "Worldwide" in both; Home at position 1; optional `Person` |
| W-15 | medium | `/blog` | Empty, indexed dead end | Owner: noindex, out of sitemap and footer until the first post |
| W-16 | low | forms | One generic failure line; address not a link (`scripts/forms.ts:459`) | Owner approved a network line; address as `mailto:` in both |
| W-17 | low | titles | Mixed suffixes; thanks title ends with "."; 404 and thanks have no description | Owner: "| TecHaust" except home; "Thanks, we've got it | TecHaust"; noindex pages keep no description |

footer-compact (`origin/design/footer-compact-build`, 6b139b97 layout B + 53b06e54 WIP), from its diff: print only half done (CTABand, header controls); the hidden `logo__paper` image still downloads on every page; the WIP has no tests, build, lint or review; footer orphans fixed only inside the footer.

Not verified: local Lighthouse Performance, real Windows High Contrast, NVDA, INP, every hover state, the cookie banner (off without a GA4 id), footer-compact rendered, the brand-outline commit cb074fea.

## Owner's answers (2026-12-12)

- Blog: noindex, out of the sitemap and footer until the first post.
- Arrows: screen readers hear "to" (→) and "with" (↔).
- Forms: new line "We couldn't reach our server. Check your connection and try again, or email contact@techaust.com." for a network failure; the address is a link in both lines.
- Titles: "| TecHaust" everywhere except home; "Thanks, we've got it | TecHaust".
- Header 768–1279 px: keep today's; docs/06 updated to match.
- Blog and RSS description: "from TecHaust" in place of "from the TecHaust team".
- Lead: Q5 (the no-analytics "You can delete cookies in your browser.") is recorded in 07-A as the approved tail of 07-A's text; og:image:alt = each page's own title; areaServed "Worldwide".
