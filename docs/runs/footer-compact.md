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
