Status: audit running (reviewer live sweep + reviewer code read)
Tier: B (items touching money, tax, payments, client scoping, staff auth or deletion are Tier A: analyst early check first)
Usage: (filled from `node tools/model-audit.mjs` after each agent run). Readings: USAGE 23 at 2026-12-12T15:17+05:30 (audit agents started); USAGE 33 at 2026-12-12T15:55+05:30

# Run: admin-10, project-10 stream A (every admin screen at 10/10)

Cloud session `admin-10`, branch `design/admin-10` from `origin/main` (e4902fc6). Plan: [project-10](project-10.md) on `design/site-10` (owner, 2026-12-12); shared rules: `docs/runs/cloud-parallel-2026-12-12.md` "Task 1" on `design/site-10`. Copy file: [07-ZW](../07-content-appendix/ZW-admin-10.md).

## Brief

**Goal (owner, 2026-12-12):** every admin screen at 10/10 against project-10's gates ("What 10/10 means"):
- **Accessibility:** WCAG 2.2 AA; axe 0 violations at 1440, 768 and 375 px in both themes; keyboard, 200 % zoom, 320 px reflow, forced colours, text spacing (1.4.12), reduced motion; NVDA on Chrome for the main flows where possible (not available in a cloud session: recorded as not verified).
- **Visual and UX:** no defect from 320 to 1920 px, light and dark, the in-app theme over the OS theme; every state designed (empty, loading, error, offline, success, long data, many rows); docs/06 rules (tokens only, `DateField`, `FormField`, `DataTable`, 44 px targets, text ≥ 12 px).
- **Code:** lint and types clean, tests for every rule touched, no dead code or duplicated helpers; Worker budgets unchanged or within ceilings.

**Scope:** `apps/admin` only: the SPA (`apps/admin/src`) and, only for defects the screens expose, `apps/admin/worker`. Every route under `apps/admin/src/routes` in every role that sees it (Owner, Accountant, Staff) and every state.

**Not ours (fence):** `packages/{ui,core,db,auth}`, `apps/web`, `.github` (PC); `apps/portal`, `apps/jobs`, `packages/{pdf,email}` (cloud session portal-10). A fix that needs them goes under "Follow-ups (for 12)" with the exact change. No migrations in this run. Workflows need the owner's yes.

**Order:** (1) audit: a reviewer with the browser sweeps every screen live; a reviewer without a browser reads the code of the same area; (2) copy questions as one numbered page in 07-ZW; (3) fixes: shared components first, designer for screens, builder for logic (Tier A items: analyst early check first); (4) reviewer re-check of every gate, a second review after any critical or high finding.

**Done:** reviewer APPROVE, no open finding at any severity except copy waiting on the owner, `pnpm check` and `pnpm test` green on the branch tip after taking `origin/main` in.

**Agents:** at most 2 at once, at most 1 with a browser (`TECHAUST_PORT_OFFSET=0`); sub-branches `fix/admin-10-<step>`.

## Questions for the owner

(none yet)

## Audit

(the live sweep L* and the code read C* arrive here: numbered, with severity, screen, width/theme, screenshot path and suggested fix)

### From the security stream (S, PC; message from the main session, 2026-12-12 15:55 IST; full text `docs/runs/security-10.md` on `design/site-10`)
- **S-M1 (medium):** `apps/admin/public/_headers` sends no `X-Frame-Options` (CSP `frame-ancestors 'none'` only), so securityheaders.com likely grades A, not A+. Fix: `X-Frame-Options: DENY` in the `/*` block; `scripts/check-spa-headers.mjs` requires it for admin only (the PC adds web, portal-10 adds portal).
- **S-L1 (low, Tier A):** the refund id the Owner types (`packages/core/src/schemas/payments.ts:179`, `text(255)`) goes into the gateway URLs in `apps/admin/worker/gateway/{razorpay,stripe,paypal}.ts` unchecked and unencoded (GET only, Owner with step-up; ASVS 2.2.1). Fix: check the format per gateway in the admin route (Razorpay `rfnd_…`, Stripe `re_…`, PayPal `[A-Z0-9]{1,64}`) and `encodeURIComponent` it in the clients; the core schema is fenced (follow-up if wanted). Analyst early check.
- **S-L3 (low, Tier A):** `/auth/salt` (`apps/admin/worker/auth.ts:464-474`) returns stored `pw_params` for real accounts and `DEFAULT_PARAMS` for unknown ones; equal today, but a change of the defaults would reveal which accounts exist (ASVS 6.3.8). Fix: derive the fake parameters like the fake salt, or pin a test that fails when they differ. Analyst early check.
- S-M2 (staff can't change their own password) waits for the owner's decision: not started.

## Lead decisions (for 13)

| Date | Decision | Who | Where |
|---|---|---|---|

## Proposed CLAUDE.md text

(none yet)

## Follow-ups (for 12)

(none yet)

## Worker bytes

| Worker | main e4902fc6 (2026-12-12) | branch tip | ceiling |
|---|---|---|---|
| admin front | 123,612 bytes, startup 30.5 ms | | 150,000 |
| admin API | 573,964 bytes, startup 74.3 ms | | 800,000 |
| admin finance | 440,538 bytes, startup 70.7 ms | | 800,000 (plan line 500,000) |
| admin invoices | 581,356 bytes, startup 90.3 ms | | 800,000 (plan line 650,000) |

Measured in the cloud session: `pnpm --filter @techaust/admin build` (vite build), then `check-spa-headers` and `worker-budget.mjs` per Worker. Locally the plain build copies each Worker's `.dev.vars` into `dist/` and `check-spa-headers` refuses it (as designed); the copies were deleted from `dist/` before the budget run. The SPA's largest lazy chunks are the password-strength dictionaries (1.2 MB and 428 KB, loaded only by the password screens).

## Handover

2026-12-12 15:20 IST: run file created; audit agents starting.
