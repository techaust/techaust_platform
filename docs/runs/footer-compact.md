# Footer and contact: helper lines, and a more compact footer

Status: brief written 2026-12-12 (lead). Tier C (pages built from existing parts).
Branch: `design/footer-compact` (task branch, from `main` after #225). The designer works on `design/footer-compact-build` from `origin/design/footer-compact`.
Skills: `frontend-design:frontend-design` (designer), `code-review` (reviewer).

## Why
The owner (2026-12-12, with screenshots of the live footer and the Contact page):
1. Phone and WhatsApp have a small line under them (the hours); email, LinkedIn and the address have none. Add one under each.
2. The footer has a lot of empty space. Show 2–3 more compact layouts, with the designer's recommendation, before anything changes on the live footer.

## The approved lines (owner, 2026-12-12, word for word; recorded in docs/07 §2.2 and §5 Contact)
| Item | Line under it | Where |
|---|---|---|
| Email | We reply within one business day | footer, Contact page |
| LinkedIn | Company news and updates | footer (LinkedIn is not on the Contact page) |
| Address | We work remotely, and visit clients in India when it helps | footer, Contact page |

The lines use the same style as the hours under phone and WhatsApp (the same component or class, the same colour and size), in the footer and on the Contact page. Put the words in the typed content files (`apps/web/src/content/shell.ts` for the footer, the Contact page's content file), never typed into a component. No "&" and no arrows in the text (the web dist checks).

## Part 1 (build now, live)
Add the three lines to the current footer (`apps/web/src/components/SiteFooter.astro`) and the two to the Contact page (`apps/web/src/pages/contact.astro`). Keep everything else as it is. Update `apps/web/src/content/page-dates.ts` for `/contact` (the date the content changes; every page shows the footer, but only `/contact`'s own content changes). Tests: extend the existing web content tests so each line is pinned once.

## Part 2 (previews only, the owner picks)
Build 2–3 compact footer layouts as dev-only preview pages (`apps/web/src/preview/…`, never built into `dist`, as the existing previews). Each keeps every link, the brand line, the contact block with its new lines, the INR / USD switch, the legal row and the faint mark in the background; only the layout and the spacing change. Ideas to weigh (the designer decides the final 2–3):
- A: the contact block moves into a row under the brand line (two columns of contact items), the four link columns keep their place; less height.
- B: brand line and contact block on the left; the four link columns tighter (smaller gaps, shorter line length) so the whole footer is about two-thirds of today's height.
- C: one band of link columns across the top, and a slim bottom band with the brand line, contact items in one line each, INR / USD and the legal row.
For each: screenshots at 1440, 1024, 768 and 375 px (the footer is dark in both themes; check both themes anyway), the footer's height at 1440 px against today's, axe on each preview, and the keyboard order. Copy the screenshots to `.logs/footer-previews/` named `<variant>-<width>.png`, plus today's footer at the same widths as `current-<width>.png`.
Recommend one, with two or three sentences of why. **Do not change the live footer's layout**: the lead shows the previews to the owner and you build the chosen one in a second round.

## Rules
- Work in your own worktree; commit at least every 20 minutes and at each finished part; push only `design/footer-compact-build`.
- Heavy commands through `bash tools/heavy.sh --log <name> …`; run the web tests (`pnpm --filter @techaust/web test`) and the web build once at the end of Part 1. On this 8 GB PC, wait for the heavy lock to be free and free memory over 1.5 GB before starting a dev server; stop every dev server you started (`astro dev`, `wrangler dev`) before you report.
- Never touch hosted services. Stop and report if blocked or if anything in this brief conflicts with docs/06 or docs/07.
- Append your report under "Designer's report" below: what you built, commands run and results, screenshots' paths, your recommendation, and anything not verified.

## Designer's report

Designer, 2026-12-12, branch `design/footer-compact-build` (from `origin/design/footer-compact` at aacde678).

**Skills.** `frontend-design:frontend-design` loaded first. What it changed: one brand moment only (the tone-on-tone mark stays, nothing decorative added); no template tells (no numbered markers, no capitalised eyebrows, no typed arrows); layout A's contact row borrows the letterhead's footer line (docs/06 §1.5) instead of a generic card row. Not loaded: `dataviz` (no chart or stat tile), `cloudflare:web-perf` (no change to loading, headers or caching; CSS only).

### Part 1 (live): the owner's lines
- **Words** (word for word, owner 2026-12-12): `shell.footer.notes` in `apps/web/src/content/shell.ts` (email, LinkedIn, address) and `contactPage.panel.notes` in `apps/web/src/content/forms.ts` (email, address). No "&", no arrows.
- **Footer** (`apps/web/src/components/SiteFooter.astro`): a `site-footer__note` line under email, LinkedIn and the address. The hours under phone and WhatsApp now carry the same class (renamed from `site-footer__hours`), so all five lines share one rule (size `text-sm`, `text-muted`, aligned with the link text, starting below the 44 px box). The address became icon and place in a `site-footer__place` span, with its line under it. The layout is unchanged.
- **Contact page** (`apps/web/src/pages/contact.astro`): `details__note` lines under the email and the postal address, the class the hours already use.
- **Small fix:** `text-wrap: pretty` on both line classes, so "helps" no longer sits alone on its own line (footer at 1440, Contact panel).
- **Page date:** `/contact` set to 2026-12-12 in `apps/web/src/content/page-dates.ts`.
- **Tests** (`apps/web/test/forms-m24.test.ts`, "the lines under the contact items"): each of the three lines is written once in the test and pinned in both content files (no tokens, no "&" or arrows). The test also checks that the footer and the Contact page render them through the content keys in the hours' class, and never as typed text.
- **Height:** today's footer at 1440 px grows from 716 px to 833 px with the three lines.

### Part 2 (previews only; the live layout is unchanged)
Dev-only pages `/preview/footer-a`, `/preview/footer-b` and `/preview/footer-c`, registered with the other dev-only previews in `apps/web/astro.config.mjs` and never built (`dist/preview` doesn't exist after the build).
- **Files:** `apps/web/src/preview/footer-{a,b,c}.astro`, `apps/web/src/preview/footer/CompactFooter.astro` (the three layouts) and `apps/web/src/preview/footer/FooterContact.astro` (the contact block). They use the same content files and components as the live footer: Logo, ExternalLink, Hours, CurrencyToggle, Icon.
- **BaseLayout** (`apps/web/src/layouts/BaseLayout.astro`) takes an optional named `footer` slot. Only these previews fill it, and every built page still gets SiteFooter (the web build and tests pass).
- **What each keeps:** every link, the brand line, the contact block with its five lines, INR / USD, the legal row and the mark.

**The layouts:**
- **A, contact row.** The brand line and the address sit beside the four link columns (each name on one line from 1280 px). Email, phone, WhatsApp and LinkedIn run in one row under them, then the legal row.
- **B, side by side.** Today's arrangement, tightened. The brand line and the contact items, in two columns with the address across both, are on a wider left side (5/12). The four link columns are on the right with smaller gaps. Padding is lighter and the mark is a little smaller.
- **C, index and sign-off.** The links form one band across the top; from 1280 px Services and Company each flow in two short columns, so the band is four names deep. A sign-off band follows: the lockup and brand line beside the contact items (three across). INR / USD sits after the © in the legal row.

**Footer height** (px; today's footer includes the new lines):

| Width | Today | A | B | C |
|---|---|---|---|---|
| 1440 | 833 | 639 (77 %) | **586 (70 %)** | 609 (73 %) |
| 1024 | 833 | 728 (87 %) | **632 (76 %)** | 872 (105 %) |
| 768 | 1306 | 1127 (86 %) | **1058 (81 %)** | 1143 (88 %) |
| 375 | 1734 | 1723 (99 %) | **1654 (95 %)** | 1739 (100 %) |

**axe** (`@axe-core/playwright`, WCAG 2.0, 2.1 and 2.2 A/AA tags, run on the footer at 1440 and 375 px in the light theme): 0 violations for today's footer and for A, B and C. The whole `/contact` page also has 0 at 1440, 768 and 375 px.

**Keyboard order** (Tab from just before the footer; 32 stops in every layout; every stop shows its focus ring and none is under 24 px):
- **Today and B:** logo, email, phone, WhatsApp, LinkedIn, Services (7), Industries (3), Company (6), Help (Contact, Get a quote, Security, Cookie settings), INR / USD, legal (6).
- **A:** logo, the 20 links, INR / USD, email, phone, WhatsApp, LinkedIn, legal (6).
- **C:** the 20 links, logo, email, phone, WhatsApp, LinkedIn, INR / USD, legal (6).
- No traps.

**Console:** the only error is a 404 for `/api/geo` on every page, today's included. `astro dev` has no API Worker, so this is expected locally.

**Recommendation: B.**
- It is the smallest at every width: 70 % of today at 1440, 76 % at 1024, 81 % at 768.
- It fills the empty space the owner saw, where the others move it.
- Everything stays where visitors and keyboard users find it today: contact first, INR / USD with Cookie settings, the same Tab order.
- Its cost: some service and industry names still take two lines, and the link columns are tight at 1024. In the build round I would tune the column split at 1024 to 1279 px.
- If the owner prefers every name on one line on wide screens, C is the runner-up. But C is taller than today at 1024 and moves INR / USD into the legal row.

### Screenshots
All are in `D:/Business/1. Parent Project/TecHaust Technologies/Application/techaust_platform/.claude/worktrees/agent-a7e36b74fc9afc14b/.logs/footer-previews/`, copied to `D:/Business/1. Parent Project/TecHaust Technologies/Application/techaust_platform/.claude/worktrees/agent-a7e36b74fc9afc14b/.logs/shots/footer-compact/`:
- `current-{1440,1024,768,375}.png`: today's footer with the new lines.
- `a-*.png`, `b-*.png`, `c-*.png`: the three layouts at the same widths.
- `*-dark.png`: the same in the dark theme (ink-750 with the top hairline).
- `*-1440-focus.png`: the third footer link focused.
- `contact-panel-{1440,768,375}[-dark].png` (in `.logs/shots/footer-compact/` only): the Contact page's side panel with the two new lines.
- `report.json`: the raw heights, axe results and Tab orders.

### Commands and results
- `bash tools/heavy.sh --log fc-web-build pnpm --filter @techaust/web build`, run twice (`fc-web-build2` after the last CSS change): exit 0.
- `bash tools/heavy.sh --log fc-web-test pnpm --filter @techaust/web test`, run twice (`fc-web-test2`): 49 files, 1240 passed, 3 skipped.
- `pnpm --filter @techaust/web exec vitest run test/forms-m24.test.ts`: 24 passed, 3 skipped.
- `node scripts/css-collisions.mjs`: ok. `node scripts/web-content-lint.mjs`: ok.
- `pnpm exec biome check <changed files>`: clean.
- `bash tools/heavy.sh --log fc-lint pnpm lint` (once, final): exit 0. The 14 warnings and 8 infos are all in files this task didn't touch.
- Dev server: `TECHAUST_PORT_OFFSET=100 pnpm dev` (web on :4421), started with the heavy lock free and about 1.8 GB free memory. Stopped before this report; nothing listens on :4421.

### Not verified
- **Browser tooling:** the Playwright MCP server failed to connect in this session. Screenshots, axe and the keyboard pass ran instead through the repo's own `@playwright/test` and `@axe-core/playwright` (apps/web devDependencies), driving the installed Chrome (`channel: "chrome"`) from a scratch script outside the repo.
- **Keyboard pass:** automated with Tab presses. Not done by hand, and no screen reader was tested.
- **axe in the dark theme:** not run. The footer is ink in both themes, and the contrast tokens test covers it.
- **Web e2e:** `pnpm --filter @techaust/web e2e` not run.
- **Placeholder text:** none.

### Open questions (owner)
1. Which layout, A, B or C? Recommended: B. The build round then builds the chosen one into `SiteFooter.astro` and removes the three previews and BaseLayout's footer slot.
