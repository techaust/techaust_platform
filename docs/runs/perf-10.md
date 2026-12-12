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
