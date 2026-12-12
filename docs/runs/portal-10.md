# Run: portal-10 (project-10 streams P and D: the client portal, then every PDF and email, at 10/10)

Status: audit running (stream P: reviewer live sweep + reviewer code read)
Tier: B overall; A per item (money, payments, client scoping `forClient`, auth)
Usage: (filled from `node tools/model-audit.mjs` after each agent run)

Session: cloud session `portal-10`, branch `design/portal-10` (from origin/main e4902fc), sub-branches `fix/portal-10-*`. Plan: [project-10](project-10.md) (on `design/site-10` until the main session merges it); prompt: [cloud-parallel-2026-12-12](cloud-parallel-2026-12-12.md) "Task 2". Copy file: [07-ZX](../07-content-appendix/ZX-portal-10.md).

## Brief

**Owner (2026-12-12):** "make the whole project 10/10 on every aspects … the bar is very high as per the industry standards." Streams P and D of project-10.

**PRD areas:** the client portal (PRT-*), documents and PDFs (DOC-*, ADM-INV-*), email (NFR email, M7.2).

**Scope P (first):** `apps/portal` (SPA; `apps/portal/worker` only for defects the screens expose): sign-in and callback, home, projects, shared files, invoices and pay (Razorpay, Stripe, PayPal in `GATEWAY_TRANSPORT=stub`), pay-return, receipts, offers and the emailed offer link `/o`, "I've paid", profile, requests, not-found; signed-in and emailed-link paths; every state (empty, loading, error, offline, success, long data, many rows).

**Scope D (after P's audit is written):** `packages/pdf` (every layout: proposal, estimate, certificate, tax and export invoice, proforma, credit and debit notes, advance invoice, supplier duplicate, receipt, statement, deed; long data, both currencies, page breaks per `visual/layout-audit.spec.ts`), `packages/email` and the `apps/jobs` email templates (HTML and plain text, dark-mode clients, 07 copy). Rendering local only.

**Gates (project-10 "What 10/10 means"):** WCAG 2.2 AA (axe 0 at 1440/768/375 px, both themes; keyboard, 200 % zoom, 320 px reflow, forced colours, text spacing 1.4.12, reduced motion); every state designed; docs/06 rules (tokens only, DateField/FormField/DataTable, 44 px targets, the in-app theme over the OS theme); no defect 320–1920 px; code quality; tests for every rule touched; Free-plan budgets (portal Worker ≤ 200,000 bytes with a 180,000 plan line (main session, 2026-12-12), jobs ≤ 1,000,000).

**Fence:** `packages/ui`, `packages/core`, `packages/db`, `packages/auth`, `apps/web`, `.github` are not edited here (changes go to "Follow-ups (for 12)" with the exact change). `apps/admin` belongs to `admin-10`. No migrations. Sealed layouts: a change to what a seal covers needs a new layout version.

**Order:** (1) audit: reviewer with browser (live sweep) + reviewer without browser (code); (2) copy questions in 07-ZX; (3) fixes (designer for screens, builder for logic; Tier A items get the analyst's early check); (4) reviewer re-check, second review after any critical or high. P first, then D.

**Done:** review APPROVE; every finding fixed or kept with a reason; `pnpm check` and `pnpm test` green on the tip after merging origin/main; PR opened with `tools/cloud-pr.sh`.

## Worker bytes

| Worker | main (e4902fc) | this branch |
|---|---|---|
| portal | 165,670 bytes, startup 28.9 ms (ceiling 200,000, plan line 180,000; owner 2026-11-07, M7.5 L47) | |
| jobs | 892,032 bytes, startup 83.9 ms (limit 1,000,000) | |

## Audit P (findings)

## Audit D (findings)

## Messages from the main session
- 2026-12-12 15:40 IST: the portal's limits are a 200,000-byte ceiling and a 180,000 plan line (owner 2026-11-07, M7.5 L47, no split); the 150,000 in the prompt was out of date, so the follow-up is dropped. A fix that would pass 180,000 stops and asks. USAGE 31 at 2026-12-12T15:40+05:30.

## Questions for the owner

## Builder report

## Designer report

## Review

## Integration notes

## Lead decisions (for 13)

## Proposed CLAUDE.md text

## Follow-ups (for 12)
- **A plain local build copies `.dev.vars` into `dist/`** (`check-spa-headers.mjs` catches it and fails the build, so it can't ship); measuring locally needs the file moved aside. Known since AU45; a build-side fix (exclude it from the Vite plugin's output) is still open.

## Handover
