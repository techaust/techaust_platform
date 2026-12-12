# Run: perf-10 (project-10 stream F: performance)

Status: audit (reviewer) started 2026-12-12 ~22:50 IST
Tier: B
Plan: [project-10](project-10.md) "F: performance". Merge order S, Q, **F**, W, P, A, D: #231 (S, Q) merged; the website PR #232 (W) is open.

## Brief (audit, read-only)

**Owner (2026-12-12):** "make the whole project 10/10 on every aspects … the bar is very high as per the industry standards."

**Gates (project-10 "What 10/10 means", Performance):**
- Lighthouse mobile on every website template: Performance ≥ 95, Accessibility, Best Practices and SEO all 100 (SEO except noindex pages: /404, /blog until its first post).
- Core Web Vitals good: LCP < 2.5 s, CLS < 0.1, INP < 200 ms.
- Workers: p99 CPU ≤ 7 ms (Free plan 10 ms), startup ≤ 200 ms, D1 rows within the Free plan, bundles under their ceilings (`scripts/worker-budget.mjs`), the SPA first visit ≤ 250,000 gzipped (NFR-3; admin allow-listed until 2027-01-11 while admin-10 splits it).
- Caching headers: `_astro/*` immutable for a year, HTML revalidated, API responses never cached publicly.

**Scope:** the website (on `fix/pc-10-web` until #232 merges, then `main`), the admin and portal SPAs (first visit, route chunks, fonts, images), every Worker (startup, the start-up dry runs, CPU on hot routes from the route inventory and `scripts/bench-routes.mjs` refused off staging: use local measurement only), D1 rows read per hot route (`reports-stress.test.ts`, the budget env in `packages/testing/src/budget.ts`, the EXPLAIN sweep), caching headers (`apps/*/public/_headers`, the Workers' own headers).

**Fence:** read-only. admin-10 owns `apps/admin` screens (its NFR-3 split is in flight); portal-10 owns `apps/portal` and `packages/{pdf,email}`. Findings in those areas are listed for their sessions, not fixed here.

**Output:** findings with severity, file:line or measurement, and a suggested fix; a gates table with measured values; what could not be measured on this PC.

## Audit (reviewer, 2026-12-12)

Copied by the lead from the reviewer's reply; evidence (Lighthouse JSON, lab vitals, trace, CPU profiles, logs) saved to `.logs/perf-10/`. Opus 5.5, high. Skills: `cloudflare:web-perf`, `cloudflare:workers-best-practices`, `cloudflare:workers-profiling`.

**Verdict: SEND BACK** (2 high).

**Gates:** Lighthouse Accessibility, Best Practices 100 on 13 templates; SEO 100 on 11 (/blog, /404 noindex, exempt). Lighthouse Performance **not measured** (Lighthouse 13.6.0 + Chrome 159: NO_NAVSTART); lab proxy (412 px, 150 ms, 1.6 Mbps, 4× CPU): LCP 872–1,188 ms, CLS 0 (0.078 worst with fonts held 2.5 s), INP worst 104 ms, TBT ≤ 80 ms; pages 76–151 KB cold. Worker startup 28–89 ms (≤ 200). Bundles under ceilings (jobs 892,380 / 1,000,000). D1 house lines pass (max 40 statements). Caching: `_astro/*` immutable, HTML ETag revalidated, every API `no-store`. NFR-3: portal 147,215 pass; **admin fail** (dashboard 259,990, clients/:id 339,845; allow-listed to 2027-01-11). **Worker p99 CPU unproven.**

**Findings:**
1. High: CPU gate unproven; local first-call medians 5–6 ms on `PATCH /invoices/:id`, advance invoice, `/auth/totp`, issue (staging factor ×2.3–3.4 → 11–20 ms cold); cpu-baseline post-split readings "not read yet"; the 2026-11-01 Workers Paid question has no recorded outcome.
2. High (admin-10): NFR-3 admin. `routes/shell.tsx:31` imports two constants from `lib/gateway.ts`, pulling 105 KB gz (zod, documents, invoices, payments, leads, catalogue) into the shell; a leaf module cuts the shell 106.4 → 15.2 KB gz (dashboard → 241,022). clients/:id needs lazy tabs; reports, invoice, payments, settings, approvals keep zod and full libs out of first paint.
3. Medium (admin-10): signed-out `/` loads shell + dashboard before `/auth/me` (57 requests, 380 KB, LCP 4.3 s throttled); `main.tsx:61–80`. Gate the protected branch on the session before child `lazy`.
4. Medium (PC builder): the EXPLAIN sweep (`packages/testing/src/budget.ts:246`) never flags an aliased bare scan (SQLite ≥ 3.36 prints `SCAN d`); `apps/jobs/test/budget.test.ts:96` asserts the old form; blind to unconstrained index scans and temp B-trees; `skipped` not printed. Sample found `terms_blocks t` (settings.ts) and `staff_invites i` (users.ts).
5. Medium (PC designer): fallback metrics only for `local("Arial")`; Android (Roboto) and Apple (Helvetica Neue) get no overrides (`packages/ui/src/fonts/config.ts:49–50,87`).
6. Low: jobs 89 % of its ceiling; docs say 735,000 / 856,445. Plan the next cut before 950,000.
7. Low (PC builder): the web Worker (306,000 bytes, unminified) has no entry in `worker-budget.mjs`.
8. Low (admin-10): `theme-boot.js` render-blocking and revalidated every visit.
9. Low, note only: one site stylesheet (`cssCodeSplit: false`, A2-10); keep.
10. Low (admin-10): `/invite` loads ~836 KB gz of zxcvbn dictionaries on load.
11. Low (portal-10): sign-in loads `markdown-*.css` render-blocking; the `markdown-*.js` chunk is really the react-router shared chunk; no font preload.
12. Low, note only: no Traces in production; Workers Logs `cpuTimeMs` suffices.
13. Low (lead): CLAUDE.md Worker budget figures stale (portal 200,000 / 180,000; jobs).
14. Low (PC builder, own task): `compatibility_date` 2026-10-01 everywhere.

**Not measured:** Lighthouse Performance; field CWV; hosted CPU (staging and production off-limits); per-function profile hotspots; signed-in admin long tasks; Android fallback CLS; EXPLAIN over interpolated SQL.

## Lead's triage (2026-12-12)

- **1:** the owner decides after a reading. The lead reads production Workers Logs `cpuTimeMs` read-only (no change to anything) and brings the Workers Paid question (about US$5 a month, inside the ₹500–1,000 budget) to the owner with the figures; meanwhile a builder extends the start-up dry runs to `PATCH /invoices/:id` and the advance invoice (admin-10's fence: the lead tells admin-10, which owns `apps/admin`).
- **2, 3, 8, 10:** sent to admin-10 (stream A). **11:** sent to portal-10.
- **4, 7:** PC builder, branch `fix/perf-10`. **5:** PC designer after the builder (packages/ui fonts, needs a browser). **14:** its own dated task after this run (a runtime change across every Worker), a follow-up in 12.
- **6, 13:** the lead's doc fixes with the record at the day's end. **9, 12:** kept, notes only.

## Builder (2026-12-12)

Branch `fix/perf-10-builder` from `origin/fix/perf-10` (de926d3d). Opus 5.5, high. Skills: `cloudflare:workers-best-practices` (Worker config review: minify inherited by both environments, no hand-written types, `wrangler types` untouched), `cloudflare:wrangler` (top-level `minify` inheritance, `deploy --dry-run --outdir --metafile`). Context7: Vitest 4.1 `afterAll` arguments (file context, then suite).

### Finding 4: the EXPLAIN sweep (`packages/testing/src/budget.ts`)

- **Aliases:** plan names are resolved through each statement (`planNames`): every `FROM`/`JOIN`/`INTO`/`UPDATE … [AS] alias` and comma join of a real table, the bare table name as its own alias; CTE names (`WITH [RECURSIVE] n [(cols)] AS [[NOT] MATERIALIZED] (`) and plan `CO-ROUTINE`/`MATERIALIZE` names are never tables, even when named like one. One alias used for two tables stands for both. The pre-3.36 form `SCAN leads AS l` still reads.
- **Unconstrained index scans:** `SCAN x USING [COVERING] INDEX i` (no constraint) is a full scan, under the same allow-list, reported as "index scan with no constraint, every row". An allow entry may name the plan's `index` (a partial index's own subset). `USE TEMP B-TREE` is not reported.
- **Summary:** `sweepSummary` prints planned, skipped and problems in the failure message; the file suite's meta carries `taExplain {checked, skipped, problems}`. Long statements print head and tail (`shortSql`), so the WHERE/ORDER/LIMIT shows.
- **Tests:** `apps/jobs/test/budget.test.ts`: the old `SCAN leads AS l` case moved to the modern `SCAN d` form; unit cases for aliased scans (FROM, JOIN, UPDATE, DELETE, comma join, quoted, one alias for two tables), CTE and subquery names (not flagged), covering-index scans; on the real schema an aliased bare scan, an unconstrained covering-index count, a materialised CTE (not flagged), the skipped count, and an index-scoped allow entry.

**Scans that surfaced** (admin only; portal 0, jobs only care_plans, retention_switches and `payments rp` again, db does not run the sweep). Allow-listed:

| Table (plan name) | Where | Decision |
|---|---|---|
| staff_users | `apps/admin/worker/users.ts:120`, `search.ts:65` | small table (2 to 5 staff) |
| staff_invites i | `users.ts:145` | small table (open invites) |
| terms_blocks t | `settings.ts:578` | small table |
| templates t | `catalogue.ts:634` | small table (append-only versions, tens) |
| retention_switches (s) | `data-protection.ts:176,178`, jobs purge | small table (a row per Owner flip) |
| realisation_advices a | `packages/db/src/advices.ts:153` | small table (a few a month) |
| care_plans (p, cp) | `care.ts:220`, `time-logs.ts:404,408`, `packages/db/src/reports-delivery.ts:164`, jobs stats | small table (tens) |
| payments p, rp via `payments_pending` | `packages/db/src/ledger.ts:631`, `payments.ts:383`, `payment-ledger.ts:431` | partial index: pending payments only |
| payments p, rp via `payments_proof_awaited` | `payments.ts:376`, `packages/db/src/realisation.ts:70` (correlated per export) | partial index: card/PayPal payments without proof only (RA-38, kept near empty) |
| payments p via `payments_confirmed` | `payments.ts:388` | first page, no other filter |
| payments p via `payments_received` | `payments.ts:394` | first page, no filter |
| audit_log a | `audit.ts:86` | first page, no filter |
| email_log | `emails.ts:127` | first page, no filter |
| leads l | `leads.ts:271` | first page, no filter |
| clients c | `clients.ts:526` | first page, no filter |
| projects p | `projects.ts:260`; picker `time-logs.ts:402` (LIMIT 20) | first page, no filter; picker stops after 20 |
| documents d via `documents_export_issued` | `packages/db/src/reports.ts:135` (REALISATION_PAGE_SQL, show all, first page) | first page, no filter |

**Pending the lead's decision** (allow-listed with "perf-10: index pending, lead's decision"; no migration made). Each reads a growing table whole, by design as written; an index alone would not narrow most of them:

1. `apps/admin/worker/leads.ts:461` (GET /leads/board): `SELECT stage, count(*) AS n FROM leads GROUP BY stage`, every lead through the covering `leads_stage`. A count of every row; options: a per-stage counter, or counting only open stages.
2. `packages/db/src/reports.ts:1103` REVENUE_CLIENTS_SQL (`report-revenue.ts:166`, C2 revenue by client): `SCAN clients AS c` (no index), every client per page, then the sorter (documented as reading every client).
3. `packages/db/src/reports.ts:1155` AGEING_PAGE_SQL (`report-revenue.ts:205`, C9 ageing): `SCAN clients AS c USING INDEX`, a walk of clients by id until 51 have an open balance.
4. `packages/db/src/reports.ts:596` EXPORT_STAGE_COUNTS_SQL (`dashboard.ts:180`, dashboard): every issued export invoice in `documents_export_issued`, stage worked out per row.
5. `packages/db/src/reports.ts:615` EXPORT_NEXT_SQL (`dashboard.ts:181`, dashboard): the same read, sorted by a computed due date, LIMIT 5.
6. `packages/db/src/reports.ts:135` REALISATION_PAGE_SQL show "open", first page (`apps/admin/worker/reports.ts:182`): walks `documents_export_issued` filtering `notRealisedSql` until 51 match.

Items 4 to 6 are bounded by the number of export invoices (a subset of documents), and 2 to 6 are pinned by `reports-stress.test.ts` rows-read targets; 1 and 4 to 5 are on the dashboard's or the board's every load.

### Finding 7: the website Worker's budget

- `apps/web/wrangler.jsonc`: top-level `"minify": true` (inherited by staging and production; deploys upload the dry-run bundle with `--no-bundle`, as jobs).
- `scripts/check-worker-config.mjs`: `webBuildProblems` (minify true at the top level, never switched off in an environment), sharing `buildKeyProblems` with `jobsBuildProblems`; wired into the main check; tests in `apps/web/test/worker-config.test.ts`.
- `scripts/worker-budget.mjs` `web`: file `apps/web/.wrangler/dry-run/worker.js`, **ceiling 220,000** (about 1.5 times the measured size), startup 200 ms, forbidden PDF code and the GST core; forbidden inputs from the dry run's metafile (pdf-lib, puppeteer, core gst, `packages/db`, `packages/pdf`). The web `build` now runs `wrangler deploy --dry-run --outdir .wrangler/dry-run --metafile && node ../../scripts/worker-budget.mjs web`. Types in `worker-budget.d.mts`; tests in `packages/core/test/worker-budget.test.ts`.
- **Measured (local, 2026-12-12):** minified **145,905 bytes** (was about 306,000 unminified, per the audit), **startup 27.9 ms** fastest of 7, no forbidden modules or inputs.

### Checks (each through `tools/heavy.sh`)
- `pnpm --filter @techaust/jobs exec vitest run test/budget.test.ts`: 11 passed.
- `pnpm --filter @techaust/admin test`: before the allow-list, 46 files failed only on the sweep (5,484 tests passed); with it, 201 of 202 files passed, 5,483 of 5,484 tests; the one failure was a 5 s timeout in `reports-care-hours.test.ts` ("Network connection lost" under load), which passed alone (5 of 5).
- `pnpm --filter @techaust/portal test`: 46 files, 966 tests passed (no scan surfaced).
- `pnpm --filter @techaust/jobs test`: 53 of 54 files passed, 827 of 828 tests; the one failure was a 5 s timeout in `stats.test.ts` under load, which passed alone (25 of 25).
- `pnpm --filter @techaust/db test`: 65 files, 1,139 tests passed (db does not run the sweep).
- `pnpm --filter @techaust/core test`: 137 files, 2,765 tests passed, lines 98.46 %.
- `pnpm --filter @techaust/web build`: ok, "web bundle ok: 145905 bytes … startup 27.9 ms"; `pnpm --filter @techaust/web test`: 53 files, 1,274 passed, 3 skipped.
- `pnpm check`: ok. `pnpm lint` (final): exit 0, 14 warnings and 3 infos, all in files this run did not touch.

**Not verified:** the staging and production deploys of the minified website Worker (not run, hosted); the `taExplain` suite meta reaching a JSON report (Vitest writes test meta there; file meta was not checked). The admin and jobs full suites were not re-run whole after the two load timeouts.

**Open for the lead:** the six pending reads above (index, counter or bounded-window design, and the analyst's check for any migration). Option to consider: teach the sweep that an unconstrained scan of a partial index reads only its subset (today each partial index is named in the allow-list).

## Analyst's plan for the six reads (2026-12-13; draft checked and finalised by the lead)

Opus 5.5, high; skills `cloudflare:workers-best-practices` (D1 rows read and written, not Worker CPU, are the cost). Read-only; no EXPLAIN run: every "after" plan and estimate is for the builder to measure.

| # | Read | Decision | Change |
|---|---|---|---|
| 1 | `apps/admin/worker/leads.ts:461` board counts | keep | Reads every live lead once through the covering `leads_stage_activity` (no temp B-tree); live leads are bounded by the 12-month `lead.purge` plus converted leads (≤ clients). Re-word the allow reason with a measured figure; new rows-read test of GET /leads/board at 1,000 leads. |
| 2 | `packages/db/src/reports.ts:1103` REVENUE_CLIENTS_SQL (C2) | keep (already decided: M7.3 B3 triage, 2026-11-06) | Re-word the allow reason: sorted by a computed total, so every client; 15,200 measured at 2,000 clients, cap 15,500 (`C2_AT_2000`). |
| 3 | `reports.ts:1155` AGEING_PAGE_SQL | partial index + walk rewrite | `documents_owed_client` on (`client_id`) WHERE `type in ('tax_invoice','export_invoice','debit_note') and status in ('issued','partially_paid','partially_credited') and balance_minor > 0 and voided_at is null` (IN lists in exactly the order of `DEBIT_DOCS` and `OPEN_STATUSES`); the client walk becomes `SELECT DISTINCT o.client_id FROM documents o INDEXED BY documents_owed_client WHERE owedRow(o) [AND o.client_id > ?2] ORDER BY o.client_id LIMIT 51`, then `clients` by primary key; the rest unchanged. |
| 4–6 | `EXPORT_STAGE_COUNTS_SQL` (:596), `EXPORT_NEXT_SQL` (:615), `REALISATION_PAGE_SQL` "open" (:135) | partial index + two disjoint arms | `documents_export_open` on (`issue_date`, `id`) WHERE `frozen_at is not null and type = 'export_invoice' and voided_at is null and (balance_minor > 0 or paid_minor < total_minor)`. Arm 1 walks that index; arm 2 is the LUT exports outside it that a proof-awaited Stripe/PayPal payment holds money on (`payments_proof_awaited` → `payment_allocations_payment` → documents by id; `supply_type = 'export_lut' AND NOT open`). `UNION ALL`; `LIMIT -1` on the derived tables so the stage expression is computed once. Read 6 keeps full columns in each arm so the left arm stops at 51. Why it's enough: `notRealisedSql` = balance > 0 OR paid + reductions < total OR (LUT AND proofMissing), reductions > 0, so the only export outside the index that isn't realised is LUT with a proof-awaited payment: exactly arm 2. `show=all` unchanged. |

**The gap this closes:** `stageOpenSql` keeps every LUT export forever, and the realisation "open" page walks oldest first past every realised export, so all three export reads grow with every export ever issued; the dashboard stress fixture had no settled exports, so ≤ 9,000 was never measured with export history.

**Migration:** `0090_perf10_indexes.sql` (no branch is past 0089), two `CREATE INDEX` only, from two `index()` lines in `packages/db/src/schema/documents.ts` next to `documents_export_issued`; `drizzle-kit generate --name perf10_indexes`. No table, column or trigger; nothing for `BACKUP_SCOPE`. Write cost: +1 index row at an export's or owed document's issue and its recomputes, −1 when settled or voided.

**Tests:**
- new `packages/db/test/perf10-indexes.test.ts`: the DDL from `sqlite_master`; the IN lists equal `DEBIT_DOCS` and `OPEN_STATUSES`; equivalence of each new statement with a test-only `/* @__PURE__ */` twin of today's text (`EXPORT_NEXT_FULL_SQL`, `REALISATION_OPEN_FULL_SQL(after)`, `AGEING_PAGE_WALK_SQL(after)`; `EXPORT_STAGE_COUNTS_GROUPED_SQL` exists) for a set of `today`s and across keyset pages, on: open export; settled LUT with a proof-awaited Stripe payment; settled LUT with proof on file; the same with the payment released; credited export short of total; short export with a reduction; voided export; export refunded after settlement; debit note; client with only paid documents;
- `packages/db/test/dashboard-one-pass.test.ts:408-428`: index `documents_export_open`, documents read once per arm, no GROUP BY, `(CO-ROUTINE|MATERIALIZE) sg`, `realisation_extensions` ≤ the grouped twin's;
- `reports-v2-scale.test.ts`: keep ageing ≤ 4,500 / 6,500, re-measure; 2,000 clients with 20 owing: rows independent of idle clients (± 5);
- an export-history case: 1,000 settled exports (half LUT with proof on file), 50 open, 5 proof-awaited: before and after measured, after independent of the settled count;
- `meta.rows_written` of an invoice issue, an export issue and a payment confirm, before and after (recorded, not pinned);
- re-run unchanged: `apps/admin/worker/dashboard-finance.test.ts` (≤ 130 and ≤ 9,000), `dashboard-stress`, `reports-stress`, `reports-ageing`, `packages/db/test/refund-statements.test.ts`, `ledger-early-check`, `apps/jobs/test/reports-b.test.ts`.

**Allow-list (`packages/testing/src/budget.ts`):** remove the four "perf-10: index pending" entries for ageing and the three `documents_export_issued` statements; add `{table: "documents", index: "documents_export_open"}` and `{table: "documents", index: "documents_owed_client"}` with reasons; re-word 1 and 2; `apps/jobs/test/budget.test.ts:216-220` asserts no reason starts "perf-10: index pending".

**Warm fixtures:** `apps/admin/worker/warm-fixtures/invoices.ts` (the dashboard) must be regenerated with `node scripts/cpu-probe.mjs --write-fixtures` after building admin and jobs.

**Lead's decisions (2026-12-13):**
- **Q1:** the PC builder writes the leads-board test and regenerates the warm fixture (a new test file and generated files only); admin-10 is told, and whichever branch merges second regenerates again.
- **Q2:** the jobs alert scan `REALISATION_SCAN_SQL` stays out of this task: it runs once a day, is bounded by date and wasn't flagged; a follow-up in 12.
- **Q3:** ageing takes the index: its cost then follows owed documents, not every client ever.

## Designer (2026-12-13)

Branch `fix/perf-10-designer` from `origin/fix/perf-10` (2dffa5ec). Opus 5.5, high. Skills: `frontend-design:frontend-design` (loaded first; no visual change in scope: the rendered page with Archivo is unchanged, so it only set the bar for the screenshot pass), `cloudflare:web-perf` (CLS session-window method, layout-shift sources, the late-font lab set-up). Context7 not needed (no new library API).

### Finding 5: fallback faces for Roboto and Helvetica Neue

- **Faces** (`packages/ui/src/fonts/config.ts`): four new families, each on its own `local()` font so a device without Arial skips `Archivo Fallback` and takes the next family: `Archivo Fallback Roboto` and `Archivo Expanded Fallback Roboto` (`local("Roboto"), local("Roboto-Regular")`), `Archivo Fallback Helvetica Neue` and `Archivo Expanded Fallback Helvetica Neue` (`local("Helvetica Neue")`), at the same Archivo instances as the Arial faces (wght 400 wdth 100; wght 560 wdth 116).
- **Stacks** (`tokens/tokens.json` `metricFallback` is now a list): `"Archivo", "Archivo Fallback", "Archivo Fallback Roboto", "Archivo Fallback Helvetica Neue", "Arial", "Helvetica", sans-serif` (display the same with the Expanded families). Print keeps the Arial face only (`fontStack(f, { print: true })`): a printed page and a PDF have Archivo already, and print.css, which `packages/pdf` inlines, stays byte-identical (no PDF asset change, portal-10's fence).
- **Generated:** `fonts.css` (four new faces; the three Arial faces unchanged), `theme.css` and `tokens.css` (stacks), `fonts/metrics.json` (new `capsizeWidth` per web instance; Roboto and Helvetica Neue system entries with `weighting: "capsize"`). Font files and `print.css` unchanged.

| Face | size-adjust | ascent | descent | line gap |
|---|---|---|---|---|
| Archivo Fallback Roboto | 98.82 % | 88.85 % | 21.25 % | 0 |
| Archivo Expanded Fallback Roboto | 120.29 % | 72.99 % | 17.46 % | 0 |
| Archivo Fallback Helvetica Neue | 97.69 % | 89.88 % | 21.50 % | 0 |
| Archivo Expanded Fallback Helvetica Neue | 118.91 % | 73.84 % | 17.66 % | 0 |

### Metric sources (each in a code comment)

- **No font file:** `C:\Windows\Fonts` has neither Roboto nor Helvetica Neue; the only Roboto file in `node_modules` (fontverter 2.0.0 `testdata/Roboto-400.ttf`, Roboto 2.137) is a subset without "e", so its advances can't be averaged. It confirms Roboto's units and vertical metrics (2048, 1900, -500, 0) and gives its `local()` names (full name "Roboto", PostScript "Roboto-Regular").
- **Numbers used:** Capsize's metrics collection as copied into Astro 7.4.7 (`dist/assets/fonts/infra/system-fallbacks-provider.js` `SYSTEM_METRICS`): Roboto 2048 / 1900 / -500 / 0, xWidthAvg 911; Helvetica Neue 1000 / 952 / -213 / 28, xWidthAvg 450. `local("Helvetica Neue")` is the name Astro writes for that entry (`dist/assets/fonts/utils.js`).
- **Same weighting on both sides:** Capsize's `xWidthAvg` uses its own character weightings, not our `LETTER_WEIGHTS` (for Arial they differ by 0.6 %: 98.10 % ours vs 98.70 % Capsize's). So the generator now also measures each Archivo instance by Capsize's weightings (`capsizeWidth`, vendored with the MIT notice in `src/fonts/capsize-weightings.ts`) and compares a Capsize-sourced system font only with that. Check: Capsize's weightings over the Windows 11 `arial.ttf` and `arialbd.ttf` give exactly the table's 913 and 983 (`@capsizecss/unpack` 4.0.1 `fromBuffer`, 2026-12-13).
- **No bold:** the table has no Roboto Bold or Helvetica Neue Bold, so these families have no 600–700 face; bold text on them is the browser's synthetic bold of the regular face (about 4 % narrower than Archivo 600, as Arial was before the project-10 bold face). Needs real bold metrics (a Roboto Bold file or the full Capsize collection: a package, the owner's go-ahead).

### Late-font CLS (home, fonts held back 2.5 s, Windows Chrome 159 headless through playwright-core, static `apps/web/dist`)

| Variant (CSS rewritten in flight) | 412 px | Note |
|---|---|---|
| before (new faces removed) | 0.0801 | the audit's 0.078 |
| after (this branch) | 0.0801 | Windows uses the Arial faces, unchanged; the Roboto and Helvetica Neue faces stay `unloaded` (no cost) |
| no match (Arial faces fail, plain Arial unadjusted: what a phone without a matched font got) | 0.0800 | |
| skip check (Arial faces fail; the Roboto families pointed at Arial) | 0.0004 | Chrome skips the failed family and loads `Archivo Fallback Roboto` (`document.fonts`: loaded): the stack order works |

**Android and Apple CLS: not measured** (no Roboto or Helvetica Neue on this PC; Roboto Flex in a browser extension is a different font). The skip check proves the mechanism, not the phones' numbers.

**New finding (for the lead; not changed here):** the remaining 0.08 at 412 px on Windows is not the regular face. The hero's two buttons (weight 600, `white-space: nowrap`) wrap onto two rows in the fallback and fit on one in Archivo, because the Arial Bold face's browser-measured 103.45 % is wider than Archivo 600; everything below moves up 64 px. Bold face scale (same set-up):

| Page, width | 103.45 % (today) | 99.00 % | 94.15 % (computed) |
|---|---|---|---|
| home 375 | 0.0001 | 0.0002 | 0.0003 |
| home 412 | **0.0801** | **0.0801** | 0.0003 |
| /delivery-policy 375 | 0.0037 | 0.0011 | **0.0438** |
| /delivery-policy 412 | 0.0037 | 0.0012 | 0.0019 |
| /refund-policy 375 | 0.0045 | 0.0008 | 0.0014 |
| /refund-policy 412 | 0.0075 | 0.0035 | 0.0078 |

No single scale clears both home 412 and /delivery-policy 375; the home CTA row has almost no slack at 412 px, so it's a layout question (the CTA row's wrap point) as much as a font one. The config comment says to re-measure before changing the bold scale, so it is left as it was.

### Files
`packages/ui/src/fonts/{config,metrics,capsize-weightings}.ts`, `packages/ui/scripts/build-fonts.ts`, `packages/ui/src/tokens/{model,render}.ts`, `packages/ui/tokens/tokens.json`, `packages/ui/test/fonts.test.ts`; generated `packages/ui/fonts/metrics.json`, `packages/ui/generated/{fonts,theme,tokens}.css`.

### Screenshots (`.logs/shots/perf-10/`, git-ignored)
- `home-{375,768,1280,1920}-{light,dark}.png`: home with Archivo loaded, unchanged from before (checked 375 light and 1280 dark).
- `home-412-{before,after,no-match,skip-to-roboto}.png`, `shot_-412-*.png`, `shot_{delivery,refund}-policy-{375,412}-*.png`: the end state of each CLS variant above.
- `cls_*.json`: each run's CLS, shift sources and `document.fonts` statuses; `cls-probe.mjs`: the probe script.

### Checks
- `bash tools/heavy.sh --log perf10-ui pnpm --filter @techaust/ui test`: 6 files, 481 passed, 2 skipped (drift tests compare the regenerated outputs; new tests: the stack order and each family's `local()`, the Capsize scale formula, the vendored table unchanged, print keeps the Arial face).
- `build:tokens` and `build:fonts` re-run after formatting: no diff.
- `bash tools/heavy.sh --log perf10-web-build pnpm --filter @techaust/web build`: ok (dist checks pass; the new faces are in the site CSS).
- Keyboard pass on home at 375 px: skip link, logo, Menu, both CTAs, currency switch, each with a 2 px solid outline; no console errors (except `/api/geo` 404, absent on a static server).
- `bash tools/heavy.sh --log perf10-check pnpm check`: ok. `pnpm lint` (final): exit 0, 14 warnings and 3 infos, none in `packages/ui`.

**Not verified:** CLS on a real Android phone or Apple device; whether Chrome on Android 12+ (variable system Roboto) matches `local("Roboto")` or `local("Roboto-Regular")`; Safari's `local()` matching of "Helvetica Neue" (Apple platforms also ship Arial, which comes first in the stack, so they most likely keep the Arial faces).

### Button rows (lead's decisions of 2026-12-13: Q1 keep synthetic bold on Android, a follow-up in 12; Q2 fix the 0.08 by layout)

**Measured first** (`.logs/shots/perf-10/rows-before.json`): the one-row width of every row of two or more buttons (weight 600), under Archivo and under the fallback faces (fonts blocked):

| Row | Archivo | Fallback (Arial Bold 103.45 %) | Where it wrapped differently |
|---|---|---|---|
| Home and industry hero ("Book a Discovery Sprint", "See pricing") | 370.5 px | 392.5 px | viewport about 402 to 424 px (412 measured: 0.08) |
| Service hero ("Book an audit", "See pricing") | 294.8 | 310.6 | about 327 to 343 px |
| CTA band, longest pair (with "Chat on WhatsApp") | 453.4 | 479.3 | below 768 px (row = page less 80 px); from 1024 px the band's column is about 330 to 400 px |
| CTA band, About ("Talk to us") | 346.4 | 364.1 | in the desktop column, about 1070 to 1120 px |
| 404 links (four text buttons in a list) | about 425 | about 440 | 360 px measured (0.0125); any width up to about 520 |

Contact and Get a quote have no row of two or more buttons.

**Change** (`82c17945`):
- `apps/web/src/styles/page.css`: below 480 px (`max-width: 29.99rem`), every `.actions` row with two or more buttons (`:has(> .btn + .btn)`) is a column, so each button is full width, one per row. From 480 px the widest of these rows (a hero's, 392.5 px in the fallback) has at least 55 px to spare (row 447 px or more).
- `apps/web/src/components/CTABand.astro`: the band's buttons stack below 768 px and from 1024 px (the narrow desktop column); between, the row is at least 624 px against the 479.3 px it needs.
- `apps/web/src/pages/404.astro`: the links are one per row, left-aligned, below 768 px.
- Uses existing tokens and breakpoints only; the buttons keep their 44 px (lg 52 px) height; the same layout under both fonts and both themes.

**Re-measured** (`.logs/shots/perf-10/cls-matrix.mjs`, fonts held back 2.5 s, light and dark, the 10 templates in `apps/web/lighthouserc.json` at 320, 360, 375, 390, 412, 430, 768 and 1280 px: 160 loads; results `cls-matrix-final.{txt,json}`, the first pass after the button rows `cls-matrix-after.*`). Light and dark always matched.

| Page | 320 | 360 | 375 | 390 | 412 | 430 | 768 | 1280 |
|---|---|---|---|---|---|---|---|---|
| / | 0.0014 | **0.0119** | 0 | 0 | 0.0001 (was 0.0801) | 0.0001 | 0.0008 | 0.0005 |
| /services/app-rescue | 0 | 0 | **0.0233** | 0 | 0 | 0 | 0.0005 | 0.0004 |
| /industries/saas-startups | 0 | 0 | 0 | 0 | 0 | 0 | 0.0006 | 0.0004 |
| /pricing | 0 | 0 | 0 | 0 | 0 | 0 | 0.0003 | 0.0003 |
| /about | **0.0106** | 0 | 0 | 0 | 0 | 0 | 0.0003 | 0.0003 |
| /privacy | 0 | 0 | 0 | 0 | 0 | 0 | 0.0003 | 0.0016 |
| /blog | 0.0003 | 0.0010 | 0 | 0 | 0 | 0.0003 | 0.0003 | 0.0007 |
| /contact | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0007 | 0.0005 |
| /get-a-quote | 0.0003 | 0.0003 | 0.0002 | 0.0002 | 0.0002 | 0.0002 | 0.0008 | 0.0004 |
| /404 | 0 | 0 (was 0.0125) | 0 | 0 | 0 | 0 | **0.0188** | **0.0112** |

**The five that miss 0.01 are text wrapping, not button rows** (found with `.logs/shots/perf-10/cls-diag.mjs`, which lists the blocks whose height changes when Archivo arrives):
1. `/services/app-rescue` at 375 px, 0.0233: the h1 (`t-display-2`, Expanded 560) is 5 lines in the Expanded fallback and 4 in Archivo (200 to 160 px; same width). That heading's words break differently at that width; the Expanded fallback's scale is an average.
2. `/404` at 768 and 1280 px, 0.0188 and 0.0112: the lede wraps to 2 lines in the fallback and 1 in Archivo because its measure is in `ch` (`--container-lede: 60ch`). `ch` is the width of "0" in the font in use, so the box itself is about 5 % narrower in the fallback (647 to 680 px at 768; 720 to 756 at 1280). This affects every box sized by `--container-prose` (68ch), `--container-lede` (60ch) and `--container-heading` (22ch). Possible fix: those three tokens in `em` (a tokens change: the lead's call).
3. `/` at 360 px, 0.0119: the eyebrow (12 px, weight 600, letter-spaced) is 2 lines in the Arial Bold face (103.45 %) and 1 in Archivo. The bold scale issue again, on text this time.
4. `/about` at 320 px, 0.0106: a long paragraph is one line longer in the fallback (290 to 263 px).

**Screenshots** (`.logs/shots/perf-10/final/`, light and dark at 375, 412 and 1280 px, each with Archivo and with the fonts blocked (`-fallback`): `home-*`, `services_app-rescue-*`, `404-*`, and the CTA band (`-band`) on `home` and `about`). I opened home 412 light (Archivo and fallback: the same stacked buttons), home 1280 dark band (two full-width buttons in the column), about 412 light band and 404 375 dark: spacing, alignment and contrast fine, no overflow. Keyboard pass on home at 375 px: skip link, logo, Menu, both hero buttons, currency switch, each with a 2 px outline.

**Checks:** `pnpm --filter @techaust/web build` (heavy.sh): ok, 145,905 bytes. `pnpm --filter @techaust/web test` (heavy.sh): 53 files, 1,274 passed, 3 skipped. `pnpm check` (heavy.sh): ok (css collisions ok). `pnpm lint` (final, heavy.sh): exit 0, 14 warnings and 3 infos, none in `apps/web/src` or `packages/ui`. Every server and browser the probes started was closed.

### Container widths in em, not ch (lead's decision 1 of 2026-12-13)

**Why:** `ch` is the width of "0" in the font in use, so a box sized in ch is about 5 % narrower while the fallback face stands in for Archivo, and its text re-wraps when Archivo arrives (the /404 lede at 768 and 1280 px).

**Values:** each width is the old ch count × Archivo's "0" at the instance that uses it, as Chrome 159 lays it out (100ch at 100 px, 2026-12-13): 0.573 em at wght 400 wdth 100 (also 0.574 at 500, 0.575 at 600), 0.688 em at wght 560 wdth 116. The font file instanced by HarfBuzz gives 573 and 689 units; the browser is what lays the page out, so its figures are used.
- `tokens/tokens.json`: `--container-prose` 68ch → **38.964em**, `--container-lede` 60ch → **34.38em** (body text), `--container-heading` 22ch → **15.136em** (`t-display-1`, `t-display-2`, `t-h2`, the portal's `.screen__title`: all Expanded 560). `build:tokens` rewrote `theme.css` and `tokens.css`; `print.css` and `email.ts` are unchanged. A ui test pins the three values to that formula; docs/06 §4 says so.
- Website text boxes sized in ch (all Archivo 400 text, or Expanded 560 for the thanks title), changed to the same width in em with a comment: `SiteFooter.astro` 38ch, 52ch; `Steps.astro` 36ch; `industries/index.astro` 34ch, 52ch; `thanks.astro` 18ch (Expanded 560: 12.384em); `forms.css` 52ch.
- Kept in ch: `security.astro` 2ch (an indent, not a box); `Prose.astro` `pre` gets its own `max-inline-size: 68ch`, because it is set in the browser's monospace (no web font, nothing swaps) and the em token would have made it 24 px wider on /security.
- **Admin and portal, listed, not changed** (admin-10 and portal-10 own `apps/admin` and `apps/portal`; their screens load after sign-in, where the fonts are cached): literal ch widths in `apps/admin/src/` care.css (18, 26, 40ch), catalogue.css (65ch), deeds.css (65ch), invoices.css (62ch ×2), notes.css (68ch ×4, 64ch, 11ch), payments.css (68ch ×4, 62ch, 60ch, 56ch, 52ch, 48ch, 18ch), refunds.css (65ch ×3), shell.css (68ch, 60ch); `apps/portal/src/portal.css` (24ch, 60ch). Their uses of the three tokens move to em with everything else: only `.screen__title` (portal) sets its own font in the same rule, and it is Expanded 560, matching the heading value; the others take the text font from their parents (not checked in a browser).

**Pixel identity with Archivo** (`.logs/shots/perf-10/em/`, before = the build of `82c17945`, after = `cb688d7a`):
- Full-page screenshots of home, About, `/services/app-rescue` and 404 at 375, 768 and 1280 px, light and dark: 24 pairs. The first after-run: all 24 identical byte for byte. After the `pre` fix (which touches only /security): 23 identical, and `about-1280-light` differs in one channel of one pixel by 1 (160 to 159 at x 841, y 735); nothing on /about changed between the two runs, so it is rendering noise.
- Every element's box on all 37 built pages at 375, 768 and 1280 px (83,928 boxes): 215 differ, and only in width by at most 0.15 px (boxes held by the heading or lede max width, rounding of em against ch); no x, y or height changed anywhere, so no line wraps differently. `compare.txt` has the list.

**CLS matrix again** (`cls-matrix-em.{txt,json}`, same 160 loads): /404 768 0.0188 → **0.0006**, /404 1280 0.0112 → **0.0007**, /privacy 1280 0.0016 → 0.0003; everything else as before. The only values at or above 0.01 are the three kept below.

### Kept, with reason (lead, 2026-12-13)
Each is text that wraps onto a different number of lines in the fallback than in Archivo; all are far under the 0.1 "good" threshold, and moving the bold or Expanded scale to fix one makes other pages worse (the bold-scale table above).
- `/services/app-rescue` at 375 px: **0.0233** (light and dark). The h1 (`t-display-2`, Expanded 560) is 5 lines in the Expanded fallback, 4 in Archivo (200 to 160 px, same width).
- `/` at 360 px: **0.0119**. The eyebrow (12 px, weight 600, letter-spaced) is 2 lines in the Arial Bold face (103.45 %), 1 in Archivo.
- `/about` at 320 px: **0.0106**. A long paragraph is one line longer in the fallback (290 to 263 px).

**Checks (each through heavy.sh):** `pnpm --filter @techaust/ui test`: 6 files, 484 passed, 2 skipped. `pnpm --filter @techaust/web build`: ok, 145,905 bytes. `pnpm --filter @techaust/web test`: 53 files, 1,274 passed, 3 skipped. `pnpm --filter @techaust/admin build`: ok (bundle checks pass). `pnpm --filter @techaust/portal build`: ok. `pnpm check`: ok. `pnpm lint` (final): exit 0, 14 warnings and 3 infos, none in the files of this run. Every server and browser the probes started was closed.

**Not verified:** the admin and portal screens in a browser (the builds pass; their token uses take the text font from their parents, which wasn't checked on screen); CLS on a real Android or Apple device.
