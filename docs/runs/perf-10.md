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

## Builder: indexes, part 1 (2026-12-13)

Branch `fix/perf-10-indexes` from `origin/fix/perf-10` (e142bd9e). Opus 5.5, high. Skills: `cloudflare:workers-best-practices` (D1 rows read and written are the cost here, not Worker CPU; no binding, config or handler change), `cloudflare:wrangler` (no config touched; no `wrangler types` needed). Context7 not needed (no new library API). **Stopped for the analyst's early check.**

Commits: 31e1ee5b (schema and migration), 2fdb845a (SQL and db tests), 27fa8d4f (allow-list), d6bdc036 (alias fix, below).

### Migration `0090_perf10_indexes.sql` (drizzle-kit generate; two CREATE INDEX only, snapshot and journal)

```sql
CREATE INDEX `documents_export_open` ON `documents` (`issue_date`,`id`) WHERE "documents"."frozen_at" is not null and "documents"."type" = 'export_invoice' and "documents"."voided_at" is null and ("documents"."balance_minor" > 0 or "documents"."paid_minor" < "documents"."total_minor");--> statement-breakpoint
CREATE INDEX `documents_owed_client` ON `documents` (`client_id`) WHERE "documents"."type" in ('tax_invoice', 'export_invoice', 'debit_note') and "documents"."status" in ('issued', 'partially_paid', 'partially_credited') and "documents"."balance_minor" > 0 and "documents"."voided_at" is null;
```
`node scripts/check-migrations.mjs`: ok (91 migrations, none rebuilds a referenced table). `migrations.test.ts` lists 0090.

### SQL (`packages/db/src/reports.ts`; every exported name and bind unchanged)
- `openExportArms(arm)`: arm 1 `documents d INDEXED BY documents_export_open` with `OPEN_EXPORT`; arm 2 `(SELECT DISTINCT pa.document_id FROM payments rp INDEXED BY payments_proof_awaited JOIN payment_allocations pa INDEXED BY payment_allocations_payment … rp.status = 'confirmed' AND rp.kind = 'payment' AND pa.kind = 'allocate') pd CROSS JOIN documents d` with `d.id = pd.document_id AND <issued export, not voided> AND d.supply_type = 'export_lut' AND NOT (d.balance_minor > 0 OR d.paid_minor < d.total_minor)`; `UNION ALL`.
- `EXPORT_STAGE_COUNTS_SQL`: `sg` = the two arms, `LIMIT -1` on the compound.
- `EXPORT_NEXT_SQL`: derived `nx` (the two arms, `LIMIT -1`) computing the stage once; due date only for alert-stage rows (`gstDueSql("nx")`/`femaDueSql("nx")`); clients joined on the filtered rows.
- `REALISATION_PAGE_SQL("open", after)`: each arm `SELECT * FROM (<full columns> … AND notRealisedSql(d) [keyset] ORDER BY d.issue_date, d.id LIMIT 51)`, compound `ORDER BY issue_date, id LIMIT 51`. `"all"` is byte-for-byte today's text.
- `owedRow(alias)` (exported); `AGEING_PAGE_SQL`: `w` = `SELECT DISTINCT o.client_id FROM documents o INDEXED BY documents_owed_client WHERE owedRow(o) [AND o.client_id > ?2] ORDER BY o.client_id LIMIT 51`, then `clients` by key, `LIMIT -1) y`; the rest unchanged.
- Test-only twins of today's text: `EXPORT_NEXT_FULL_SQL` (`/* @__PURE__ */`), `REALISATION_OPEN_FULL_SQL(after)`, `AGEING_PAGE_WALK_SQL(after)`; `EXPORT_STAGE_COUNTS_GROUPED_SQL` as before.

### EXPLAIN QUERY PLAN (settings seeks and the per-row correlated seeks of the stage expression left out; they are unchanged)

| Read | Before | After |
|---|---|---|
| 4 counts | `CO-ROUTINE sg` → `SCAN d USING INDEX documents_export_issued` | `CO-ROUTINE sg` → `COMPOUND`: `SCAN d USING INDEX documents_export_open` / `UNION ALL` / `CO-ROUTINE pd` (`SCAN rp USING INDEX payments_proof_awaited`, `SEARCH pa USING INDEX payment_allocations_payment (payment_id=?)`, `TEMP B-TREE FOR DISTINCT`), `SCAN pd`, `SEARCH d USING INDEX sqlite_autoindex_documents_1 (id=?)`; no GROUP BY; each arm seeks `realisation_extensions` no more than the grouped twin |
| 5 next | `SCAN d USING INDEX documents_export_issued`, `SEARCH c (id=?)`, stage expression twice per row, `TEMP B-TREE FOR ORDER BY` | `CO-ROUTINE nx` (the two arms as above), `SCAN nx`, `SEARCH c USING INDEX sqlite_autoindex_clients_1 (id=?)`, `TEMP B-TREE FOR ORDER BY` |
| 6 open | `SCAN d USING INDEX documents_export_issued` (walks every export oldest first until 51 match) | `MERGE (UNION ALL)`: LEFT `SCAN d USING INDEX documents_export_open` in index order, stops at 51; RIGHT `pd` → `SEARCH d … (id=?)`, `TEMP B-TREE FOR ORDER BY` (≤ the proof-awaited rows); the register columns' `json_each` GROUP BY per document as before |
| 3 ageing | `CO-ROUTINE y`: `SCAN c USING INDEX sqlite_autoindex_clients_1`, `SEARCH d EXISTS USING INDEX documents_client_type_status` per client | `CO-ROUTINE y` → `CO-ROUTINE w`: `SCAN o USING INDEX documents_owed_client` (next page: `SEARCH o … (client_id>?)`), `SEARCH c USING INDEX sqlite_autoindex_clients_1 (id=?)`; outer `TEMP B-TREE FOR ORDER BY` (≤ 102 rows) instead of `LAST TERM` |

### Rows read (D1 `meta.rows_read`, `packages/db/test/perf10-indexes.test.ts`, each scale case on its own fixture)

Export history (50 USD clients; 1,000 settled exports half LUT, 50 open, 5 settled LUT with a proof-awaited Stripe payment; today 2026-12-13), then 1,000 more settled:

| Read | Before (today's SQL, measured first) | Twin in the test | After |
|---|---|---|---|
| counts | 3,581 → 7,081 | grouped twin 4,145 → 8,145 | **95 → 95** |
| next | 3,637 → 7,137 | 3,637 → 7,137 | **104 → 104** |
| open (first page) | 2,120 → 3,771 | 2,120 → 3,771 | **573 → 573** |

Ageing (2,000 INR clients: 200 with only paid invoices, 20 owing), then 2,000 more idle clients: before 15,185 → 29,185 (twin in the test 14,639 → 28,639); **after 259 → 259** (pinned ±5).

Existing pins re-run, all within: `reports-v2-scale` (ageingPage ≤ 4,500, ageingFirst ≤ 6,500), admin `dashboard-finance` (≤ 130 and ≤ 9,000), `dashboard-stress`, `reports-stress`, `reports-ageing`, jobs `reports-b`, db `refund-statements`, `ledger-early-check`.

### Rows written (recorded, not pinned; the same batches with and without the two indexes, measured by dropping and re-creating them in the test)

| Batch | Without | With |
|---|---|---|
| tax invoice issue (`invoiceIssueStatements`) | 15 | 16 |
| export invoice issue | 16 | 18 |
| export payment confirm (verify + allocation + recompute) | 13 | 13 |
| tax invoice payment confirm | 13 | 13 |

### Differences from the plan, for the early check
1. **Arm 2 needs `CROSS JOIN`.** As planned (`d.id IN (…)`), SQLite chose `SEARCH d USING INDEX documents_type_status_created (type=?)` and tested the list per row: every export, so the rows read grew by 1,000 per 1,000 settled. Arm 2 is now `(SELECT DISTINCT …) pd CROSS JOIN documents d` (the order is forced; `pd` is a subquery, not a table, so the sweep doesn't flag it). Same rows.
2. **Ageing `y` needs `LIMIT -1`.** Without the old `ORDER BY … LIMIT 51` on `y`, SQLite flattened it and re-ran the `a` subquery once for every column that reads it (about 20 times per row). Added `LIMIT -1`.
3. **The derived table of read 5 is `nx`, not `x`.** `femaDueSql` reads `realisation_extensions x`, so an outer `x` was hidden (`x.document_id = x.id`) and the bank's extension was ignored in the due date. The twin check didn't see it until I added an extension to the fixture and compared every alert-stage row (the statement without `LIMIT 5`). Fixed in d6bdc036 and pinned (`due` = the extension date).
4. **`documents_owed_client` is not covering** (`SCAN o USING INDEX`, not `COVERING`): the walk reads each owed document's table row as well. At the brief's own scale (`reports-v2-scale`: 200 clients, **all** owing, 10 open invoices each), the ageing first page reads **1,990 after against 1,836 before (+154, +8 %)**, still well under 4,500. The plan wins when owing clients are a small part of all clients (259 against 14,639 above), and loses a little when every client owes. A skip-scan (a recursive `min(client_id) … > previous` over the same index) would read about one entry per client. I didn't try it: it changes the plan's query shape, so the analyst decides.
5. **The ageing case of 2,000 clients with 20 owing is in `perf10-indexes.test.ts`, not `reports-v2-scale.test.ts`.** Put first in the scale file, its 4,000 clients and 2,200 invoices pushed that file's other pins over their budgets (months, category, C2 clients). The scale file is unchanged and re-measured.
6. **Twin cases.** "Released" is a credit note for the whole total and then a release of the card payment's excess, and "refunded after settlement" is a credit note and then a partial release (the trigger `payment_allocations_bounds` allows a release only of excess, RA-40). I added a settled LUT export whose card payment has a remittance advice linked: arm 2 reads it, and it stays realised. The settled exports at scale carry `paid_minor = total` without payment rows (their payments with proof on file wouldn't be in `payments_proof_awaited`, so the rows read are the same).

### Allow-list (`packages/testing/src/budget.ts`)
Removed the six "perf-10: index pending" entries (the ageing, the three `documents_export_issued` statements, and the two kept reads' old wording). Added `{table: "documents", index: "documents_export_open"}` and `{…, index: "documents_owed_client"}` with reasons. Re-worded the leads board (decision 1; the measured figure goes in after GO with its test) and C2 (15,200 at 2,000 clients, cap 15,500). `apps/jobs/test/budget.test.ts` now asserts that no reason starts "perf-10: index pending".

### Checks (each through `tools/heavy.sh`)
- `pnpm --filter @techaust/db test`: 66 files, 1,148 tests passed (run before d6bdc036). After the fix, `perf10-indexes.test.ts` alone: 9 of 9 passed.
- db subset (perf10, scale, one-pass, reports, reports-v2, migrations) in parallel: `dashboard-one-pass` timed out at 5 s under load; alone 6 of 6 passed.
- admin `dashboard-finance`, `dashboard-stress`, `dashboard`, `dashboard-v2`, `dashboard-report-parity`, `reports-stress`, `reports-ageing`, `reports`, `reports-revenue`, `reports-totals`: 10 files, 78 tests passed, including the EXPLAIN sweep (no scan reported). Run before d6bdc036.
- jobs `budget.test.ts`, `reports-b.test.ts`: 47 passed.
- `pnpm exec biome check` on every changed file: clean.

**Not yet done (after GO):** the leads-board test, the warm fixtures, the full db, admin, jobs and portal suites after d6bdc036, `pnpm check`, and the repository lint.

## Builder report: indexes, part 2 (after GO, 2026-12-13)

Opus 5.5, high. Skills: `cloudflare:workers-best-practices` (the cost here is D1 rows read and written per invocation, so every change is measured with `meta.rows_read`; no binding, config or handler change), `cloudflare:wrangler` (no wrangler config touched, so no `wrangler types` run; builds only, nothing deployed). Context7 not needed (no new library API). Nothing hosted touched; nothing in `packages/ui`.

Commits after the early check: b08d34d0 (F1), 479e8dd2 (F2), bfc81d0e (leads board), 2490c40a (warm fixtures), and this report.

### F1 (high): card or PayPal payments proven only by a remittance advice
- **`proofMissingSql`** (`packages/db/src/realisation.ts`) now starts from the export's own allocations: `payment_allocations pma INDEXED BY payment_allocations_document CROSS JOIN payments rp`, with `pma.document_id = <a>.id AND pma.kind = 'allocate' AND rp.id = pma.payment_id`, then the same tests as before (Stripe or PayPal, no proof file, confirmed, kind `payment`, same client, `NOT paymentHasAdviceSql("rp")`, `paymentNetSql(rp, <a>) > 0`). I checked that the index (`on(document_id, payment_id)`) and the `allocate` kind exist as written. The header comment is fixed. The old text stays as the test-only twin `proofMissingWalkSql`. It is the same predicate: a payment holding money net on the export has at least one `allocate` row for it, and duplicate allocation rows only repeat the same EXISTS. `twins()` now compares the two on every export of the twin fixture, and `realisation-twin.test.ts` passes.
- **`PROOF_AWAITED_DOCUMENTS`** (`reports.ts`) adds `AND NOT ${paymentHasAdviceSql("rp")}`, imported from `./sql-rules.ts`. Its comment says the index keeps every card or PayPal payment without a proof file, advised ones included, at about 3 rows each.
- **Allow-list** `payments_proof_awaited` re-worded as the early check asked.
- **New tests** (`perf10-indexes.test.ts`, helper `bulkCardPaidExports` in `perf10-helpers.ts`):
  - Scale: 300 settled LUT exports, each paid in full by its own confirmed Stripe payment with no proof file and an active advice, plus 5 without an advice; then 300 more advised. Each read is pinned to grow by at most 4 rows per added payment, and all three texts must give the same answers.
  - Twins: the advice link removed (`removed_at` set), so the export comes back in arm 2; and one export paid half by an advised and half by an unadvised card payment, which stays in arm 2 with a GST stage. The earlier "advised" case now sits in no arm.
  - EXPLAIN pin of `proofMissingSql`: `SEARCH pma USING … payment_allocations_document (document_id=?)` and `SEARCH rp USING INDEX sqlite_autoindex_payments_1 (id=?)`, no `SCAN rp`. In counts, next and the open page, the only `SCAN rp` is directly under `CO-ROUTINE pd` (arm 2), never in a correlated subquery.

Rows read for the F1 scale case (D1 `meta.rows_read`; "part 1" is the early-check text, "before" is the text before perf-10):

| Read | Before perf-10 (300 → 600 advised) | Part 1 (300 → 600) | **After F1 (300 → 600)** | After, per added payment |
|---|---|---|---|---|
| counts | 412,300 → 997,380 | 98,915 → 383,665 | **730 → 1,330** | 2.0 |
| next | 412,592 → 998,922 | 98,933 → 383,683 | **748 → 1,348** | 2.0 |
| open (first page) | 251,756 → 683,256 | 108,648 → 402,448 | **1,128 → 1,728** | 2.0 |

The export-history case is unchanged by F1: counts 90, next 98, open 438, flat from 1,000 to 2,000 settled. These run on a fresh fixture, so they are lower than part 1's 95, 104 and 573, which included the proof-awaited walk of the old `proofMissingSql`.

### F2 (medium)
`pnpm exec biome format --write` on `0090_snapshot.json` and `_journal.json`. The final newline is in, the snapshot is re-indented, and the content is unchanged.

### Leads board (decision 1)
New `apps/admin/worker/leads-board-rows.test.ts`, with no admin source change. It seeds 1,000 leads over the five stages and checks that the counts statement's plan is `SCAN leads USING COVERING INDEX leads_stage_activity` with no temp b-tree. It then calls GET /leads/board through a DB that records `meta.rows_read` per statement. Measured: the counts read **1,000** rows (pinned at exactly one a lead) and the whole board **1,130** over 6 statements (pinned at most 1,000 + 5 × 26). The figure is in the allow-list reason.

### Warm fixtures
Built admin, jobs and portal (the probe also needs the portal build), then ran `node scripts/cpu-probe.mjs --write-fixtures`. It rewrote 7 files: 6 admin and the portal's. The changes are ids and timestamps only (314 lines in, 314 out, shapes unchanged). The runbook's warm tests passed 38 of 38, and admin was rebuilt afterwards.

### Checks (each through `tools/heavy.sh`, one at a time)
- `pnpm --filter @techaust/db test`: 66 files, **1,150** tests passed.
- `pnpm --filter @techaust/admin test`: 203 files, **5,485** tests passed. This includes the EXPLAIN sweep, `dashboard-finance` and `reports-stress`.
- `pnpm --filter @techaust/jobs test`: 54 files, **828** tests passed. This includes `budget.test.ts`: no "perf-10: index pending" reason is left.
- `pnpm --filter @techaust/portal test`: 46 files, **966** tests passed.
- Builds:
  - `pnpm --filter @techaust/admin build`: the first run failed only on adminFinance start-up, 279 ms under load. Alone, finance reads 109 ms and invoices 130 ms. The rebuild after the fixtures passed: front 28 ms, API 80 ms, finance 71 ms, invoices 90 ms; bytes 123,612 / 574,241 / 440,579 / 582,305.
  - jobs: 892,998 bytes, 120 ms.
  - portal: ok.
- `pnpm check`: exit 0 (lint, typecheck in every package, the guards, migrations 91 ok, CSS collisions ok).
- `pnpm lint`, run once as the final check: exit 0. 2,022 files checked; 14 warnings and 3 infos, all in files this branch doesn't touch (`apps/admin/worker/reports.test.ts`, portal CSS, `apps/web/src/lib/catalogue.ts`, `packages/pdf/test/*`).

### Files changed in this task (against e142bd9e)
- **Schema and migration:** `packages/db/src/schema/documents.ts`, `packages/db/migrations/0090_perf10_indexes.sql`, `meta/0090_snapshot.json`, `meta/_journal.json`.
- **SQL:** `packages/db/src/reports.ts`, `packages/db/src/realisation.ts`.
- **db tests:** `packages/db/test/{perf10-helpers.ts, perf10-indexes.test.ts, dashboard-one-pass.test.ts, reports.test.ts, reports-v2.test.ts, migrations.test.ts}`.
- **Allow-list and its tests:** `packages/testing/src/budget.ts`, `apps/jobs/test/budget.test.ts`.
- **Leads board:** `apps/admin/worker/leads-board-rows.test.ts`.
- **Warm fixtures:** `apps/admin/worker/warm-fixtures/{front,api,finance,finance-rpc,invoices,invoices-rpc}.ts`, `apps/portal/worker/warm-fixtures/portal.ts`.
- **Run file:** `docs/runs/perf-10.md`.

### Not verified
- No staging reading: rows read come only from local workerd D1 (`meta.rows_read`), and no staging CPU or `cpu-baseline` reading was taken.
- `E2E_SAMPLE` admin e2e was not run.
- `origin/fix/perf-10` has moved since e142bd9e (the designer's web and ui work). This branch has not taken it in; the lead merges.

### Open questions
None for this task. The follow-up the analyst named goes to 12, per the lead: a payments-side advice marker, if card or PayPal payments pass a few hundred, so arm 2's walk of `payments_proof_awaited` stops reading advised payments. Today it reads about 2 rows a read per advised payment.
