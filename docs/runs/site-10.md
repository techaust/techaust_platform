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
| W-14 JSON-LD | Fixed: `areaServed` India + "Worldwide"; a visible "Home" crumb starts every trail and the BreadcrumbList matches it (home item `https://techaust.com/`). Kept: no `Person` on /about until the founder's bio and headshot are final (lead decision, 2026-12-12) | "International"; no Home | as fixed |
| W-15 blog | Fixed: `/blog` is noindex, out of the sitemap, the footer and the site search until the first post; the empty-blog description retired (07-F) | indexed dead end | noindex |
| W-16 forms | Fixed: the network line (owner's words) when `fetch` fails; the address is a `mailto:` link in both lines (`replaceChildren`, no HTML strings) | one generic line, plain address | as fixed |
| W-17 titles | Fixed: " \| TecHaust" except home, no full stop before the bar, 404 "Page not found \| TecHaust", thanks "Thanks, we've got it \| TecHaust"; noindex pages carry no description (both checked by the build). About is "About: senior software studio, India \| TecHaust" and Contact "Contact us \| TecHaust" (owner, 2026-12-12, recorded in 07 §5.7 and §5.8); no page is exempt from the suffix any more | mixed | every title but home's ends " \| TecHaust" (build check) |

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
- `pnpm check` (`pc10fix-check2`): passes. The first run (`pc10fix-check`) failed web's typecheck: `scroll-box.ts` had no import or export, so TypeScript read it as a global script whose `sync` clashed with `currency.ts`'s; fixed with `export {}`.
- Biome on the 17 changed files: clean. Repo-wide `pnpm lint` (`pc10fix-lint`): 0 errors; its 14 warnings and 8 infos are in files this branch doesn't touch.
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

### Lead's answers (2026-12-12)

- Titles (owner): About "About: senior software studio, India | TecHaust", Contact "Contact us | TecHaust". Done, recorded in docs/07 with "owner, 2026-12-12".
- `Person` JSON-LD (lead): left out until the founder's bio and headshot are final.
- The blog's `istIsoDay` change stays a later follow-up; the builder takes the bold fallback font.

No open questions remain from this run.

## Review fixes (designer, 2026-12-12)

Branch `fix/pc-10-web`, from 8b54c50d. Skills: `frontend-design:frontend-design` (loaded first; it changed nothing visible this round: every fix keeps docs/06's look, and its "visible focus, no empty stops" floor drove finding 5's choice to keep a tab stop only where there is something to scroll); `cloudflare:web-perf` (Lighthouse and SEO: it set the re-measure of /blog and /about with the reviewer's method rather than trusting the grouping alone). `dataviz` doesn't apply (no chart or tile). The Playwright MCP didn't connect (timeout); browser checks ran from scratch scripts on the repo's `@playwright/test` with the system Chrome (`channel: "chrome"`), since Playwright's own Chromium isn't installed on this PC.

| # | Finding | Result |
|---|---|---|
| 1 | High: `/blog` in the SEO group of `lighthouserc.json` | Fixed. First group `^((?!/(404\|blog)$).)*$` (performance 0.95; accessibility, best practices, SEO 1), second `/(404\|blog)$` (the same without SEO). JSON takes no comments, so the note "/blog returns to the SEO group with the first post" is in `scripts/web-lhci.mjs`'s header and in `test/lhci.test.ts`, which now proves every collected URL is in exactly one group, `/blog` only in the second, `/blog/<post>` in the first, and that the second keeps the three other floors. Re-measured the reviewer's way (dist copy without `X-Robots-Tag`, production robots, `wrangler dev` on 8798, Lighthouse 12.6.1 from the repo on the system Chrome): `/blog` SEO 0.54 (`is-crawlable`, `meta-description`: noindex and no description by design, now unasserted), `/about` SEO 1. |
| 2 | Medium: no tests for the network line | Fixed. The choice of line is pure in `src/scripts/form-status.ts` (`statusLineFor`, `splitAtEmail`), used by `scripts/forms.ts`; `test/form-status.test.ts` (9 cases) covers no answer, a dropped read, a non-JSON answer, a JSON refusal, 429 and `rate_limited`, the token branch online and offline, a page without the network line, and the cut around `contact@techaust.com` for both lines. `e2e/forms.spec.ts` gains two cases: `/api/forms/*` aborted (network line, `a[href="mailto:contact@techaust.com"]`, nothing typed lost) and a 500 `text/html` answer (generic line with the link, not the network line). Both are answered by the route and never reach the Worker, so the file's 2-a-minute limit is untouched. Playwright's Chromium isn't on this PC, so `pnpm --filter @techaust/web e2e` wasn't run; the two new cases and the invalid-form case did pass locally on the system Chrome against the served dist (3 passed). |
| 3 | Low: dropped connection after headers; offline token refresh | Fixed. `forms.ts` records the step that threw (`fetch`, `read`, `parse`, `answer`; `token` before sending): the body is read with `res.text()` and parsed separately, so a read that rejects (connection dropped mid-answer) shows the network line and only a body that isn't JSON shows the generic line. With no Turnstile token, `navigator.onLine === false` gives the network line, else the generic one. |
| 4 | Low: print status colours | Fixed with the fallback: `fix/pc-10-core` has no palette names for the status colours yet (checked `origin/fix/pc-10-core` at 107e6dde), so `global.css`'s print block sets `--color-success/-warning/-danger/-info` to the light hex values from `tokens.json` (`#44700e`, `#8f5b00`, `#b3261e`, `#2b5797`) with a `TODO(pc-10-core)` comment. `test/print-status.test.ts` pins them to `tokens.json`'s `semantic.*.light` and accepts a `var(--color-…)` palette name once the core branch lands, so the two meet at merge without a test change. Checked: print media from the dark theme computes `--color-danger` `#b3261e` (`print-contact-errors-dark.png`). |
| 5 | Low: empty tab stop on stacked legal tables | Fixed by script: `src/scripts/scroll-box.ts` (loaded by `LegalBlocks.astro`, covers every `.prose-table` on the page, ChangeLog's too) keeps `tabindex="0"` only while the box scrolls, re-checked by a ResizeObserver on the box and its table; a focused box keeps its stop until focus leaves. The HTML still ships `tabindex="0"`, right without JavaScript. Checked: /privacy, /cookies, /terms at 375/768/1280/1920 in both themes: no box scrolls and none has a tab stop; Tab through /cookies never lands on a box; a box narrowed to 20rem gets `tabindex="0"` and takes Tab, and loses it when restored; with JavaScript off both boxes keep `tabindex="0"`. |
| 6 | Low: `\|\|` in `web-page-dates.mjs` | Fixed: `env.CATALOGUE_SNAPSHOT ?? join(...)`, as `lib/catalogue.ts` reads it. |
| 7 | Low: `blog-live.ts` cache in dev | Fixed: cached only when `import.meta.env.PROD`; under `astro dev` each call reads the collection. |
| 8 | Low: locality at position 0 or empty | Fixed: the search is skipped when the locality is empty; the street is what comes before the locality, so a locality first leaves no street line; an empty `streetAddress` or `addressLocality` is left out, never printed empty. Test added in `test/structured-data.test.ts`. |
| 9 | Low: `labels.ts` citation | Fixed: "07 §1.1 "Breadcrumbs", the word 07 §5.12 gives the home page's link". |
| 10 | Low: logo fills by position | Fixed: `test/logo.test.ts` compares the light and dark files' fill sequences in document order, `#14231F` (ink-900) to mist and `#1E6B5C` (verdigris-700) to verdigris-300. |

Files: `apps/web/lighthouserc.json`, `apps/web/src/scripts/{forms,form-status,scroll-box}.ts`, `apps/web/src/components/legal/LegalBlocks.astro`, `apps/web/src/styles/global.css`, `apps/web/src/lib/{blog-live,structured-data}.ts`, `apps/web/src/content/labels.ts`, `apps/web/e2e/forms.spec.ts`, `apps/web/test/{form-status,print-status,lhci,logo,structured-data}.test.ts`, `scripts/{web-lhci,web-page-dates}.mjs`. Nothing in `packages/*`, the other apps or `.github`.

Screenshots (`.logs/shots/pc-10-web-fixes/`, in the worktree):
- `cookies-{375,768,1280,1920}-{light,dark}-table.png`: the /cookies table, stacked below 48rem and in columns above, unchanged in look.
- `print-contact-errors-{light,dark}.png`: /contact with its errors under print media, the danger red in its light value from either theme (the grey header band in the capture is the header's colour transition caught mid-way after the switch to print, not a print style).
- `report.json`, `lh-blog.json`, `lh-about.json`: the numbers above.

Checks (logs in `.logs/`):
- Web build (`pc10fix-web-build`, and `pc10fix-web-build2` after `scroll-box.ts` became a module): exit 0, the dist checks and the page-dates guard pass.
- Web tests (`pc10fix-web-test`): 53 files, 1,271 passed, 3 skipped (the backup workflow's shell cases).
- `pnpm check` (`pc10fix-check2`): passes. The first run (`pc10fix-check`) failed web's typecheck: `scroll-box.ts` had no import or export, so TypeScript read it as a global script whose `sync` clashed with `currency.ts`'s; fixed with `export {}`.
- Biome on the 17 changed files: clean. Repo-wide `pnpm lint` (`pc10fix-lint`): 0 errors; its 14 warnings and 8 infos are in files this branch doesn't touch.
- axe (WCAG 2.0/2.1/2.2 A and AA) on /privacy, /cookies, /terms at 375 and 1280, both themes: 12 runs, 0 violations. Console errors: none.

Not verified: `pnpm --filter @techaust/web e2e` and `lhci` in full (Playwright's Chromium isn't installed here; CI runs both); a real offline Turnstile refresh (covered by the unit test of the branch only); NVDA. No placeholder text was added and no copy changed. No open questions.

## Re-check (reviewer, 2026-12-12)

Copied by the lead from the reviewer's reply (the reviewer changes no files). Fix range 8b54c50d..985562ce (5360a1d3, ea796b00, 985562ce; 18 files in `apps/web`, `scripts/` and this file); Opus 5.5, high. Skills: `code-review` (high: no runtime bug; doc and comment nits below), `cloudflare:web-perf` (the Lighthouse re-measure), `frontend-design:frontend-design` (the visual pass: status line, focus rings, stacked and column tables in both themes; nothing to change).

**Verdict: APPROVE.** Every high and medium finding fixed; no regression; nothing critical or high left.

**Earlier findings:** (1) `/blog` in the group without SEO (`^((?!/(404|blog)$).)*$` keeps SEO 1 for the other 8 URLs; `lhci.test.ts` proves one group per URL); re-measured on the production-like copy: /blog SEO 0.54 by design (noindex, no description; `dist/blog.html` still `noindex, nofollow`), /about SEO 1. (2) `form-status.ts` pure, 9 unit cases; `e2e/forms.spec.ts` 5 of 5 on the system Chrome, both new cases included; on /contact with fetch forced to fail at 375 and 1280 px in both themes: the network line, one `mailto:contact@techaust.com` link, typed text kept, no page errors, one Tab to the link with a visible ring. (3) body read and parse are separate steps in `failedAt`: a failed read gives the network line, non-JSON the generic line, offline with no token the network line (unit only). (4) dark-theme print computes `#44700e #8f5b00 #b3261e #2b5797`; switching to the palette names is needed once core is on main (finding 1 below). (5) `scroll-box.ts` on every legal page with a table: no box scrolls at 375/768/1280/1920 px in both themes and none is a tab stop (80 Tabs through /cookies); a box narrowed to 16rem takes Tab with a ring and loses the stop when restored; JavaScript off keeps `tabindex="0"`. (6)–(10) `??`, PROD-only blog cache, locality first or empty, the labels citation and logo fills in order: all fixed.

**Findings:**
1. Medium, `apps/web/test/print-status.test.ts:24`, `apps/web/src/styles/global.css:429-432`: once `fix/pc-10-core` merges, `tokens.semantic.<status>.light` is a palette name (`"success-700"`), so the hex comparison fails for all four colours. Fix: the print block names `var(--color-<status>-700)` and drops the TODO, when this branch takes main in.
2. Low, `global.css:396-397`: the comment still says the status colours keep their theme value.
3. Low, `apps/web/src/lib/structured-data.ts:33-34,40`: an empty address part (a doubled comma) still reaches the street line, and the test pins `"1 Main Road, , Balurghat"`. Fix: `.filter(Boolean)`.
4. Low, `apps/web/lighthouserc.json:25,34`: nothing puts /blog back in the SEO group after the first post. Fix: a test that fails while a post is published and /blog is still in the no-SEO group.

**What ran:** web build exit 0 (dist checks pass); web tests 53 files, 1,271 passed, 3 skipped; `pnpm check` exit 0; axe (`e2e/axe.spec.ts`, system Chrome) on all 37 built pages at 1280 and 375 px, light and dark: 0 moderate, serious or critical; `keyboard.spec.ts` passed (157 of 157 in total); width sweep 37 pages × 16 widths 320–1920 px, no sideways scroll; no console errors. Screenshots (19) copied to `.logs/rc10-web/`. Not verified: the Playwright MCP failed to connect (the checks ran through `@playwright/test` with `channel: "chrome"`); Lighthouse performance and best practices are null on the system Chrome (NO_NAVSTART), so only SEO and accessibility were measured; no full `lhci` run (CI runs it); no real offline Turnstile refresh; no NVDA.

## Lead's triage of the re-check (2026-12-12)

- **1 fixed** after #231 merged (this branch took main in): the print block reads `var(--color-<status>-700)`; `print-status.test.ts` requires the token's light value to be a palette name and the print block to name exactly it.
- **2 fixed:** the comment says the status colours print in their light values.
- **3 fixed:** `.filter(Boolean)`; the test expects `"1 Main Road, Balurghat"`.
- **4 fixed:** `lhci.test.ts` fails when a non-draft post exists while /blog is still in the group without SEO.
- After the merge of main: web build exit 0, web tests 53 files, 1,272 passed, 3 skipped; `pnpm check` exit 0.
