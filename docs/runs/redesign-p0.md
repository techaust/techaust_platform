# Run: redesign, Phase 0 (ready and safe)

Status: open
Tier: B (Workers, queues, deploy guards); the sample data and the staging reset are Tier A and get their own run files
Usage: (one entry per agent run)

Approved by the owner on 2027-01-01 (chat): **Phases 0 and 1** of the redesign plan, with the simple booking form. Phases 2 to 7 wait for a second approval after the direction is chosen. The plan itself stays on the owner's PC (`.logs/redesign-2027/PLAN.md`).

## Steps

| # | Step | Who | State |
|---|---|---|---|
| 1 | Tag the live version (`v2026.12.25-1` on e641a125) | Lead | done 2027-01-01 |
| 2 | **P0-A** (brief below): CPU caps, Workers Paid alerts, the PDF wait, the llms.txt line | builder → analyst → reviewer | |
| 3 | **P0-B**: a manual start with a tag for `deploy-staging.yml`; rehearse both ways back on staging | builder → analyst → reviewer; lead rehearses | |
| 4 | Staging speed reading, then one production deploy | Owner's yes for each | |
| 5 | Queue retention 14 days; spending alerts at $2, $10 and $25 | Owner's yes for each | |
| 6 | The owner's first production sign-in, recovery test and Settings; whether Amazon SES has left its sandbox | Owner, with the lead's steps | |
| 7 | Search Console: the property, the sitemap, an export as a baseline | Owner, with the lead's steps | |
| 8 | Baseline scores and timed jobs | Owner | |
| 9 | Messages to clients; photo shot list | Lead drafts, owner sends | |
| 10 | **P0-C**: realistic sample data for the local database (Tier A) | analyst → builder → analyst → reviewer | |
| 11 | The 26 open code-scanning alerts, each fixed or dismissed with a reason | reviewer, then builder | |
| 12 | The design tools' rules in one table; the product brief for Phase 1 | Lead | |

## Brief: P0-A, Workers Paid safety

**Goal.** Production can be deployed again with the Workers Paid limit and a cap per Worker, false Free-plan alerts stop, and PDFs no longer wait 10 seconds. Nothing else changes.

**Facts** (Cloudflare docs, read 2027-01-01): the CPU limit is set per Worker version at upload, so a version from before the upgrade keeps 10 ms ([limits](https://developers.cloudflare.com/workers/platform/limits/)). `limits.cpu_ms` covers HTTP requests, queue consumers and crons more often than hourly; our two crons are hourly or slower, so their limit is 15 minutes whatever we set. Included a month: 10 M requests, 25 B D1 rows read, 50 M rows written, 1 M queue operations, 10 browser hours. Browser Run allows 30 requests a second.

**Do:**
1. **CPU cap.** `"limits": { "cpu_ms": N }` in every `wrangler*.jsonc`: 250 for web, admin front and portal; 1000 for admin API, invoices, finance and jobs. Top level; check in the built output that staging and production carry it (the flattened Vite configs and wrangler's own).
2. **Guards.** Add `limits` to `FLATTENED_KEYS` (`scripts/deploy-worker.mjs`), accepted only as `{ cpu_ms: <positive integer ≤ 1000> }`. `scripts/check-worker-config.mjs` fails a config in any scope without exactly the value above. Update both guards' tests and `apps/web/test/fixtures/flattened-staging.json`.
3. **PDF wait.** `PDF_MIN_SPACING_MS` "0" in all three scopes; `max_concurrency` 3 on the PDF queue only (retention relies on the leads queue staying at 1). Keep the pacer and the 429 handling as the safety net. Prove that two messages for one document at once still give one stored PDF (write-once), and that a redelivery is harmless.
4. **False PDF alerts.** Remove the half-allowance bell (`HALF_BELL_SQL`, `BROWSER_ALERT_MS`, `BELL_COPY.half`) from `pdf.ts`, `deed-pdf.ts`, `pdf-rebuild.ts`, `receipts.ts`, `statement-pdf.ts`; keep the `pdf.browser_ms` statistic. Keep the quota path, with this line: "Cloudflare refused to make more PDFs for now. Waiting PDFs are tried again automatically."
5. **Usage alerts.** In `packages/core/src/usage.ts` replace the daily Free limits with a thirtieth of each monthly included amount, as whole numbers: 333,333 requests; 833,333,333 rows read; 1,666,666 rows written; 33,333 queue operations. Rename the constant to say so. Bells and the dashboard tile keep working as they do, with these words: "Free plan" becomes "Cloudflare"; "the daily limit" becomes "a day's share of the month's allowance"; "Requests stopped at a Free-plan limit" becomes "Requests stopped at a processing limit"; the tile's title is "Cloudflare usage". Add `shortcut: a daily share, not month to date; replace when the tile moves to Settings (redesign Phase 5)`. No layout change.
6. **llms.txt.** In `apps/web/src/lib/site-pages.ts` the Work entry uses `workPage.metaEmpty.description` while no case study is published, as the page itself does. Test both cases.
7. **Comments** that state the old limits in the files you touch are corrected; no wider sweep.

**Not in this task:** the start-up warm-ups, page sizes, the 45-statement budget, bundle ceilings, any screen layout, any workflow file, any hosted setting, any migration.

**Done:** `pnpm check`, the web, jobs, core and admin suites, and the staging and production builds pass through `tools/heavy.sh`, one package at a time; a report below with the commands, results and anything not verified. Never deploy. Staff wording is approved by the lead under the owner's delegation.

**Skills:** `cloudflare:workers-best-practices`, `cloudflare:wrangler`.
