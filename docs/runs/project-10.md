# Run: project-10, the whole project at 10/10 on every aspect

Status: done (2026-12-13). Every PR (#231–#238) merged; production deployed at 20:10 IST (run 49122439421, the owner's approval) and checked live ([final-sweep-10](final-sweep-10.md)). Approved by the owner on 2026-12-12: PC plus 2 cloud sessions; one production deploy after the final sweep.

**Owner (2026-12-12):** "make the whole project 10/10 on every aspects … the bar is very high as per the industry standards." The website, admin, the client portal and everything behind them are all in scope. This file replaces [site-10](site-10.md) as the plan; site-10 is now stream W's checklist.

## What 10/10 means (measurable gates)

Every stream ends only when its gates pass and no finding is open at critical, high, medium or low. Copy that waits for the owner is the only exception.

| Aspect | Gate (industry standard) |
|---|---|
| Accessibility | WCAG 2.2 AA in full. axe reports 0 violations on every page and screen, in both themes, at 1440, 768 and 375 px. A manual pass covers keyboard use, 200 % zoom, 320 px reflow, forced colours, text spacing (1.4.12) and reduced motion. Screen reader: NVDA on Chrome for the main flows. |
| Visual and UX | No defect from 320 to 1920 px, light and dark, with the in-app theme beating the OS theme. Every state is designed: empty, loading, error, offline, success, long data. Tokens only; docs/06 rules hold. |
| Performance | Lighthouse mobile on every website template: Performance ≥ 95, Accessibility, Best Practices and SEO all 100. Core Web Vitals good: LCP < 2.5 s, CLS < 0.1, INP < 200 ms. Workers: p99 CPU ≤ 7 ms, startup ≤ 200 ms, D1 rows within the Free plan, bundles under their ceilings. |
| Security | OWASP ASVS 5.0.0 L2 and the Top 10:2025, with every deviation justified in docs/08 §3.6. Headers score A+ (CSP, HSTS, etc.). No high or critical dependency advisory. Webhooks, auth, scoping and money paths re-checked. |
| Content and SEO | Copy word for word from docs/07, with no banned phrases. Titles and descriptions unique and of the right length. Structured data valid. Sitemap, robots and canonicals right. Links all resolve. |
| Code and tests | Lint and types clean. No dead code or duplicated helpers. Tests cover every rule touched. `core` coverage ≥ 90 %. Docs and code agree. |
| Documents | Every PDF kind and every email renders correctly: page breaks, long data, both currencies, dark-mode mail clients, plain-text twins. |

## Streams (agents by category)

| Stream | Scope | Audit by | Fixes by | Browser |
|---|---|---|---|---|
| **W: website** | All 37 pages, the shared header, footer, cookie banner and currency switch; Contact form states | reviewer | designer (includes the saved footer-compact work) | yes |
| **A: admin** | Every admin screen (about 45 areas: dashboard, leads, clients, projects, documents, invoices, payments, reports, settings, …) and every state | reviewer | designer for screens, builder for logic | yes |
| **P: portal** | Every portal screen: sign-in, home, offers, invoices and pay, receipts, files, profile, requests, link pages | reviewer | designer, builder | yes |
| **D: documents** | Every PDF layout (proposal, estimate, certificate, invoice family, receipt, statement, deed) and every email, HTML and text | reviewer | designer | yes |
| **S: security** | All four admin Workers, portal, web and jobs, against ASVS L2 and the Top 10; `security-review` skill | reviewer, analyst for anything Tier A | builder | no |
| **F: performance** | Lighthouse and CWV per template, Worker CPU and startup, D1 rows, bundles, caching headers; `cloudflare:web-perf` skill | reviewer | builder or designer | partly |
| **Q: code and content** | Code quality, tests and coverage; SEO and docs/07 compliance; docs drift | reviewer | builder, doc-clerk | no |

## Order

1. **Audit wave (read-only):** every stream lists its findings with severity, file:line or screenshot, and a suggested fix. Copy questions are collected separately.
2. **Owner:** one page of numbered copy questions, with recommendations, across all streams.
3. **Fix wave:** fixes go by stream, on a branch per stream from `origin/main`. Template and shared-component fixes come first. Tier A fixes (money, auth, scoping) get the analyst's early check.
4. **Re-check:** a reviewer re-runs the stream's gates, with a second review after any critical or high finding. One PR per stream, merged in this order: S, Q, F, W, P, A, D. Migration order is set by the lead if any stream needs one.
5. **Final sweep:** one reviewer re-runs every gate on staging. Then a single production deploy, which the owner approves in GitHub.

## How the agents run (CLAUDE.md limits)

- **This PC:** at most 2 agents at once, and at most 1 of them using a browser.
- **Cloud sessions** (`/orchestrate`): each runs one stream as its own lead, with at most 2 agents. Pacing allows at most 2 cloud sessions beside the PC's agents, and no new agent over 85 % usage.
- **Proposed layout:** PC runs W (browser) and S (no browser), then F and Q. Cloud session 1 runs A. Cloud session 2 runs P, then D.
- **PC only:** if the owner prefers, the same streams run one browser stream at a time on the PC (about 3 to 4 times slower).
- **Budget gate before every agent:** `get_usage` and `node tools/agent-slots.mjs`. Over 95 % nothing new starts. Opus 5.5 at high effort only.
