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
