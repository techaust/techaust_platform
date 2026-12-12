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
