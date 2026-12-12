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

## Fixes (designer, 2026-12-12)

Branch `fix/pc-10-web` (from `origin/design/footer-compact-build`, `origin/main` merged in at d1a18eba). Commits d69fb0b6, 974bc9bc, 9b08c0db, d6d1b12b (and this report's commit). Skills: `frontend-design:frontend-design` (direction held to docs/06: no new type, colour or motif; the fixes are typographic and structural: balanced headings, pretty wrapping, stacked legal tables, a paper print layer), `cloudflare:web-perf` (measured CLS with the fonts held back 1.5 s on slow 4G before changing anything; led to the rupee preload and to the bold-fallback finding below). The Playwright MCP didn't connect (timeout); every check ran from scratch scripts on the repo's `@playwright/test` and `@axe-core/playwright` against the built `dist` served with its `_headers`, so no dev server was started.

### Footer and Contact (footer-compact)

- Fixed: the hidden `logo__paper` image no longer downloads. The lockup is now inline SVG (`Logo.astro` inlines `logo-primary-color.svg` and recolours its two fills with tokens: light ink-900/verdigris-700, dark and on-ink mist/verdigris-300, print back to light, forced colours CanvasText). Images per page before: `logo-primary-color.svg`, `logo-primary-dark.svg`, `logo-symbol-ink.svg`, `favicon.svg`; after: `logo-symbol-ink.svg` (footer mark, CSS) and `favicon.svg`. `test/logo.test.ts` pins the files' fills to the tokens.
- Already done in 6b139b97 and checked: the `/preview/footer-*` pages, `src/preview/footer/*`, their dev-only list entries and BaseLayout's `footer` slot are gone.
- The WIP's print rules (footer and Contact) are kept and completed by the site-wide print layer (W-01).

### Audit items

| # | Result | Before | After |
|---|---|---|---|
| W-01 print | Fixed: `global.css` print layer maps the light tokens under `:root:root` (paper whatever the theme), hides skip link, nav, Menu, theme and currency switches, buttons, actions, consent, form status and FAQ icons; `break-inside: avoid` on rows, steps and cards; headings kept with their text; `<details>` content printed. CTA band prints as a ruled section. | dark theme printed near-blank; band and footer mist on white; controls printed | light and dark print identically (PDF page counts light = dark: home 6, about 4, care-plans 6, pricing 7, contact 3, privacy 9); `.logs/pc-10-web/print-*.png` |
| W-02 `.t-h4` | Fixed: `text-wrap: balance` | "MVP and SaaS / Development" etc. | balanced (screenshots) |
| W-03 lists and tables | Fixed: `text-wrap: pretty` on `li, dt, dd, th, td, figcaption, label`; CopyText keeps short hyphenated words whole (e-way, East-coast, end-to-end) | lone last words, "e- / way" | none seen in the sweep |
| W-04 hero h1 | Fixed: each home sentence is its own balanced block from 30rem; the dev-subscription h1 checked at 600–640 | "Automate the / rest." at 480; orphan at 600–640 | "Automate / the rest." at 480; three even lines at 620 (`home-480-light-hero.png`, `services-dev-subscription-620-light.png`) |
| W-05 CLS | Partly fixed in web: the rupee subset is preloaded on pages that print ₹. The rest needs packages/ui (fenced), see "For the builder". | `/delivery-policy` 0.113 with fonts 1.5 s late | 0 on every measured page with fonts on time (`/delivery-policy`, `/`, `/pricing`, discovery-sprint, care-plans, dev-subscription, refund-policy); with the bold fallback face below, `/delivery-policy` 0.0034, `/refund-policy` 0.0048 |
| W-06 1.4.12 at 320 | Fixed: `overflow-wrap: break-word` on display sizes and `.t-h2` | `/refund-policy` overflow 9 px | 0 on refund-policy, privacy, cookies, delivery-policy, home |
| W-07 legal tables | Fixed: below 48rem each row stacks, every cell prints its column name above its value (muted, weight 600), the header is visually hidden, the table keeps table roles | /privacy 352 and 192 px sideways at 320 (297/137 at 375); /cookies 416 at 320 (361 at 375) | 0 px sideways at 320 and 375 (`privacy-375-*-table.png`, `cookies-375-light-table.png`); desktop table unchanged (`cookies-1280-light-table.png`) |
| W-08 spinner | Fixed: `animation: none` under reduced motion | infinite rotation | static |
| W-09 arrows | Fixed: hidden words "to" (→) and "with" (↔); the dist check now fails on any arrow character, no exemption | "right arrow" | "to" / "with" |
| W-10 logo | Fixed (see Footer and Contact) | 3 logo files per page | inline SVG |
| W-11 header 768–1279 | Kept as built (owner); docs/06 §4.2 updated | docs said partial nav + "More" | docs match |
| W-12 Cookie settings | Fixed: when the dialog exists the link gets `role="button"`, `aria-haspopup="dialog"` and Space activates it; without the dialog (no GA4 id, today) it stays a link to /cookies | link opening a dialog | button semantics |
| W-13 robots.txt | Kept: nothing in code; Cloudflare prepends its managed block. A note for the owner's Cloudflare review | | |
| W-14 JSON-LD | Fixed: `areaServed` India + "Worldwide"; a visible "Home" crumb starts every trail and the BreadcrumbList matches it (home item `https://techaust.com/`). Kept: no `Person` on /about (optional; it adds a schema type to `ALLOWED_TYPES` and states facts about the founder that 07 doesn't list for markup; owner's call) | "International"; no Home | as fixed |
| W-15 blog | Fixed: `/blog` is noindex, out of the sitemap, the footer and the site search until the first post; the empty-blog description retired (07-F) | indexed dead end | noindex |
| W-16 forms | Fixed: the network line (owner's words) when `fetch` fails; the address is a `mailto:` link in both lines (`replaceChildren`, no HTML strings) | one generic line, plain address | as fixed |
| W-17 titles | Fixed: " \| TecHaust" except home, no full stop before the bar, 404 "Page not found \| TecHaust", thanks "Thanks, we've got it \| TecHaust"; noindex pages carry no description (both checked by the build). Kept: About ("About TecHaust Technologies \| Senior software studio, India") and Contact ("Contact TecHaust Technologies") as 07 writes them: changing them is new copy (open question) | mixed | as fixed; `TITLE_SUFFIX_PENDING` lists the two |

### code-10 findings (web)

| # | Result |
|---|---|
| 5 | Fixed. Dates set from each page's last content commit (/work and /blog 2026-11-01, /pricing 2026-10-30, /get-a-quote 2026-11-01) or today where today's changes moved the text (home, services, five service pages incl. care-plans, two industries, how-we-work: breadcrumbs, arrow words, tools list). Guard: `scripts/web-page-dates.mjs` + `apps/web/page-text-hashes.json` (date and a hash of the `<main>` text without navigation, icons, scripts and money amounts); the web build fails when the text changes and the date doesn't, or the record is stale; skipped for a build from a catalogue snapshot. `/contact` was already dated 2026-12-12 (the footer-compact lines). Changed pages found by comparing each page's `<main>` hash in the baseline build with this one. Tests `test/page-dates.test.ts`. |
| 6 | Fixed: Organization logo `/brand/icon-512.png` (512 × 512, copied by the `techaust:brand-files` integration), `streetAddress` "Pirozpur", `areaServed` "Worldwide". |
| 9 | Fixed: `src/forms.ts` reads the body with `readTextCapped` from `@techaust/core/body`; the hand-written reader is gone. |
| 10 | Fixed: `og:image:width` 1200, `og:image:height` 630, `og:image:alt` and `twitter:image:alt` (the page title), `og:site_name`, `og:locale` en_IN; `scripts/web-seo-checks.mjs` requires them. |
| 11 | Fixed with one condition: the `rel="alternate"` RSS link is on every page once a post is published (`hasPublishedPosts()`); while the blog is noindex and hidden (W-15) it isn't advertised. |
| 17 | Fixed: `test/built.ts` (`built(file)`) throws in CI when `dist` is missing; used by the seven built-site test files. |
| security-10 M1 | Fixed: `X-Frame-Options: DENY` in `public/_headers` and on the `/api` Worker (Hono's default was SAMEORIGIN); the dist check requires it. |

### For the builder (fenced packages)

- `packages/ui/src/fonts/config.ts`: a bold face for "Archivo Fallback" (`font-weight: 600 700; src: local("Arial Bold"), local("Arial-BoldMT"); size-adjust: 103.45%; ascent-override: 84.87%; descent-override: 20.3%; line-gap-override: 0%`). Arial Bold at the regular 98.10 % is about 5 % narrower than Archivo 600, so text after each bold lead-in moves when Archivo arrives. Measured with fonts 1.5 s late: `/delivery-policy` 0.1133 → 0.0034, `/refund-policy` → 0.0048, `/privacy` → 0.
- `apps/web/vitest.config.ts` (fenced): none needed in the end.
- `lib/blog.ts` builds IST days by hand; `@techaust/core/dates` `istIsoDay` would do (low).

### Checks

All through `tools/heavy.sh` unless noted; logs in `.logs/`.

- Web build (`pc10-web-build3`): exit 0, 37 pages; the dist checks pass, now including X-Frame-Options, arrows without exemption, noindex without description, the OG and title checks and the page-dates guard.
- Web tests (`pc10-web-test2`): 51 files, 1,256 passed, 3 skipped (the backup workflow's bash/openssl/PowerShell cases, not built-site tests).
- `node scripts/css-collisions.mjs`: ok (29 stylesheets, 4 apps). `node scripts/web-content-lint.mjs`: ok.
- Biome on the 44 changed files: clean. Repo-wide `pnpm lint` (`pc10-lint2`): 0 errors (the first run, `pc10-lint`, found 4 formatting errors in my files; fixed). 14 warnings and 8 infos are in files this branch doesn't touch.
- axe (WCAG 2.0/2.1/2.2 A and AA), 37 pages × 1440/768/375 × light/dark: 222 runs, 0 violations.
- Width sweep 320–1920 (every 40 px plus 479/480, 767/768, 1023/1024, 1279/1280, 1535/1536), 37 pages: 1,887 checks, 0 sideways scroll.
- Text spacing (1.4.12) at 320: 0 px document overflow on refund-policy, privacy, cookies, delivery-policy and home; the only element flagged is the /cookies header cell "Duration", which is visually hidden (clipped on purpose) in the stacked layout; nothing visible overflows.
- CLS at 375, slow 4G, fonts on time: 0 on every measured page. Fonts held 1.5 s: see W-05.
- Print (`page.pdf()`, A4) in both themes: identical page counts light/dark (above); screenshots of print media on home and care-plans (dark), privacy (light), contact (dark).
- Keyboard at 1280 on home, a service, an industry, pricing, contact, get-a-quote, privacy, blog and 404: skip link first, every page reaches the footer's last link and wraps to the start (no trap); every stop shows a focus indicator (cards and choice cards show it on the card, checked by screenshot `focus-*.png`).
- Console errors: none (37 pages, both themes).

Screenshots (`.logs/pc-10-web/`):
- `home-{375,768,1280,1920}-{light,dark}.png`: home in both themes at each width.
- `home-{375,1280}-{light,dark}-footer.png`: the compact footer, Blog left out.
- `home-{480,560,640}-light-hero.png`: the hero h1 as two balanced sentences.
- `services-dev-subscription-620-light.png`: the h1 without an orphan.
- `services-business-systems-integration-375-light-top.png`: the Home crumb.
- `privacy-375-{light,dark}-table.png`, `cookies-375-light-table.png`, `cookies-1280-light-table.png`: stacked legal tables and the unchanged desktop table.
- `contact-375-{light,dark}.png`, `contact-1280-light.png`: Contact and its side panel.
- `blog-1280-light.png`: the empty blog (noindex).
- `print-home-dark.png`, `print-services-care-plans-dark.png`, `print-privacy-light.png`, `print-contact-dark.png`: print media in each theme; `print/*.pdf` the A4 PDFs.
- `focus-services-care-plans.png`, `focus-get-a-quote.png`: focus on a card link and a choice card.
- `metrics-after.json`, `audit.json`: the numbers above.

### Not verified

- Real screen readers (NVDA), Windows High Contrast, INP, Lighthouse (the audit's CI run stands), the cookie banner (off without a GA4 id), the form network line in a live browser offline (covered by the script's logic and unit tests only).
- The page-dates guard against a staging build (it skips snapshot builds by design).

### Open questions

1. About and Contact titles: keep 07's ("About TecHaust Technologies | Senior software studio, India", "Contact TecHaust Technologies") or move them to the " | TecHaust" pattern (for example "About | TecHaust", "Contact | TecHaust")? Recommendation: the pattern, once the owner words them.
2. `Person` JSON-LD on /about (W-14, optional): add, or leave out? Recommendation: leave out until the owner's bio and headshot are final.
