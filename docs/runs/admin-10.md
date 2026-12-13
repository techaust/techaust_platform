Status: PR READY https://github.com/techaust/techaust_platform/pull/236
Tier: B (items touching money, tax, payments, client scoping, staff auth or deletion are Tier A: analyst early check first)
Usage: (2026-12-13) reviewer review 2 + re-check of b7 claude-opus-5-5/high, skills code-review, security-review (harness failed), frontend-design:frontend-design loaded in its first run on 2026-12-12 (model-audit flags its resumed 2026-12-13 run as "no skill loaded" because the skills were loaded before midnight); designer d2 claude-opus-5-5/high, skills frontend-design:frontend-design, dataviz (same: loaded at its start on 2026-12-12, flagged on the resumed part); builder b7 claude-opus-5-5/high, skills frontend-design:frontend-design; builder b4 claude-opus-5-5/high, skills frontend-design:frontend-design (the Cloudflare skills aren't here); reviewer (review 1) claude-opus-5-5/high, skills code-review, security-review (harness failed), frontend-design:frontend-design; builder b5 claude-opus-5-5/high, skills none (none fits that isn't missing here); designer d2 running; designer d1 claude-opus-5-5/high, skills frontend-design:frontend-design, dataviz (done); builder b4w claude-opus-5-5/high, skills none (`cloudflare:workers-profiling`, `-best-practices`, `web-perf` answer "Unknown skill" here); analyst (b2 early check) claude-opus-5-5/high, skills security-review (harness failed: no `origin/HEAD`); builder b4a claude-opus-5-5/high, skills none (the Cloudflare skills aren't in this cloud session; flagged by model-audit for that reason); reviewer (second live pass) claude-opus-5-5/high, skills code-review (stopped by the 5-hour limit once, resumed); analyst (b1 early check, S-M2 brief) claude-opus-5-5/high, skills security-review (its harness failed: no `origin/HEAD`); reviewer (code read 1) claude-opus-5-5/high, skills code-review (+ its general-purpose helper, opus-5-5/high); reviewer (code read 2) claude-opus-5-5/high, skills code-review; reviewer (live sweep) claude-opus-5-5/high, skills code-review; builder b1 claude-opus-5-5/high, skills none (the Cloudflare skills aren't in this cloud session); 5-hour readings at the starts: 23 % (audit), 36 % (builder b1), 72 % (analyst). Readings: USAGE 28 at 2026-12-13T09:22+05:30 (weekly 78 %); USAGE 20 at 2026-12-13T08:51+05:30 (weekly 76 %; agents only as the task needs); USAGE 7 at 08:21; USAGE 0 at 07:51 (reset); USAGE 84 at 07:21; USAGE 82 at 06:21; USAGE 76 at 2026-12-13T05:51+05:30; USAGE 67 at 2026-12-13T05:21+05:30; USAGE 59 at 2026-12-13T04:51+05:30; USAGE 49 at 2026-12-13T04:21+05:30 (resets 07:40 IST); USAGE 31 at 2026-12-13T03:21+05:30; USAGE 10 at 2026-12-13T02:51+05:30; USAGE 2 at 2026-12-13T02:46+05:30 (reset; next 07:40 IST; builder b4 and the reviewer started); USAGE 91 at 2026-12-13T00:51+05:30; USAGE 90 at 2026-12-13T00:21+05:30 (no new agent until 02:40 IST); USAGE 77 at 2026-12-12T23:52+05:30; USAGE 64 at 2026-12-12T23:22+05:30 (rising ~30 %/h; the 85 % stop expected ~23:55; resets 02:40 IST); USAGE 46 at 2026-12-12T22:51+05:30; USAGE 31 at 2026-12-12T22:22+05:30; USAGE 10 at 2026-12-12T21:51+05:30 (next reset 02:40 IST); USAGE 0 at 2026-12-12T21:44+05:30 (reset; analyst and designer started); USAGE 96 at 2026-12-12T20:17+05:30; USAGE 93 (main session, 19:15 IST; no new agent until the 21:40 IST reset); USAGE 85 at 2026-12-12T18:21+05:30; USAGE 83 at 2026-12-12T18:15+05:30 (no new agent until the 21:40 IST reset); USAGE 69 at 2026-12-12T17:51+05:30 (resets 21:40 IST; no new agent unless needed to finish a running one); USAGE 44 at 2026-12-12T17:21+05:30 (climbing fast: the next agent starts only after the current one finishes); USAGE 14 at 2026-12-12T16:52+05:30 (resets 21:40 IST); USAGE 0 at 2026-12-12T16:45+05:30 (reset; the second live pass and builder b1 resumed); USAGE 96 at 2026-12-12T16:22+05:30 (no new agent until the main session posts a reading after the 16:40 IST reset; the earlier "reset at 16:40" note was premature); USAGE 72 at 2026-12-12T16:15+05:30; USAGE 61 at 2026-12-12T15:52+05:30 (received after the 16:00 reading; window resets 16:40 IST); USAGE 36 at 2026-12-12T16:00+05:30; USAGE 23 at 2026-12-12T15:17+05:30 (audit agents started); USAGE 33 at 2026-12-12T15:55+05:30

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

### Fix step b1 (builder): logic and state, Tier A parts first

Sub-branch `fix/admin-10-b1` from `origin/design/admin-10`, own worktree. The live sweep's findings (L*) come later and go mostly to the designer; this step takes the logic and state findings of the code read and the security stream. Every finding below is described in full under "Audit"; fix each, with a test wherever the rule is testable (worker tests in workerd; pure `src/lib` modules in the same pool; e2e only where nothing else can prove it). Commit per item or small group (`fix(admin): … [ADM-…]`), at least every 20 minutes, and push the sub-branch.

**Order (Tier A first, then stop for the analyst's early check):**
1. **Worker (Tier A):** S-L3 (`/auth/salt` fake parameters derived like the fake salt, or a test pinning stored defaults to `DEFAULT_PARAMS`: pick the derivation if it is small and keeps the timing the same, else the test, and say which); S-L1 (refund id shape per gateway in the admin route, 400 with a named code, `encodeURIComponent` in the three gateway clients; tests per gateway); S-M1 (`X-Frame-Options: DENY` in `apps/admin/public/_headers` `/*`; `scripts/check-spa-headers.mjs` requires it **for admin only**, as a per-app rule that the PC and portal-10 can extend; a `?raw` test of the admin file like `apps/portal/worker/headers.test.ts`).
2. **SPA, Tier A (money, payments, staff auth, deletion):** C3 (sign-out failure stays signed in and says so: 07-ZW S2), C6 (stale "Show more" answers dropped after a reset; credit-held and reconciliation), C7 and C8 (invoice editor autosave stops on a refused save and shares the documents editor's in-flight bookkeeping), C9 (step-up expiry cleared on sign-out and a new sign-in), C27, D1, D2, D3 (07-ZW S5), D4 (a 409 `stale_version` reloads the panel's data, then says so), D5, D6, D7 (reuse the approved `PAY_ERRORS` lines), D10, D14, D16, D22, D23. Logic only: where the fix needs a visible state (an inline error, focus), use the existing shared parts (`FormField`, `ErrorSummary`, `LoadFailed`, `states.tsx`) and leave new visual design to the designer.
3. **Stop and report** for the analyst's early check of steps 1–2 (`git diff origin/design/admin-10...fix/admin-10-b1`).
4. **After GO, SPA, Tier B:** C4 (dialog `close` event keeps React state in step; Escape while busy), C2 logic (Ctrl+K / Cmd+K replaces "/", 07-ZW S1; the hint text as "[Placeholder]" until S1 is approved), C10 (a loader's own exception is a screen error, not "offline"), C11 logic (server refusal vs network: 07-ZW S3), C13 and D19 (dead lines removed: 07-ZW S4), C14 (ids from `useId`), C15, C16 and C18 (one shared "Show more" pager hook over `lib/keyset-pages.ts`, with busy state, a guard against double clicks, stale-answer drop, and an inline error with Try again; move the fifteen hand-rolled pagers onto it), C19 (lead note busy), C21, C22 (a 401 on fetch-based PDF reads goes to sign-in), C23 (uploads keep `details`), C24 (one money formatter name), D9, D15, D17, D18, D20 (07-ZW S7).

**Copy:** only lines in 07-ZW; an unapproved line shows "[Placeholder]" in code until the main session approves it (the lead tells you). Never invent other words; report what is missing.

**Fence change (main session, 2026-12-12 19:15 IST):** portal-10 owns four lines in `apps/admin` that mirror its approved email copy: `src/lib/invoice-send.ts:411` and `:430` (preview text X27, X31), `src/lib/invoice-send.test.ts:385` and `src/lib/offers.test.ts:182` (the plain-text URL on its own line). Never edit them; keep changes in those files away from them (this branch hasn't touched the three files so far). **Fence update (22:55 IST):** portal-10 also owns `src/lib/invoice-send.test.ts` around lines 364–376 (the email data object gains `paid`, `settled`, `bank`) and X30's sentence " Your client portal shows any other ways to pay." at `src/lib/invoice-send.ts:411`/`:430`. **Ours after portal-10 merges:** the send dialog's email preview follows `paid`/`settled`/`bank` as the real email does (X45 wording on a settled document; no bank sentence when `bank` is ""). **Fence:** never edit `packages/*`, `apps/web`, `apps/portal`, `apps/jobs`, `.github`, migrations, CLAUDE.md, 12, 13, CHANGELOG. If a fix needs one, stop that item and report the exact change.

**Done for b1:** every item fixed or reported with a reason; `pnpm --filter @techaust/admin typecheck`, `pnpm --filter @techaust/admin test` and `pnpm lint` (once, at the end) green through `bash tools/heavy.sh --log …`; the four admin Worker byte counts from the build's `worker-budget.mjs` in the report (delete `dist/*/.dev.vars` before `check-spa-headers` locally); the report appended to this run file under "Builder report b1" with files, commands and results, what wasn't verified, open questions.

### Fix step d1 (designer): screens, accessibility and the visual findings

Sub-branch `fix/admin-10-d1` from `origin/design/admin-10` (b1–b3 are merged there, e0ad3ee onwards), own worktree, `TECHAUST_PORT_OFFSET=0`, the one browser. Load `frontend-design:frontend-design` if this session has it (it hasn't so far: say so) and `dataviz` for the dashboard tiles and charts. Shared components first, then by area. Every finding below is written in full under "Audit" (live sweep L*, second live pass M*, code reads C* and D*).

- **Shell and shared parts first:** L2 (search open below 1024 px: hidden controls out of the tab order, `inert`), L3 and L11 and C25 and D11 (one shared way to keep focus somewhere sensible: a busy button keeps focus (`aria-disabled` + guarded handler instead of `disabled`), and after an action removes its control or a dialog/panel swaps content, focus goes to the next sensible element, e.g. the section heading or the row's successor), L5 (rail at 1280–1440 × 900: every item reachable, nothing cut, no overlap with "Collapse menu"), L6 and M11 and D24 (44 px targets for row links and the convert "Open" button), L7 (tab strips: scroll with an edge cue or wrap; no cut label), L9 and C5 (forced colours: the current nav item and the selected tab keep a visible mark; the rail's wordmark stays visible), L10 (toasts at 375 px: smaller, never over the field just edited; M9's toast over the panel), C1 (unit and currency words for screen readers in `NumberUnit` and every `.money-in` field: 07-ZW S8), C4 and C12 and D26 (status lines that mount with their text; the busy dialog's Escape), C17 and D13 (errors shown in place, not only in a toast; focus or announce them), C20 (the optional-fields line on every form with an optional field), C26 (lines tables a Tab stop only when they scroll), D12 (invite and sign-in field errors focused and announced), D21, D25, L19 (focus on the first enrolment step and sign-in), L4 (sign-in empty fields with the app's own errors: builder wires S15; check it).
- **Areas:** L8 (statement tiles with crore amounts at 768 px), L13 (the editable line's Tax cell labels CGST/SGST or IGST), L14 (no stale "Add at least one line." while a line saves), L20 (the Send panel's wrapped section links overlap: hit areas must not cover each other), L21, L22, L23 (data-request steps: not fake checkboxes), L24 (care plan hours bar at 320 px), L25 (dashboard on a phone: activity rows capped with "Show all", Reports and usage reachable), L26, L27, M2, M3, M4 (S30), M5, M6, M7 (S41: read-back and review line; Tier A: the amount sent is unchanged, only shown), M8 (S31), M9 (focus after Send lands on a visible element, scrolled into view, not under the toast), M10 (S32), M11 and M12 (S33, S34; with the builder's convert logic), M13 (S40), M14 (the code field isn't an error before the first try), D8 (check the builder's S6 split shows as two messages in the right places).
- **S-M2 screen:** the "Password" section in `routes/account.tsx` on the builder's b2 logic (brief "S-M2 brief", copy 07-ZW S19–S28).
- **Gates for each screen you touch, then for every route** (reuse the audit scripts in `/tmp/claude-0/s/999591512705/scratchpad/admin-10-audit/` and `admin-10-audit-2/`; Owner, Accountant, Staff and Sales): axe 0 at 1440, 768 and 375 px in both themes (in-app theme against the opposite OS theme), no sideways page scroll 320–1920 px, keyboard and visible focus, forced colours, text spacing 1.4.12, 200 % zoom, reduced motion, 44 px targets, text ≥ 12 px. Screenshots under `.logs/admin-10/shots-d1/`.
- **Tests:** extend `apps/admin/e2e/sweep.spec.ts` so CI's sweep covers 375 and 1440 px besides 768 and 1024, and a 320 px reflow check (no sideways scroll) on every route; pure tests for any new `src/lib` logic.
- **Copy:** only 07-ZW lines (approved ones as written; unapproved show "[Placeholder]"). **Fence** as for the builder. Commit and push at least every 20 minutes and at each finished screen; stop every dev server before reporting; report under "## Designer report d1" (files, commands and results, screenshot paths, placeholders left, skills loaded, not verified).

## Questions for the owner

- **Q-A1 (to the main session): who builds the password-change alert email?** **Answered 2026-12-12 16:15 IST by the main session:** portal-10 builds it (it owns `apps/jobs` and `packages/email`); admin writes the audit row and queues the existing `{kind: "staff.alert", auditId}` on `EMAIL_QUEUE` in the same batch as the password change, like the other staff alerts.
  - **The audit action (for portal-10): `alert.2fa_change` with `summary.change = "password_changed"`**, not a new action. Reason: the retention scrub of alert summaries after 13 months and its guard trigger (migration 0079, `ALERT_ACTIONS_0079` in `packages/db/src/dp-shared.ts`, used by `retention.ts`, `triggers-data-protection.ts` and `backup-scope.ts`) cover only `alert.new_device`, `alert.2fa_change` and `alert.lockout`; a new action would need a migration and a fenced change before its `ua`/`city`/`country` could be scrubbed. portal-10 adds `password_changed` to `CHANGES` in `apps/jobs/src/staff-alerts.ts` with its own 07-G-style body; the core message schema (`staffAlertMessage`) carries only `{kind, auditId}`, so core needs no change.
  - **Until portal-10's template is on main:** `processStaffAlert` reads the row, finds `alert.2fa_change` with an unknown `change`, logs `staff_alert.ignored {why: "change"}` and returns `"ignored"`; `apps/jobs/src/queue.ts:286-287` then acks the message. Nothing fails or retries; the email is simply not sent, and the audit row stays. No merge sequencing needed for safety; for the email to reach staff, portal-10's change must be on main before (or with) the production deploy.

**Answers:** 2026-12-12 16:00 IST, the main session's lead approved 07-ZW S1–S8 as written under the owner's delegation for staff-only lines: S5 dropped if an approved 07-ZI/07-ZM line already says it; S6's `{reason}` must end with a full stop; C20 reuses the approved optional-fields sentence. 2026-12-13 06:00 IST: batch 8 approved (S48 as written; S49 changed to "The file is empty. Choose another file."). 2026-12-13 04:00 IST: batch 7 approved as written (S47). 2026-12-13 03:45 IST: batch 6 approved as written (S45 on sign-in, invite and Your account › Password; S46 once the made document is issued, S34's draft lines before). 2026-12-13 00:20 IST: batch 5 approved as written (S24's revision, S42, S43, S44). 2026-12-12 17:25 IST: batch 4 approved as written (S6's correction, S19–S28, S30–S41; the no-new-words decisions stand, S38 counts from the confirmation day); S-M2 notes: S26 is the sign-in's own counter and lockout, no second lock; S24 is checked on the server (the new password's client hash under the stored salt against the stored hash), never in the browser. 2026-12-12 16:50 IST: S12–S18 approved as written (S13 never shows a guessed number, the fallback line instead; S17 uses an already plural tab name as it is), and the lead decisions for live C2, C8, C9 accepted; further staff lines in one batch near the end of the live passes. 2026-12-12 16:45 IST: S9–S11 approved as written (S9 on the Payments panel only, other screens keep the current line; S10 names Razorpay, Stripe and PayPal as the admin does).

## Audit

(the live sweep L* and the code read C* arrive here: numbered, with severity, screen, width/theme, screenshot path and suggested fix)

### From the security stream (S, PC; message from the main session, 2026-12-12 15:55 IST; full text `docs/runs/security-10.md` on `design/site-10`)
- **S-M1 (medium):** `apps/admin/public/_headers` sends no `X-Frame-Options` (CSP `frame-ancestors 'none'` only), so securityheaders.com likely grades A, not A+. Fix: `X-Frame-Options: DENY` in the `/*` block; `scripts/check-spa-headers.mjs` requires it for admin only (the PC adds web, portal-10 adds portal).
- **S-L1 (low, Tier A):** the refund id the Owner types (`packages/core/src/schemas/payments.ts:179`, `text(255)`) goes into the gateway URLs in `apps/admin/worker/gateway/{razorpay,stripe,paypal}.ts` unchecked and unencoded (GET only, Owner with step-up; ASVS 2.2.1). Fix: check the format per gateway in the admin route (Razorpay `rfnd_…`, Stripe `re_…`, PayPal `[A-Z0-9]{1,64}`) and `encodeURIComponent` it in the clients; the core schema is fenced (follow-up if wanted). Analyst early check.
- **S-L3 (low, Tier A):** `/auth/salt` (`apps/admin/worker/auth.ts:464-474`) returns stored `pw_params` for real accounts and `DEFAULT_PARAMS` for unknown ones; equal today, but a change of the defaults would reveal which accounts exist (ASVS 6.3.8). Fix: derive the fake parameters like the fake salt, or pin a test that fails when they differ. Analyst early check.
- S-M2 (staff can't change their own password) waits for the owner's decision: not started.

### From the security stream: S-M2, the owner's decision (main session's message, 2026-12-12 16:05 IST)
- **S-M2 (medium, Tier A staff auth): build it.** Staff change their own password in Your account: `POST /auth/password` on the **front** Worker, action `account.own`, TOTP step-up; the browser runs Argon2id on the current and the new password as sign-in does; the Worker checks the current password, stores the new one, ends the member's other sessions and writes the audit row and the staff alert in one batch. New staff lines in 07-ZW for the main session's approval. Analyst drafts the brief, then the analyst's early check.
- **Fence note (lead):** the staff alert email is sent by `apps/jobs/src/staff-alerts.ts` (portal-10's area), which knows only `alert.new_device`, `alert.2fa_change` (changes `recovery_code_used`, `recovery_codes_regenerated`, `reset_by_owner`) and `alert.lockout`, and acks anything else as "ignored"; its template lives in `packages/email` and its message schema in `packages/core` (PC). A password-change alert written by admin would therefore be dropped until jobs, email and core learn it. Asked the main session who takes that part (see "Questions for the owner").

### From the code stream (Q, PC; main session's message, 2026-12-12)
- **Q1 hand-written IST "today"** (wait for core `istIsoDay` on main; follow-up until the main session says it is there): `ms + 19_800_000` in `src/lib/payments.ts:612`, `routes/payments/notices-tab.tsx:323`, `routes/payments/refund-parts.tsx:72,249,252`, `routes/payments/refunds-tab.tsx:26,219`, `routes/reconciliation.tsx:54`; local `toIsoDate(istDate(x))` in `worker/{care.ts:148, deeds.ts:436, recon.ts:50, refund-flow.ts:118, refunds.ts:218, report-delivery.ts:59, report-revenue.ts:54, time-logs.ts:139}` and `src/routes/time.tsx:55`.
- **Q2 dead exports to delete:** `src/lib/documents.ts:291` `bellRequest`, `:504` `docName`; `src/lib/invoices.ts:699` `numberCell`; `src/lib/leads.ts:66` `serviceLabel`; `src/lib/m73-reports.ts:412` `shareOf`; `routes/documents/money.tsx:258` `untitledOr`; `routes/documents/parts.tsx:31` `LIST_CRUMB`; `routes/settings.tsx:82` `groupLabel`; `routes/settings/kit.tsx:236` `useFocusNew`; `worker/credit-held.ts:23` `CREDIT_HELD_PAGE`; `worker/gateway/messages.ts:176` `gatewayErrorOf`; `worker/invoice-model.ts:83` `NOT_A_DRAFT`, `NOT_AN_INVOICE`; `worker/payment-messages.ts:47` the two `VOID_PAYMENT_*_LINE`; `worker/quote-model.ts:43,71` `NOT_DRAFT`, `SCHEDULE_INVALID`, `SCHEDULE_STEPS_MAX`, `SECTIONS_PARSE_MAX`.
- **Q3 rules re-written inline:** `worker/deeds.ts:524` → core `deedSchedulesEditable`; `worker/refunds.ts:221` and `routes/payments/refunds-tab.tsx:28` → `z.enum(REFUND_STATUSES)` from core; a test pinning the SQL `IN ('requested','processing')` lists (`gateway/refund-events.ts:44`, and `packages/db/src/refunds.ts`, tested from admin) to core `OPEN_REFUND_STATUSES`.
- **Q4 Biome infos:** 2 × `useTemplate` in `worker/reports.test.ts:105,108`.
- **Q5 optional when touched:** split `src/api.ts` (2,633 lines) by area and `worker/clients.ts` by tab; replace the copy-gate boilerplate in `src/lib/copy-*.ts` (all switches on).

### Live sweep (L1–L27): reviewer claude-opus-5-5/high with the browser, 2026-12-12, on e4902fc6
The live sweep's own "C1–C10" are copy questions (not the code read's C findings); they are 07-ZW S12–S18 and the lead decisions there.

Base: main checkout, branch design/admin-10 (origin/main e4902fc6 + run file). Local dev server only (`node scripts/dev.mjs admin`, port 5173), local D1, sample data only (@example.test).
Roles enrolled over the API (Node argon2 + TOTP, the global-setup way): Owner, Accountant, Staff, Sales (Sales added: core ROLES has four roles; the brief named three).
Sample data: E2E_SAMPLE (2 clients, project, care plan, 5 invoices incl. void, credit note, draft debit note, export), plus by the API: 2 proposals + 1 estimate (one by Sales), a client with a 100-character legal name, an Owner payment of ₹98,76,54,321.00 (confirmed), 2 Staff payments (pending: approvals), a grievance request with a 70-character address, 56 extra leads (paging, one 90-character company name), 4 email log rows.
Scripts: /tmp/claude-0/s/999591512705/scratchpad/admin-10-audit/ (sweep.mjs, analyze.mjs, setup.mts). Raw results: results/*.jsonl there.

Severity: critical / high / medium / low. An accessibility failure or a brand break is at least high; a visible defect at least medium.

**Counts:** 0 critical, 5 high (L1, L2, L6, L20, L24), 10 medium (L3, L5, L7, L8, L9, L11, L12, L13, L15, L17), 12 low (L4, L10, L14, L16, L18, L19, L21, L22, L23, L25, L26, L27); 10 copy questions (C1–C10).
**Grouping:** L1–L11 shared components and shell; L12–L16 invoices, documents, payments, audit log and approvals (L15 and L16 sit there by numbering); L17–L19 sign-in and invite; L20–L27 by area as named. Then copy questions, what couldn't be verified, and what passed.

#### Shared components and shell

##### L1. HIGH: every screen has the same page title, "TecHaust Admin"
- Screen and role: every route, every role, every width and theme. The sweep read `document.title` on 87 routes × 6 combinations and got one value.
- Problem: WCAG 2.4.2 Page Titled (Level A). Browser tabs, history, bookmarks and the screen-reader announcement after a route change can't tell "Invoices" from "TH/INV/2627/0002" or "Settings › Tax". Focus does move to the h1 on navigation, which helps, but it doesn't replace the title.
- Cause: `apps/admin/index.html:12` holds the static `<title>TecHaust Admin</title>`, and nothing in `apps/admin/src` sets `document.title` (grep: no hits outside `approvals.tsx`, where it is a data field).
- Fix: one hook in the shell (or each route's `handle`) sets `<page h1> · TecHaust Admin`, and records get their number or name (for example "TH/INV/2627/0002 · Invoices · TecHaust Admin"). Add an e2e assertion to the sweep that the title is unique per route.
- Evidence: `results/owner.jsonl` (`title` field); any shot under `.logs/admin-10/shots/sweep/`.

##### L2. HIGH: below 1024 px, the open search hides the bell and the account button, but Tab still lands on them (focus can't be seen)
- Screen and role: every screen, every role, at 375 and 768 px (the folded search, `button "Search"` in the top bar), in both themes.
- Problem: open the search and press Tab twice. Focus goes to "Notifications" and then to "Account", both drawn under the widened search input (`elementFromPoint` returns the INPUT and `.gsearch__fold`). The focus ring is invisible. This breaks WCAG 2.4.11 Focus Not Obscured (Minimum, AA) and 2.4.7. A keyboard user who presses Enter there opens a menu they can't see.
- Shots: `.logs/admin-10/shots/flows/search-375-open.png`, `search-375-tab2-bell-hidden.png`, `search-375-tab3-account-hidden.png`.
- Cause: `apps/admin/src/components/shell/global-search.tsx` (the folded/open state) covers `.topbar__end`, which stays in the tab order (`components/shell/app-shell.tsx:131-134`).
- Fix: while the folded search is open, mark `.topbar__end` (and the menu button and logo) `inert`. Or make the open search a modal (native `<dialog>`, as the drawer is) that returns focus to the Search button. Add an e2e step: open the search at 375 px, Tab through it, and assert that focus stays inside the search or the Close button.

##### L3. MEDIUM: a failed submit leaves keyboard focus on `<body>` (buttons are `disabled` while busy)
- Screen and role: sign-in (`/`, signed out) at 375 dark, any role. The same pattern is in 198 `disabled={busy|saving|pending}` buttons across `apps/admin/src` (grep), so every form that answers with a server refusal and doesn't move focus to its notice is affected.
- Problem: type a wrong password and press Continue. The button becomes disabled while "Checking…", focus drops to `<body>`, and when the error arrives ("Invalid email, password or code", `role="alert"`, so it is read out) focus doesn't come back. The next Tab starts again at the top of the page. This is WCAG 2.4.3 (focus order) and the docs/06 §5.3 ErrorSummary rule ("receives focus").
- Shots: `.logs/admin-10/shots/signin/flow-wrongpw-375-dark.png`.
- Cause: `apps/admin/src/routes/sign-in.tsx:210-215` (`disabled={busy}` on the submit button); the error `Notice` at `:150-159` takes no ref and no focus.
- Fix: use `aria-disabled="true"` plus a guard in the submit handler, instead of the `disabled` attribute, on submit buttons that hold focus, so focus stays on the button. Or move focus to the error notice (`Notice` already takes a `ref`) when a request fails. Do it once in a shared submit-button helper. Check the dialogs (ConfirmDialog `components/confirm-dialog.tsx:118-125`) the same way.

##### L4. LOW: on the sign-in password step the browser's native "Please fill out this field." bubble shows, not the app's own field errors
- Screen and role: `/` signed out, every width and theme. The code and recovery steps use `noValidate` with the app's own errors; the password step doesn't (`apps/admin/src/routes/sign-in.tsx:161`).
- Problem: docs/06 §5.4 says errors appear below fields in `danger`, with an icon. The native bubble is unstyled, disappears after a few seconds, and is in the browser's language.
- Shot: `.logs/admin-10/shots/signin/flow-empty-375-dark.png`.
- Fix: add `noValidate` and the app's "Enter your email" and "Enter your password" field errors with an error summary, like the other forms. Copy question: the empty-field lines.

##### L5. MEDIUM: at 1440×900 and 1280×900 the side rail cuts "Emails" in half and hides "Settings" (Owner)
- Screen and role: every screen, Owner (the longest menu: 19 items), 1280–1920 px wide at a 900 px tall window, both themes.
- Problem: the rail's list scrolls inside a fixed-height column above "Collapse menu". At 900 px tall, "Emails" is cut by the footer border and "Settings" is below the fold with no scroll cue. This is a visible defect on the most common laptop size. Keyboard users do reach Settings, because the list scrolls on focus. A hit test (`hitsweep.mjs`) also shows that the centre of the half-visible "Settings" link at 1280×900 belongs to the "Collapse menu" button: clicking what looks like Settings collapses the rail instead. This happens on every page with the expanded rail.
- Shots: `.logs/admin-10/shots/sweep/owner-1440-light-emails.png` (rail bottom), `owner-1440-light-home.png`.
- Fix: tighten the group gaps and the item height to fit 19 items in about 760 px, or move "Collapse menu" into the scrolling list. If neither fits, add the edge fade the app already uses for scroll regions (`components/scroll-cue.tsx`).

##### L6. HIGH: some row links in data tables are only 15–35 px tall (the project rule is 44 px)
- Screen and role: Settings › Email › Emails (`/emails`), where the "To" link opens an email: 15 px tall at 1440 (one line) and 35 px at 768 (two lines), Owner. Requests (`/requests`), where the request-type link opens a request: 256×15 px at 1440, Owner and Staff. Both themes.
- Problem: these are the row's primary link (not inline text in a sentence), and they have no hit layer (`::before`/`::after`: none, measured with `elementFromPoint`: 16 px of vertical hit). Other lists give the name link 44 px (Clients `.person__name`). This breaks CLAUDE.md UI and docs/06 §8 "Targets ≥ 44 px". WCAG 2.5.8 is still met by spacing, but the project rule is stricter.
- Cause: `apps/admin/src/emails.css:28-30` (`.ml-to`, inline, no min height); `apps/admin/src/dp.css:94-96` (`.dp-row-open`).
- Fix: give both the shared row-link treatment the Clients list uses (`display: inline-flex; min-height: 44px; align-items: center`, or a full-row hit layer), and add `/emails` and `/requests` with rows to the sweep's target check.
- Shots: `.logs/admin-10/shots/sweep/owner-1440-light-emails.png` (rows: see `results/owner.jsonl`), `owner-1440-light-requests.png`.

##### L7. MEDIUM: tab strips cut their last label mid-word with no edge cue (Payments, client, project)
- Screen and role: Payments (`/payments`) at 768 px ("Credit at perio…") and 375 px ("All pay…"), Owner and Accountant. A client page at 768 ("Files" at the edge; Care plans, Requests and Activity are off-screen). A project page at 375 ("Dee…"). Both themes.
- Problem: the row scrolls sideways inside its own box (`components/tabs.tsx:23-42`), but nothing shows that more tabs exist. The Reports nav got an edge fade for the same defect (AU22 L4), and tables have `scroll-cue.tsx`. Tabs have neither. This is a visible defect, and a sighted mouse user may never find Refunds or Activity.
- Shots: `.logs/admin-10/shots/sweep/owner-768-light-payments.png`, `owner-768-light-clients_7838ba72_a21f_44e8_b3b2_86160e0ac2b2_tab_statement.png`, `tiles/owner-375-light-projects_60839ee0_f8b9_4603_81d4_ce3e17d06f59_tab_milestones.png`.
- Fix: reuse the scroll cue (edge shade on the side that has more) on `.tabs__scroll`, or let the tabs wrap onto two rows below `md`.

##### L8. MEDIUM: client statement at 768 px: big amounts overflow their tiles and the page scrolls sideways
- Screen and role: a client's Statement tab (`/clients/:id?tab=statement`) at 768 px, both themes, Owner and Accountant. The sample client holds a ₹98,76,54,321.00 payment.
- Problem: the four balance tiles use `repeat(4, minmax(0, 1fr))` from 768 px. "₹98,76,60,221.00" is cut under the next tile, and "−₹98,75,06,821.00" runs past the page: `scrollWidth` 787 > 768. Long data breaks the layout, and this is the one sideways page scroll in 522 Owner page loads.
- Cause: `apps/admin/src/reports.css:796-830` (`.statement-balances`, 4 columns from 768 px, `dd` at `--text-h4`).
- Fix: use 2 columns from 768 px and 4 only from about 1280 px (or `repeat(auto-fit, minmax(13rem, 1fr))`), and let the `dd` wrap or step down a size. Add a nine-digit crore amount to the e2e sample data, so the sweep catches it.
- Shot: `.logs/admin-10/shots/client-statement-768.png`.

##### L9. MEDIUM: forced-colours mode (Windows High Contrast) loses the current-page mark in the side rail, and the rail's wordmark fades out
- Screen and role: every screen and role, 1280 px, `forcedColors: 'active'` emulation, app theme light and dark.
- Problem: the current section ("Invoices", "Clients") is drawn only with a background tint and the 45° cut, which forced colours remove. Its text is the same system link colour as every other item, and only the icon keeps a brand tint. On the forced-light palette the white wordmark in the rail is almost invisible on white. Focus rings, borders, pills and dialogs survive well.
- Shots: `.logs/admin-10/shots/forced/_invoices_id-light.png`, `.logs/admin-10/shots/forced/_clients_id-dark.png` (the logo at top left).
- Cause: `apps/admin/src/shell.css` (`.rail__link[aria-current="page"]`: background and pseudo-element only).
- Fix: an `@media (forced-colors: active)` block: `.rail__link[aria-current="page"] { outline: 2px solid CanvasText; forced-color-adjust: auto }` (or a `Highlight` border-left), and `forced-color-adjust: none` with a `Canvas` backing on the rail brand image (or swap to the on-light lockup). The transparent borders of hit layers show as boxes, and on the client Figures card the "Open the statement" box overlaps the "Collected" row: give those layers `border: 0` in forced colours.

##### L10. LOW: the toasts at 375 px cover a quarter of the screen and can sit over the field just edited
- Screen and role: Payments › Confirm (Owner): a 6-line toast "Payment confirmed. This credit arrived in October to December 2026 … record the advance in GSTR-1 Table 11 by hand." takes 240 px of a 900 px viewport. Settings › Company › Save: the toast sits over "Email on documents" and the "Phone" field.
- Problem: with focus on a field under the toast, WCAG 2.4.11 (focus not obscured) is at risk for up to 6 s. The RA-41 line is long for a toast.
- Shots: `.logs/admin-10/shots/flows/payment-confirmed-375.png`, `settings-company-after-save-375-dark.png`.
- Fix: below `md`, dock toasts at the top under the bar, or give `main` bottom padding equal to the toast height while one shows. Keep toasts to one or two lines and put the long RA-41 sentence in the panel (it already shows there per CLAUDE.md M6.5).

##### L11. MEDIUM: after an action removes the focused control, focus falls to `<body>` (save bar, Confirm, issue)
- Screen and role: Settings › Company › "Save changes" (the save bar disappears once the form is clean). Payments › "Payments to check" › Confirm (the card disappears). Owner, 375 and 1280.
- Problem: after the action `document.activeElement` is `<body>`, so a keyboard or screen-reader user starts again from the top of the page (WCAG 2.4.3). This is related to L3 but has its own cause: the control unmounts.
- Fix: one helper that, after a successful action that removes its control, moves focus to a stable target: the next card's heading, the list's heading, or the form's heading (`tabIndex=-1`, as route changes already do with the h1).
- Evidence: `confirm.mjs` and `settings-save2.mjs` output (focus `body`); shots `.logs/admin-10/shots/flows/payment-confirmed-375.png`.

#### Invoices, documents and payments

##### L12. MEDIUM: the "Issue invoice" confirmation names neither the client nor the amount
- Screen and role: an invoice draft (`/invoices/:id`) › Issue invoice, Owner, every width.
- Problem: docs/06 §5.3 ConfirmDialog says that for money and irreversible actions the dialog states a "summary (document, client, amount, what happens)". The issue dialog shows "TH/INV/2627/[ ]", the series sentence and the code field, with no client name, total or due date. The Payments "Confirm this payment" dialog does show amount, client, date and UTR, so the two are inconsistent.
- Copy question: the example in the dialog says "for example TH/INV/2627/0001" when the next number in that series is 0003, which reads as if 0001 is what it will get. Current text: "This invoice will get the next number in the series (TH/INV/2627/…, for example TH/INV/2627/0001) and the date 12 Dec 2026."
- Shot: `.logs/admin-10/shots/flows/invoice-issue-dialog-1280-dark.png`.
- Fix: add a summary block (client name and code, total with currency, due date) above the code field, from the draft model already loaded.

##### L13. MEDIUM: the line Tax column shows "₹3,600.00 + ₹3,600.00" with no CGST or SGST label visible
- Screen and role: invoice drafts and proposal or estimate lines (`/invoices/:id`, `/documents/:id`), every width, Owner, Staff and Sales.
- Problem: the final sweep's item 6 was fixed only in the read-only table (`routes/documents/money.tsx:100-118`, hidden CGST/SGST names). The editable line used by every draft invoice, proposal and estimate, `routes/documents/lines.tsx:388` (`<dd>{lineTaxText(...)}</dd>`), still prints a bare "₹3,600.00 + ₹3,600.00" for screen readers. Sighted users also see two equal amounts joined by "+" and can't tell which is which, unless they read the Total card below. 
- Shot: `.logs/admin-10/shots/flows/invoice-issue-dialog-1280-dark.png` (background), `sweep/owner-768-light-documents_01a269ae_0ae6_7fe2_9705_09ca9cd9b3cd.png`.
- Fix: render `LineTax` (money.tsx) in lines.tsx:388 as well, and print "CGST ₹3,600.00 · SGST ₹3,600.00" (small, muted), or use a tooltip-free two-line cell with labels.

##### L14. LOW: while a line is saving, the draft shows the stale blocker "Add at least one line." and empty Taxable and Tax
- Screen and role: invoice draft › Add from the catalogue, Owner, 1280 dark.
- Problem: for about 1.5 s after adding a line, the side panel says "Saving…" and still "Add at least one line.", and the new line's Taxable and Tax cells are blank. The reload shows the right figures. The Total card shows no total while the draft is empty.
- Shot: `.logs/admin-10/shots/flows/invoice-with-line-1280-dark.png`.
- Fix: hide the blockers list (or grey it with "Checking…") while a save is in flight, and put skeleton bars in the computed cells.

##### L15. MEDIUM: the audit log prints raw machine values (minor units, enum keys, JSON) to the Owner
- Screen and role: Audit log (`/audit`), Owner and Accountant, every width.
- Problem: entries show "Amount (minor units): 98765432100", "Allocations: []", "Parts: [\"lines\"]", "Fields: []", "Total minor: 4720000", "Type: tax_invoice", "Status: pending_verification", "Milestone id: Empty", "Content sha: 6142a15d29e5" and full UUIDs ("Client id: 7838ba72-…"). Everywhere else the app formats money with `Money` (₹9,87,65,432.10) and labels statuses ("Waiting for the owner's check"). Here the Owner has to decode paise and enum names. This is a docs/06 §5.3 `Money` rule and a UX defect, and the CSV export inherits it.
- Cause: `apps/admin/src/lib/audit.ts:402-403` (labels "… (minor units)"), `valueText` `:422-428` (`JSON.stringify` fallback), `factText` `:451`.
- Fix: in `factText`, format `*Minor` keys with the currency in the same summary (`moneyText`), map known enums through the existing label tables (payment status, document type), show `[]` as "None", resolve ids to names where `names` has them (it does for clients), and drop or shorten hashes to "fingerprint …29e5". Copy question: labels for Parts and Fields.
- Shot: `.logs/admin-10/shots/tiles/audit-375-dark.png`.

##### L16. LOW: Approvals opens on an empty "Discount" tab while "Payments" has one waiting; the nav has no count
- Screen and role: `/approvals`, Owner, 1280 light.
- Problem: the first tab is always Discount. With 0 discounts and 1 payment pending, the page says "Nothing waiting for your approval", which is untrue for the page as a whole, and the badge is only on the tab. The side nav shows counts for Requests and Payments' review, but not for Approvals. "Clear filters" shows while only the default "Pending" is chosen. The empty state has no explanation line (docs/06 §5.3 EmptyState: "Explains what goes here").
- Shot: `.logs/admin-10/shots/flows/approvals-1280.png`.
- Fix: open the first tab that has pending items. Word the empty state per tab ("No discount requests waiting"). Add an Approvals count to the nav (`AppShell` `badges`). Hide "Clear filters" when the filters equal the defaults.

#### Sign-in and invite

##### L17. MEDIUM: a malformed invite link says "Check the form and try again" on a page with no form
- Screen and role: `/invite#t=<anything malformed>` (for example a link cut short by a mail client), signed out, every width and theme.
- Problem: the page title "This invite link doesn't work" is right, but the red notice under it prints the API's generic 400 message, "Check the form and try again". The user has no form to check.
- Shot: `.logs/admin-10/shots/signin/invite-bogus-375-dark.png`.
- Fix: map any `/auth/invite/start` failure that isn't a network error to the invite page's own explanation, and drop the generic notice (`apps/admin/src/routes/invite.tsx`). Copy question: whether a cut-short link should say "This link looks incomplete. Copy the whole link from the email."

##### L18. LOW: signed-out pages log two "401 (Unauthorized)" console errors
- Screen and role: `/` signed out (sign-in), every width.
- Problem: the session probe `GET /api/v1/auth/me` answers 401 when nobody is signed in, and the browser logs each one as a console error (two per load in dev; one in a production build without StrictMode). This is noise for any console-clean check, but harmless.
- Fix: optional. `/auth/me` could answer `200 {user: null}` for "signed out", or the sweep can accept it. Lead's call.

##### L19. LOW: the first enrolment step and the sign-in page leave focus on `<body>`
- Screen and role: `/invite#t=…` step 1 (Your name and password) and `/` sign-in, signed out.
- Problem: on load nothing has focus. The other steps move focus to their h1 ("Add your authenticator app"). Keyboard users start from the top of the document (one extra key here, since these pages have no skip link).
- Fix: focus the "Your name" field (invite step 1) and the Email field on sign-in, or the h1, for consistency with steps 2 and 3.
- Shots: `.logs/admin-10/shots/signin/invite-step1-375-dark.png`, `invite-step2-375-dark.png`.

##### L20. HIGH: clicking a section name in the proposal's Send panel opens a different section (the 44 px padding on wrapped inline links overlaps)
- Screen and role: proposal or estimate draft (`/proposals/:id`, `/estimates/:id`), the Send panel line "Write these sections or hide them before sending: Problem and goals, Timeline (milestones), Team (roles).", Owner, Staff and Sales, 375 and 1280 px, both themes.
- Problem: a mouse or touch click on the centre of "Problem and goals" lands on "Team (roles)" from the next line. Playwright clicked the link's centre and focus went to `TEXTAREA#sec-s8-body` (Team (roles)). `elementFromPoint` at the centre of "Problem and goals" returns the "Team (roles)" link at both widths. Each `a.blockers__link` gets `padding-block: (44px − 1em)/2`, so on wrapped lines the later link's padding box paints over the earlier line's link. The same check finds two "Add the text in Catalogue" links whose centre hits another element. This is WCAG 2.5.8 (overlapping targets, so the spacing exception doesn't hold) and a functional defect: the wrong action runs. It came from the final sweep's A14 fix.
- Cause: `apps/admin/src/documents.css:1163-1175` (`a.blockers__link { padding-block: var(--hit-pad) }`).
- Fix: drop the vertical padding on links that sit inside wrapping sentences and accept the inline exception (WCAG allows it, and the comment at `:1154` already relies on it). Or render the section names as a vertical list of 44 px rows ("Write or hide: [Problem and goals] [Timeline] [Team]"), each a block-level target. Add an e2e step that clicks each blocker link's centre and asserts the right section opens.
- Evidence: `overlap.mjs` and `overlap2.mjs` output; shot `.logs/admin-10/shots/flows/send-panel-links-overlap-page-1280.png`.

##### L21. LOW: on a phone the breadcrumb repeats the whole page title above the h1
- Screen and role: client, project and care plan pages at 375 px (all roles that open them). The 100-character client name prints three lines of breadcrumb, then six lines of h1.
- Problem: the breadcrumb's last item (the current page) wraps onto its own line under "Clients >" and duplicates the heading. This wastes the first screen and reads the title twice to screen readers.
- Shot: `.logs/admin-10/shots/tiles/longclient-375.png`, `tiles/owner-375-light-projects_60839ee0_f8b9_4603_81d4_ce3e17d06f59_tab_milestones.png`.
- Fix: below `md`, show only the parent link ("‹ Clients") and drop the current item, or truncate it to one line with an ellipsis (`aria-current="page"` kept).

##### L22. LOW: Time at 375 px: the "Previous" week button's label touches its right border
- Screen and role: `/time`, Owner and Staff, 375 px light.
- Problem: the three week buttons share 309 px. "‹ Previous" fills its box with no inner padding on the right, while "This week" and "Next ›" have room. The entries list nests cards inside a card, so each entry loses 32 px of width.
- Shot: `.logs/admin-10/shots/tiles/owner-375-light-time.png`.
- Fix: below `sm`, use icon-only Previous and Next with visually hidden words (they are already in `.week-nav__word`), or put the three buttons on a 1fr 1fr 1fr grid with `min-width: 0` and smaller inline padding. Drop the outer card border below `md`.

##### L23. LOW: the data-request steps draw empty checkboxes that aren't controls
- Screen and role: Requests › a request (`/requests`, dialog), Owner, 1280.
- Problem: "Acknowledged", "Identity checked" and "Closed" each have a 24 px square identical to an unticked checkbox, but clicking it does nothing (the action is the button below). That invites a click that fails.
- Shot: `.logs/admin-10/shots/flows/request-open-1280.png`.
- Fix: use the timeline's circle style for steps not done (as care plans' "Next billing day" does), or a dashed square, so it doesn't read as a form control.

##### L24. HIGH: at 320 px the care plan hours bar runs out of its card and the page scrolls sideways
- Screen and role: Care plans list (`/care-plans`) and a client's Care plans tab (`/clients/:id?tab=care-plans`), 320 px, Owner (and every role that opens care plans: Staff, Sales, Accountant). Light shot; the cause is theme-independent.
- Problem: in the card's two-column grid, the "Hours this period" cell holds `.plan-hours` with `min-width: 10rem` (160 px). At 320 px the column is about 120 px, so the bar and "0 min of 10 h" stick out 8 px past the card and the viewport: `scrollWidth` 328 > 320. This breaks WCAG 1.4.10 Reflow, and the brief's 320 px gate. It is the only reflow failure in 87 routes at 320 px.
- Cause: `apps/admin/src/care.css:89-94` (`.plan-hours { min-width: 10rem }`).
- Fix: `min-width: 0` (keep `max-width: 16rem` on `.hours`), or let the card's grid drop to one column below `sm` (480 px). Add 320 to the e2e sweep's widths: the sweep covers 375, 768, 1024, 1280 and 1600 only, so this was missed.
- Shots: `.logs/admin-10/shots/reflow-320-care-plans.png`, `reflow-320-client-careplans.png`.

##### L25. LOW: on a phone the dashboard is about 5,000 px tall: 20 activity rows push Reports and Free plan usage to the very end
- Screen and role: Dashboard (`/`), Owner, 320 and 375 px (light and dark).
- Problem: "Recent activity" lists 20 entries before the Reports tile and the usage tile, so the page needs about 12 screens of scrolling to reach them. The Care plan hours tile wraps "Limit reached" under "Active" at 320 px (a 2-then-1 grid).
- Shot: `.logs/admin-10/shots/tiles/home-320.png`, `sweep/owner-375-dark-home.png`.
- Fix: below `md`, show 5 activity rows with "Show more" (or a link to the audit log), and move Reports above Recent activity. Lay the three care counts out as `repeat(3, 1fr)` with smaller labels, or as one row of label and value pairs.

#### Copy questions (current text, screen; nothing here is final wording)

C1. `/invoices` intro: "Tax invoices you've drafted or issued. A number is given only when an invoice is issued, and an issued invoice can't be changed." The list also holds export invoices, proformas, credit notes and debit notes. Copy question: "Invoices, proformas and notes you've drafted or issued…"?
C2. `/proposals` and `/estimates` both show the h1 "Proposals and estimates", while the side nav has two items, "Proposals" and "Estimates", and the record pages' breadcrumbs say "Proposals" or "Estimates". Copy question: should the nav be one item, or the h1 follow the item clicked (with the Type filter preset)?
C3. Issue invoice dialog: "This invoice will get the next number in the series (TH/INV/2627/…, for example TH/INV/2627/0001) and the date 12 Dec 2026." The example number isn't the next one (it was 0003). Copy question: "…the next number in the series, TH/INV/2627/0003 if no other invoice is issued first…" (see L12).
C4. Invite page with a malformed link: the notice "Check the form and try again" (see L17). Copy question: the line for a cut-short or mistyped link.
C5. Sign-in empty fields: no app wording exists for an empty email or password (the browser's "Please fill out this field." shows; L4). Copy question: "Enter your email address." and "Enter your password."
C6. Audit log labels: "Amount (minor units)", "Total minor", "Parts", "Fields", "Content sha", "Milestone id: Empty" (L15). Copy question: plain labels, for example "Amount", "Changed parts", "Text fingerprint", "Milestone: none".
C7. Approvals empty state: "Nothing waiting for your approval", shown on the Discount tab while the Payments tab has one waiting (L16). Copy question: per-tab lines ("No discount requests waiting.").
C8. Settings › Email › Emails breadcrumb: "Settings › Email › Emails". The log is reached from the side nav item "Emails" but sits under "Email" settings in the breadcrumb, so the trail and the nav disagree. Copy question: "Emails" alone, or "Settings › Email › Email log".
C9. Account page: there is no way to change your own password or authenticator. Every member must ask the owner for break-glass. Copy and feature question for the owner: whether "Change password" belongs on Your account (it would be a Tier A staff-auth task, not copy only).
C10. Payments › Confirm toast: "Payment confirmed. This credit arrived in October to December 2026. If it was more than ₹1,000 over an invoice, or never on one, GST on it was due when it arrived: record the advance in GSTR-1 Table 11 by hand." This is long for a toast (L10). Copy question: a short toast plus the full line in the payment panel. VERIFY WITH CA/LEGAL is not needed for the wording; RA-41 is already settled in 08-C.

#### What I could not verify, and why

- NVDA, JAWS and VoiceOver: no screen reader in a cloud session. Announcements were checked only through roles and live regions (`role="alert"` and `status` on notices and toasts, `aria-current`, the h1 focus on route change).
- Real browsers other than Chromium (Firefox, Safari, mobile Safari or Chrome on a phone), and real 200 % browser zoom. Zoom was emulated as a 640×450 CSS viewport at device scale 2. Forced colours were Chromium's emulation (`forcedColors: 'active'`), not Windows High Contrast themes.
- PDFs: local dev has no jobs Worker or Browser Run, so every PDF panel shows "The PDF couldn't be made. Try again." or "PDF being prepared…". PDF layouts, the PDF ready state and the PDF download weren't checked.
- Emails, reminders, receipts and the digest: no jobs Worker or SES locally. The email log screens were checked with 4 hand-inserted rows only.
- Gateways (Razorpay, Stripe and PayPal links, refunds through a gateway, reconciliation with settlements): no stub data was loaded, so those screens were seen in their empty states only (axe 0, no reflow faults). Refund, credit-held and reconciliation flows with data weren't exercised.
- Step-up on bank details, gateways, retention switch, register exports and invite: the dialogs opened. Only issue (Owner) and payment confirm (with an earlier step-up still valid) were completed end to end. Report exports with step-up weren't run.
- Proposal send and accept, convert to invoice, credit and debit note issue, void and withdraw, deed, legal hold set and release, erase or anonymise: not run as flows (they need jobs, sends or would destroy sample data). Their pages were swept (axe, reflow, targets) as rendered.
- Production build behaviour: the sweep ran on the Vite dev server (React StrictMode doubles every request; that and my parallel scripts caused 33 transient `429` rows in the Owner sweep, which were re-checked on separate sessions and are not findings).
- The 1920 and 1024 px widths: scripted (no sideways scroll, no small text) with screenshots, and I eyeballed only the dashboard and an invoice at 1920.
- Touch: targets were measured; no real touch device.

##### L26. LOW: at 1024 px, the project page's facts strip misaligns its second row, and the top-bar search placeholder is cut
- Screen and role: a project page (`/projects/:id`) at 1024 dark, Owner. The search placeholder is cut at 768–1024 px on every screen.
- Problem: the facts strip puts Client, Owner, Start date and Target date in four columns, then Budget and Currency in two wider cells whose dividers don't line up with the row above. The Budget cell gets a left border the Client cell doesn't have. The search placeholder reads "Search leads, clients, projects, documents and p".
- Shot: `.logs/admin-10/shots/tiles/milestones-1024-dark.png`.
- Fix: keep the strip on one grid (`repeat(auto-fill, minmax(10rem, 1fr))`) so the cells wrap into the same columns. Shorten the placeholder below `lg` (copy question: "Search" or "Search records"), or let the field grow.

##### L27. LOW: with WCAG 1.4.12 text spacing applied, the catalogue's "Not on the website" pill pushes the page 8 px sideways at 375 px
- Screen and role: Catalogue (`/catalogue`), Owner, 375 light, with line height 1.5, letter spacing 0.12em, word spacing 0.16em and paragraph spacing 2em injected.
- Problem: the pill `span.spill.spill--neutral` doesn't wrap (`white-space: nowrap`), so it ends at 383 px and `scrollWidth` 383 > 375. That's a 1.4.12 failure, though a small one. The other 13 screens checked (1280 and 375) kept everything, except intentional one-line and two-line clamps (`svc-name__short`) and visually hidden labels.
- Shot: `.logs/admin-10/shots/spacing/_catalogue-375.png`.
- Fix: let the pill row wrap (`flex-wrap: wrap` on `.pill-row`) and allow `white-space: normal` on `.spill` below `sm`.

#### What passed (for the record)

- axe-core (wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa and best-practice): **0 violations** on 87 routes for the Owner at 1440, 768 and 375 px in light and dark, with the OS theme set opposite. Accountant, Staff and Sales: 0 at 1440 light and 375 dark (87 routes each). Dialogs opened (record payment, issue, confirm payment, invite, convert lead, catalogue picker, request): 0. 1,234 page loads in all.
- In-app theme over the OS theme: `data-theme` matched the chosen theme on every load. The logo follows `data-theme`.
- No sideways page scroll at 375, 768 (except L8), 1024, 1440 and 1920 px. At 320 px, only L24.
- No text under 12 px anywhere. The paragraphs under 16 px are hints and meta lines at 14 px, as the type scale intends.
- Reduced motion: the drawer animation and skeletons are static under `reduce` (no running animations).
- Keyboard: skip link first and working; route change focuses the h1; the drawer and every modal trap focus, close on Escape and return focus to their opener; filter chips have 44 px hit layers; the focus ring is visible in both themes and in forced colours; no obscured focus except L2.
- Error states: a 500 JSON or 502 HTML answer shows "This didn't load. Something went wrong. Try again in a moment." with Try again. A network failure shows "You seem to be offline…". A 429 is retried silently with the skeleton kept (by design, M7.5 L32). The 404 page and "You don't have access" pages render for every refused route and role, with no crash and no console error.
- Form validation: every create form (lead, client, project, care plan, catalogue item) shows the error summary with focus and field errors.
- Hit test: apart from L20 and the rail in L5, no control's centre activates another control (`hitsweep.mjs`, 63 routes at 1280 and 375).

### Second live pass (M1–M14): reviewer claude-opus-5-5/high with the browser, 2026-12-12, on design/admin-10
Its copy questions Q1–Q11 are 07-ZW S30–S41 (batch 4). Notes from its `code-review` helper on the run file, checked by the lead: S-L1's shapes were the clients' existing regexes moved into one file and `pyr_` is accepted (`apps/admin/worker/gateway/refund-ids.ts`), so nothing changes there; D8 was done in b1's Tier A part; 07-ZW S6 misquoted the approved "Extension recorded." (corrected in batch 4).

Base: main checkout, branch design/admin-10. Local only: `node scripts/dev.mjs admin|jobs|portal` (offset 0), local D1, `GATEWAY_TRANSPORT=stub`, sample data only (@example.test).
Scripts: /tmp/claude-0/s/999591512705/scratchpad/admin-10-audit-2/. Shots: .logs/admin-10/shots2/.
Scope: the flows the first pass (audit-live.md, L1–L27) could not run. Not re-reported: L1–L27, C*, D*.
Note: the shared 5-hour usage was at 96 % when this pass started; findings are saved one by one.

**Counts:** 0 critical, 2 high (M9, M11), 8 medium (M2, M3, M4, M5, M7, M8, M10, M12), 4 low (M1, M6, M13, M14); 11 copy questions (Q1–Q11).

#### Findings

##### M1. LOW (tooling, not a screen): in a cloud session the jobs Worker can't reach the admin Workers, so `pay-simulate.mjs` "succeeds" but nothing is paid
- Where: local dev, `node scripts/dev.mjs admin` + `node scripts/dev.mjs jobs` at offset 0, Linux cloud VM.
- What: the Vite plugin (1.67.0) registers the admin Workers under `~/.config/cloudflare/dev-registry/v5/`, while the jobs `wrangler dev` reads `~/.config/.wrangler/registry/`. Jobs prints `ADMIN_GATEWAY … [not connected]`, the hook answers 200 `{"ok":true}`, and the queue logs only `{"ev":"queue.error","queue":"techaust-local-leads","error":"Error"}`; the payment never lands. Probably why the first pass saw the gateway screens empty only.
- Proof: restarting jobs with `WRANGLER_REGISTRY_PATH=MINIFLARE_REGISTRY_PATH=/root/.config/cloudflare/dev-registry/v5` gives `[connected]` and the simulated payment is confirmed with receipt TH/RCT/2627/0001.
- Cause: `scripts/dev-ports.mjs:134` (`registryEnv`) sets a shared path only for non-zero offsets; at offset 0 each tool keeps its own default.
- Fix: in `registryEnv`, set both variables to one path at every offset (or to the Vite plugin's v5 default at 0), and print a warning from `pay-simulate.mjs` when the queue errors. Not Tier A (dev tooling).

##### M2. MEDIUM: Payments panel, a paid link: the "Payment link" card stops 78 px short of the panel, and "Earlier links (1)" has no disclosure cue
- Screen and role: invoice page, Payments panel, after a Razorpay link was paid (TH/INV/2627/0003), Owner; 1440 light and dark, 375 dark.
- What: (a) `.pay-link` has `max-width: 40rem`, so at 1440 its right edge (952 px) doesn't line up with the "Credit held" box above or the payments table below (1031 px); after the link is paid the card holds only a heading and the summary, so it reads as an empty box. (b) The summary "Earlier links (1)" is `display: inline-flex`, which drops the disclosure triangle: it looks like plain grey meta text, not a control (44 px tall, so the target itself passes).
- docs/06 (panel alignment, one grid per panel); WCAG 3.2.4 / usability (a control that looks like text). Not an axe failure (axe 0).
- Shots: `.logs/admin-10/shots2/flows/paid-rzp-1440-light-crop.png`, `paid-rzp-375-dark-tiles.png`.
- Cause: `apps/admin/src/payments.css:933` (`max-width: 40rem`) and `payments.css:1028` (`.pay-link__earlier > summary`, no marker or chevron).
- Fix: drop the max-width (or apply it to the text inside, not the card); add a chevron icon that turns on `[open]` to the summary. When the only content is the earlier links, show the paid line ("Paid on 12 Dec 2026") in the card instead of an empty head.
- Tier A: no (presentation of a payment panel only).

##### M3. MEDIUM: Payments panel at 1440: a card or PayPal payment's facts are squeezed into a 108 px "How it was paid" column (13 lines), the Payment ID wraps over 5 lines, "Proof awaited" and "Attach proof" break over two lines
- Screen and role: invoice page, Payments panel, USD export invoice TH/EXP/2627/0001 paid by Stripe (stub), Owner; 1440 light and dark. The 375 layout (label/value pairs) is fine.
- What: the panel is 728 px wide and the `table.pay-lines` has seven columns (99/108/85/75/114/99/148 px). The Stripe facts (S14: "INR credited by Stripe ₹3,36,000.00 (about ₹84.00 per USD; not the GST rate)", the fee and its GST) wrap to 13 lines in the second column while the row's other cells are one line, so the row is ~300 px tall with most of it empty. The Payment ID (`pi_…`, 40 characters in the stub; real `pi_` ids are 27) wraps over 5 lines. Same for a Razorpay payment (its id repeats inside "How it was paid", M6.2 design, and in Payment ID).
- docs/06 §5.4 (DataTable: one fact per cell, no cramped columns); a visible defect.
- Shot: `.logs/admin-10/shots2/flows/paid-stripe-1440-light-crop.png` (375: `paid-stripe-375-dark-crop.png`, fine).
- Cause: `apps/admin/src/routes/payments/gateway-parts.tsx:123-147` (`OnlineMode` puts every fact in the cell) inside the seven-column `pay-lines` table (`routes/payments/panel.tsx`).
- Fix: switch the panel's table to the stacked label/value layout below the panel's own container width (a container query at ~52rem, not the viewport), or move the gateway facts to a full-width row under the payment (`<tr class="pay-lines__facts"><td colspan=7>`). Keep `Proof` and `Receipt` cells `white-space: nowrap`.
- Added evidence (same squeeze, another component): a USD proforma with a PayPal payment waiting (TH/PI/2627/0001), 1440 light: the waiting row (`li.pay-waiting__row--proforma`, `routes/payments/panel.tsx:750-800`) gives "Paid online, tax invoice to follow" about 90 px, so it breaks over 4 lines beside its icon and the PayPal id over 5, while "Confirm by issuing the tax invoice" takes 284 px. Shot `pp-pending-1440-light-crop.png`. Fix the same way: the facts on their own full-width line, the action under or beside the amount.
- Tier A: no (layout of payment facts; the figures are right).

##### M4. MEDIUM (raised from low): the invoice's "Refund" button sits in the "Credit held" box but refunds this invoice's payment, not the credit; with no credit it stands alone in an empty grey bar
- Screen and role: the same Payments panel, Owner, all widths. With no USD credit held, the "Credit held" box keeps its tinted background and shows only the Refund button (an INR invoice shows "Credit held: ₹98,76,69,321.00" beside it).
- What the Owner sees: a lone "Refund" in a box with no label; it isn't clear whether it refunds this invoice's payment or the client's credit.
- Shot: `paid-stripe-1440-light-crop.png` (bar under Balance).
- Fix: when credit is 0, either name the source ("Refund a payment on this invoice") or move Refund to the payment row it acts on. Copy question Q1.
- Added evidence: on TH/INV/2627/0003 the box reads "Credit held: ₹98,76,69,321.00 [Refund]"; the button opens "Refund money to the client · Payment received ₹47,200.00 … This refund needs a credit note first", i.e. the invoice's Razorpay payment, not the ₹98 crore credit beside it (shot `refund-credit-1-1440-light.png`). An Owner who means to return the credit is sent to draft a credit note on a paid invoice.
- Fix: put the invoice-payment Refund on the payment row (or label it "Refund a payment on this invoice") and keep the credit box for credit actions ("Use credit", a link to the client's credit refund).
- Tier A: yes (refund path; the action is right, the placement misleads).

##### M5. MEDIUM: after a refund, the Payments panel's tables spill 38 px past the panel's border at 1440 (both themes); with the stub's long ids the page scrolls 85 px sideways at 1280 and the Receipt column is cut
- Screen and role: invoice page, Payments panel of TH/EXP/2627/0001 after a $500 refund through Stripe (credit note first), Owner; 1440 light, 1280 dark.
- What: the new "Refunds" table (`div.rf-block` > `table.pay-lines.rf-lines`, columns 99/113/133/68/189/180 px; "Refunded on 12 Dec 2026" and "Record INR amount" don't wrap) has a min-content width of 781 px. `section.pay-panel` is a grid whose track is `auto`, so that grid item widens the track past the 720 px content box and drags the payments table with it: the Receipt link, "Record INR amount" and "Bank extended the date" sit 25–38 px outside the panel's border, over the gutter. Measured again with a real-length Stripe id (`pi_` + 24): still 38 px over at 1440 (1280 and 1366 then fit). With the stub's 40-character id the overflow is 125 px at 1280: page `scrollWidth` 1365, "TH/RCT/2627/0002" cut to "TH/RC".
- WCAG 1.4.10 (reflow, at 1280 with long ids); docs/06 (panels hold their content); a visible defect.
- Shots: `.logs/admin-10/shots2/flows/refunded-usd-1440-light-crop.png`, `refunded-usd-1280-dark-crop.png`.
- Cause: `apps/admin/src/payments.css` `.pay-panel` grid (no `minmax(0, 1fr)` track) and `apps/admin/src/refunds.css` (`.rf-block` / `.rf-lines` with no `min-width: 0` and nowrap status and action cells); the stacked-card switch at `refunds.css:38` is `max-width: 43.99rem`, just under the 45rem panel at 1440.
- Fix: give `.pay-panel` `grid-template-columns: minmax(0, 1fr)` (or `min-width: 0` on its children), let the refund status line and "Record INR amount" wrap, and raise the refunds' stacked switch to the payments table's 50rem so both tables change layout together.
- Tier A: no (layout), but it's on the refunds screen, so re-check the refund figures stay visible after the fix.

##### M6. LOW: the credit note's final step (preview + authenticator code) doesn't show the reason that will be printed on the note
- Screen and role: "Credit note against TH/EXP/2627/0001" dialog (reached from Refund › "Draft the credit note"), Owner, 1440 light.
- What: after "Issue credit note" the dialog swaps the form for the preview: lines, Taxable, IGST, "Total credited", in words, the reduction line, the rate, "Once issued, this note can't be changed." and the code field. The chosen reason ("Service deficient"), which is printed on the note and is part of the GST record, is not shown; the Owner signs off an unchangeable document without seeing it (the issued note does show "Reason: Service deficient").
- docs/04 ADM-INV notes (reason required and printed); WCAG 3.3.4 (error prevention: review before a legal commitment).
- Shot: `.logs/admin-10/shots2/flows/cn-issue-3-1440-light.png`.
- Cause: `apps/admin/src/routes/invoices/note-dialog.tsx:518` (`NotePreview` gets no reason).
- Fix: print "Reason: {label}" (from `NOTE_REASON_LABELS`, plus the text for "Other") in `NotePreview` above the lines. One-line-ish.
- Tier A: yes (tax document issue confirmation).

##### M7. MEDIUM: refund amounts are typed raw with no grouped read-back and no review step: a ₹9,87,65,432.10 bank-transfer refund was recorded in one click
- Screen and role: payment page `/payments/:id` › Refund (and the invoice page's Refund), "By our bank transfer", Owner, 375 dark and 1440 light.
- What: the amount box shows "98765432.10" exactly as typed (no Indian grouping, no "₹9,87,65,432.10" echo as the date field gives "12 Dec 2026" under its box), and "Refund" records the refund at once: no summary of amount, account, UTR and reason before it is written. A missed or extra digit on a crore-sized amount (the limit hint allows up to ₹98,76,54,321.00) goes straight into the ledger, and a recorded refund can't be edited (only a new entry). The step-up window (10 minutes) was still open, so there was no prompt either.
- WCAG 3.3.4 Error Prevention (Legal, Financial, Data): financial submissions must be reversible, checked, or confirmed; docs/06 money fields (tabular, grouped).
- Shot: `.logs/admin-10/shots2/flows/refund-bank-2-375-dark.png` (filled), result in `/payments?tab=refunds`.
- Cause: `apps/admin/src/routes/payments/refund-dialog.tsx:508-525` (plain `money-in` input, no formatted hint of the parsed value; submit writes at once).
- Fix: under the box, show the parsed amount in words or grouped (`amountText(parsed, cur)` live, as the record-payment dialog should too), and add a confirm step ("Refund ₹9,87,65,432.10 to the account the money came from, NEFT UTRREFUNDSAMPLE01?") for bank, outside and gateway refunds, as the credit note has.
- Tier A: yes (refunds, money).

##### M8. MEDIUM: a "Needs review" item for an unknown link shows no gateway id, so the Owner can't trace the money before "Mark as resolved"
- Screen and role: Payments › Needs review (`/payments?tab=review`), Owner; 1440 light, 375 and 320 dark. Two real items made through the local hooks (`unknown_link`, Razorpay and Stripe).
- What: each row reads "Razorpay · A payment arrived for a link we don't know. · Unknown · – · –". The item's `facts` hold the gateway's ids (`linkId` `plink_…`, `paymentId` `pay_…`; Stripe also `cs_test_…`, `pi_…`, our `checkoutId`) and the amount is null, but none of this is shown anywhere: the row has no detail view, and "Mark as resolved" offers only "Dismiss: nothing to record" with a note. Money that really arrived for a lost or mistyped link can be dismissed without anyone seeing which payment it was. "Try again" answers "Checked again. It still needs review." with a success tick.
- docs/04 ADM-PAY (review items carry the facts to act on); 07-ZI line 20. Not an axe failure (axe 0 at every width).
- Shot: `.logs/admin-10/shots2/flows/review-0-1440-light.png`, `review-retry-1-1440-light.png`.
- Cause: `apps/admin/src/routes/payments/review-tab.tsx:95-145` (renders provider, reason, client, document and amount only; `facts` unused).
- Fix: print the gateway ids from `facts` under the reason (`payment pay_…`, `link plink_…`, mono, copyable), and in "Mark as resolved" repeat them; for Razorpay/Stripe/PayPal link to the dashboard search only if the owner wants it (copy question Q2). Toast tone: neutral (info icon) when the item still needs review.
- Tier A: yes (payments, review of money received).

##### M9. HIGH: after "Send" in "Email payment request", focus lands on "Email again" below the fold and the page doesn't scroll to it (focus not visible); the toast covers that panel
- Screen and role: proforma TH/PI/2627/0003, Emails panel › "Email to client" › tick "Asha Rao (sample)" › Send, Owner, 1440×900 light.
- What: the dialog closes, the Emails panel grows (the new "Asha Rao (sample) · asha.rao@example.test · Sent by … · Queued" block), and focus ends on "Email again" at y = 910, entirely outside the 900 px viewport; nothing scrolls. The "Sent to 1 contact." toast sits over the bottom of the same panel. A keyboard user sees no focus at all; the next Tab moves on from a place they can't see.
- WCAG 2.4.11 Focus Not Obscured (Minimum), 2.4.7 Focus Visible. (Different from L2 and L10: here the focused control is off-screen after a completed send at desktop width.)
- Shot: `.logs/admin-10/shots2/flows/pf-send-2-1440-light.png` (focus measured: `{"label":"Email again","y":910,"h":44,"inView":false}`).
- Cause: the opener "Email to client" is re-rendered as "Email again" and focused before the panel grows (`components/dialog-focus.ts:43-45` `endDialog` focuses the opener at close; the list above it is added afterwards), so the focus-time scroll is lost. The same pattern can hit any panel that grows after its dialog closes.
- Fix: after the send's data reload, call `el.scrollIntoView({ block: "nearest" })` on the focused control (or focus the panel's new status line `Queued. It will be emailed in a moment.` with `tabIndex=-1`, which is what changed). Keep toasts out of the area of the control that took focus (bottom-left, or above the sticky edge).
- Tier A: no.

##### M10. MEDIUM: an accepted estimate has two regions named "Acceptance" (axe `landmark-unique`), the only axe violation on any state reached in this pass
- Screen and role: an estimate after the client accepted it in the portal (TH/EST/2627/0001), Owner; 1440 light and 375 dark (both fail).
- What: the side panel `section.offer-panel--accepted` (`aria-labelledby="acc-h"`, "Acceptance": who accepted, through what, the certificate) and the document's own section `section.doc-sheet__section` "Acceptance" (the 07-N §6 terms text) are both named regions with the same name. A screen-reader user's region list shows "Acceptance" twice with no way to tell the record from the terms.
- axe best-practice `landmark-unique` (moderate); related to WCAG 1.3.1 / 2.4.6. The first pass had 0 axe results on every state including best-practice, so this is new and only appears once a document is accepted. (Rated medium, not high, because it is a best-practice rule, not a WCAG success-criterion failure; the lead may raise it.)
- Shot: `.logs/admin-10/shots2/flows/est-accepted-0-1440-light.png`, `est-accepted-0-375-dark.png`.
- Cause: `apps/admin/src/routes/documents/offer-panels.tsx:96` and the document sheet's "Acceptance" section (`lib/documents.ts:482` label).
- Fix: name the side panel "Acceptance record" (copy question Q3), or give the panel `aria-label` "Client's acceptance" while the visible heading stays.
- Tier A: no.

##### M11. HIGH (as L6, the 44 px rule): after "Create invoice draft", the only way on to the new draft is an "Open it" text link 45×15 px, while "Done" is the big button
- Screen and role: accepted estimate TH/EST/2627/0001 › "Convert to invoice" › "Create invoice draft", Owner, 1440 light (measured 45×15; a second "Open it" at 52×17 in the same state).
- What: the dialog's done state reads "Invoice draft created. ₹59,000.00 to Riverside Traders (sample) · Open it · [Done]". The next step (open the draft to issue it) is a bare 15 px-tall link in its own paragraph; "Done" closes and leaves the Owner on the estimate. WCAG 2.5.8 passes on spacing, but the project's 44 px target rule (CLAUDE.md UI, docs/06) fails, the same rule as L6 (which covers table row links only).
- Shot: `.logs/admin-10/shots2/flows/est-convert-2-1440-light.png`.
- Cause: `apps/admin/src/routes/documents/dialogs.tsx:177-179` (`<p><Link …>{OPEN_IT}</Link></p>`).
- Fix: render it as the dialog's primary action (`className="btn btn--primary"`, "Open the invoice draft", copy question Q4) beside a secondary "Done". One-line for the class.
- Tier A: no.

##### M12. MEDIUM: "Convert to invoice" says "Create an invoice draft … / Invoice draft created." but makes a proforma draft (the default advance mode)
- Screen and role: accepted estimate TH/EST/2627/0001 › Convert, Owner, 1440 light.
- What: the confirm reads "Create an invoice draft from TH/EST/2627/0001 v1?" and the done state "Invoice draft created." The draft made is a **proforma** ("Draft proforma for Riverside Traders (sample)", type Proforma invoice), as the worker intends under the default advance mode `proforma` (`apps/admin/worker/document-convert.ts:98-105`, 08-C RA-17). The Owner is told a tax-invoice draft exists; the difference matters (a proforma is not a GST invoice, its own series, no GST liability until payment).
- docs/07 (copy must state what happens); docs/04 ADM-DOC convert; WCAG 3.3.4 (financial: say exactly what will be created).
- Shot: `.logs/admin-10/shots2/flows/est-convert-1-1440-light.png`, `est-convert-2-1440-light.png`.
- Cause: `apps/admin/src/routes/documents/dialogs.tsx` (`ConvertDialog` title and done line are fixed "invoice" strings; it doesn't read the advance mode).
- Also: the estimate's "Next steps" panel then says "Converted to a draft invoice. Open it" (Owner, Accountant, Staff) and "Converted to an invoice draft." (Sales) for the same proforma: two wordings, both naming the wrong type.
- Fix: name the type the server will make ("Create a proforma draft from …" / "Proforma draft created.") from the tax settings' advance mode, or from the convert answer's `type`. Copy question Q5.
- Tier A: yes (tax document type shown to the Owner).

##### M13. LOW: with a legal hold on, "Data tools" still offers "Erase this lead" and the dialog says nothing about the hold until it is submitted
- Screen and role: lead L-AVG5X with a legal hold set, Data tools › "Erase this lead", Owner, 375 dark.
- What: the page shows "Legal hold is on. Nothing about this record can be erased…", yet the menu offers "Erase this lead" and the dialog opens with the full erase text and reasons. Only after choosing a reason and pressing "Erase lead" does it say "A legal hold stands on this person. Lift it before erasing." (focus moves to that notice, which is good; the server refuses with 409 `legal_hold`, so nothing is lost).
- docs/06 (don't offer an action that can't succeed; say why instead). Usability, not a WCAG failure.
- Shot: `.logs/admin-10/shots2/flows/lead-erase-held-3-375-dark.png`.
- Fix: while the page's hold is on, show the menu item disabled with the reason as its description, or open the dialog with the hold notice first and no form.
- Tier A: yes (deletion path), presentation only.

##### M14. LOW: "Turn on real deletion" shows the authenticator field and an error at the same moment ("Enter the 6-digit code…" in red) on the first press
- Screen and role: Settings › Data retention › Real deletion switch › "Turn on real deletion", Owner without a fresh step-up (owner2), 375 dark.
- What: the first confirm dialog has no code field. Pressing "Turn on real deletion" adds the "Authenticator code" field and, at the same time, marks it invalid with "Enter the 6-digit code from your authenticator app." and a red edge, before the Owner had any chance to type. Other step-up dialogs (Void proforma, credit note, Anonymise contact) show the code field from the start with a neutral hint.
- WCAG 3.3.1 is met (the error is described), but the pattern blames the user for a field that didn't exist; docs/06 forms (errors only after an attempt on that field).
- Shot: `.logs/admin-10/shots2/flows/ret-switch2-2-375-dark.png`.
- Fix: show the code field in the first state of the dialog (as the other step-up dialogs do), or on reveal show the neutral hint and only mark the error after a submit with the field empty.
- Tier A: yes (deletion switch), presentation only.

#### More evidence for first-pass findings (not new findings)

- **L3 / L11 (focus falls to `<body>` after an action):** seen again after every one of these completed actions: creating a payment link (invoice page); "Show" on the refunds register when no step-up was needed (with a step-up the focus goes to the result heading "1 refund read.", so the two paths differ); "Export data" for a lead (download done, toast shown); "Anonymise contact"; issuing a debit note; the "Invite sent" result inside the still-open dialog (focus on `<body>` until the first Tab, so the result isn't announced); Unmatched list switch on Reconciliation. Shots under `.logs/admin-10/shots2/flows/` (`paylink-*`, `refreg-show-*`, `contact-anon2-*`, `dn-3-*`, `invite2-*`).
- **L6 (row links under 44 px):** the new Refunds tab's date links are 79×15 (1440) and 89×17 (375) (`refunds-tab-0-*.png`).
- **L10 (toasts over content):** at 375 the "Proforma TH/PI/2627/0003 withdrawn." toast covers "Download PDF" (`pf-withdraw-3-375-dark.png`); at 1440 see M9.
- **L12 (issue confirmation names neither client nor amount):** also on "Issue proforma" (`TH/PI/2627/` with an empty dashed box, no client, no total).
- **L18 (console errors):** the first "Show" on the refunds register for an Owner without a fresh step-up logs `Failed to load resource: 403 (Forbidden)` (the step-up challenge) as a console error.

#### Copy questions (exact current text, screen; not final wording)

- Q1. Invoice Payments panel, the lone button in the credit box: "Refund" (M4). Name what it refunds?
- Q2. Payments › Needs review, unknown link: "A payment arrived for a link we don't know." and the toast "Checked again. It still needs review." (M8). Add the gateway ids line; wording for it.
- Q3. Accepted estimate, side panel heading "Acceptance" (same as the document's "Acceptance" section, M10). "Acceptance record"?
- Q4. Convert done state: "Open it" (M11). "Open the invoice draft" / "Open the proforma draft"?
- Q5. Convert: "Create an invoice draft from TH/EST/2627/0001 v1?", "Invoice draft created.", "Converted to a draft invoice. Open it", Sales: "Converted to an invoice draft." (M12).
- Q6. Lift legal hold dialog, Reason hint: "What the hold is for, for example the notice or case it relates to. Kept in the hold's history." (the set-hold hint, reused for lifting).
- Q7. Estimate send dialog before numbering: Subject "Estimate: App Rescue and Production-Readiness Audit (… v1)" and "Number … v1" (an ellipsis where the number will go).
- Q8. Issue proforma dialog: "TH/PI/2627/" followed by an empty dashed box (the number to come).
- Q9. Reconciliation › Fetch now toast: "Razorpay has no settlements for that day." (doesn't name the day fetched).
- Q10. Bank payments not ticked: "Confirmed bank payments not yet ticked as seen in the bank statement after 7 days." A NEFT payment received 01 Dec 2026 and confirmed 12 Dec 2026 isn't listed, so the 7 days seem to count from confirmation; say which day?
- Q11. Converted USD proforma still reads "This is not a tax invoice. A tax invoice will be issued when payment is received." beside "Tax invoice TH/EXP/2627/0002 issued for $2,000.00 on 12 Dec 2026." (statutory line on the document; the panel could say it in the past).

#### What I could not verify, and why

- **Deed draft, finalise and signed upload:** a deed needs a project started from an accepted offer, completed and paid in full; the accepted estimate converted to a proforma and no project was made from it, so the deed tab showed only its empty state and checklist ("No deed yet … The project wasn't started from an accepted proposal or estimate …", axe 0). Not run.
- **Proposal send:** the sample proposal "Discovery Sprint" is blocked ("Write these sections or hide them before sending: Problem and goals, Timeline (milestones), Team (roles)"); only the estimate was sent and accepted (accept through the portal's own API, `POST /api/v1/offers/:id/accept`, as the signed-in sample contact; the portal UI itself wasn't driven).
- **Whether the estimate page stays on "Draft" after "Send":** one screenshot 1–2 s after Send still shows Draft with the edit form and the Send button, beside the toast "Sent as TH/EST/2627/0001 v1. Sent to 1 contact." (`est-send-2-1440-light.png`); a fresh load shows Sent. I couldn't repeat it (the only sendable offer was then sent), so it isn't filed. Worth one check: `routes/documents/editor.tsx:590-591` calls `reload()` after the toast.
- **Reconciliation with settlement lines:** the stub's Razorpay settlement endpoint answers an empty day (`apps/admin/worker/gateway/config.ts:90-102`), and hand-inserting settlement rows would need the full recon schema; the settlement detail and matched lines were not seen. Fetch now, the empty states and the three Unmatched lists were checked (axe 0, 1440/375/320).
- **Credit at period end with rows:** no credit crossed a period end in the local data (the period shown ended before the sample payments), so only the empty state.
- **Many rows / "Show more" in the new lists** (refunds, review, advices): fewer than 50 rows each; paging was covered by the first pass on leads.
- **PDF content:** jobs renders a fixed stub PDF locally (`apps/jobs/src/browser.ts:41` `stubPdf`), so every document shows the same fingerprint `8955a2d5e489`; the PDF panels' ready state was seen, the layouts weren't.
- **Emails:** queued and logged by jobs (`offer.send`, `invoice.send`, `staff.notification`); local transport is `log`, so no inbox check.
- **Razorpay refund through the gateway, refund "recorded as made outside", Stripe/PayPal refund failure, chargeback:** only the Stripe gateway refund (after a credit note) and a bank-transfer refund from credit were run end to end.
- **Real screen readers, other browsers, real devices:** as in the first pass (Chromium only).
- The dev registry issue (M1) means earlier local runs may have seen gateway flows silently fail.

#### What passed (this pass)

- axe 0 on every state reached except M10: paid Razorpay/Stripe panels, the refund dialog (both modes), the credit note dialog and its step-up, Needs review with items, the Refunds tab and register (with step-up), proforma issue/void/withdraw, PayPal "Confirm by issuing" with the rate, debit note at crore size, estimate send, convert, legal hold set/lift, lead erase (refused under hold, then done), contact erase and anonymise, data export, retention dry-run report and real-deletion switch, bank details edit, invite, sign out everyone, gateways, reconciliation. Accountant, Staff and Sales on the new states: axe 0 except M10; Sales gets "You don't have access" on invoices, review and refunds.
- No sideways scroll at 1440, 375 or 320 on any state reached, except M5 (1280 with stub-length ids).
- Money: the crore debit note sums correctly (₹1,23,45,678.50 + CGST ₹11,11,111.07 + SGST ₹11,11,111.07, round-off ₹0.36, total ₹1,45,67,901.00, words "One Crore Forty-Five Lakh…"); ₹9,87,65,432.10 shows with Indian grouping in the Refunds tab; USD amounts show "$" with two decimals and the INR facts beside them.
- Step-up: every Owner action that needs it asked for a fresh code when the 10-minute window had lapsed (credit note, void, anonymise, real deletion, refunds register for owner2) and not within it; the code field is focused on reveal.
- Refusals: a held lead's erase is refused with a clear notice that takes focus; a proforma that was emailed can't be voided and the page says so ("Withdraw it instead").
- Keyboard: the refund dialog's Tab order is logical (amount, way, reference, date, date button, paid-to, reason, note, Cancel, Refund) and wraps through the dialog; focus rings visible in dark at 375; Escape closes (first pass).
- Gateways screen: three providers, keys "Configured", the last verified webhook time from the real local hooks, live locked.

### From the main session's review of the PC branch (2026-12-12, after 17:25 IST)
- **P1 NFR-3 (medium): the admin's first-visit JavaScript is over 250 KB gzipped.** Measured on an older build: the `index.html` entry 119,792 bytes, plus the shell chunk every signed-in page loads 225,032, plus the dashboard (the landing page) **259,942**. The PC's new gate in `scripts/worker-budget.mjs` measures entry + shell + the heaviest route and fails over 250,000; admin starts with an allow-list entry that expires in 30 days. Fix in stream A: code-split the heavy parts of the shell and the dashboard (charts, dialogs, rarely used panels load on demand) until the landing route **and** the heaviest route are under 250,000, without removing features; when the PC's PR is on `main`, remove admin's allow-list entry in this PR (the main session sends the file name). Builder step b3.
- **P1 figures (main session, fresh build of `fix/pc-10-core` ff9b5d36, gzipped first visit):** entry 119,818 + shell 105,248 (31 files) = 225,066 before any route; over 250,000 on 12 routes: client 339,845, reports 320,008, project 313,444, invoice 313,191, plan 298,383, payments 291,745, settings 287,684, approvals 282,009, document 270,375, lead 264,208, dashboard 259,990, time 250,797. Target: **every** route under 250,000; the lever is what the shell pulls in statically (dialogs, global search, charts, rarely used panels, large shared modules). The PC gate is in `scripts/worker-budget.mjs` (runs in the admin build) with the allow-list `scripts/spa-budget-allow.json` (admin, upTo 350,000, expires 2027-01-11; a stale entry fails the build): delete admin's entry in this PR once the PC's PR is on `main` and every route is under 250,000. The builder does the splitting now in b3 (SPA code only; no edit of the gate files until the PC's PR is on `main`).
- **P2 refund status lists:** `apps/admin/worker/refunds.ts:128` and `apps/admin/worker/gateway/refund-events.ts:44` use core `OPEN_REFUND_STATUSES` or a test pins them to it (joins Q3).

### From the performance stream (F, PC; `docs/runs/perf-10.md` on `design/site-10`; main session's message, 2026-12-12 ~23:00 IST)
- **F1 (high, NFR-3):** the shell imported `GW_UI`/`REVIEW_CHANGED` from `lib/gateway.ts` (105 KB gz into the shell); clients/:id 339,845; reports, invoice, payments, settings and approvals must keep zod and the full lib modules out of first paint; remove the allow-list entry. **Done by b3** (the shell reads `lib/gateway-nav.ts`; the layout shell is now 15,298 gz) and the lead's commit removing admin's entry: every route under 250,000 (heaviest client 242,179; see "origin/main taken in").
- **F2 (medium):** a signed-out visit to `/` loads the shell and the dashboard before `/auth/me` answers (`main.tsx:61–80`): 57 requests, 380 KB, LCP 4.3 s throttled. Fix: gate the protected branch on the session before any child `lazy` runs (a parent loader that redirects, or the signed-out screens outside the protected tree). Builder b4 (the server still refuses every API call without a session; this is load cost, not access).
- **F3 (low):** `/theme-boot.js` is render-blocking and revalidated on every visit: inline it under a CSP hash (and update `public/_headers` and `scripts/check-spa-headers.mjs`' expectations if needed) or give it a hashed, immutable name. Builder b4.
- **F4 (low):** `/invite` downloads about 836 KB gz of zxcvbn dictionaries on load (`lib/password-policy.ts:31–33`): load them on the first keystroke in the password field (the S-M2 section the same way). Builder b4.
- **F5 (high, CPU, Free plan 10 ms):** the local first call of `PATCH /invoices/:id` and `POST /invoices/:id/advance-invoice` is 5–6 ms, projecting to 11–20 ms cold on staging. Extend the start-up dry runs (`worker/warm-routes.ts`) to both routes and regenerate the warm fixtures (`node scripts/cpu-probe.mjs --write-fixtures` after building admin and jobs; runbook `docs/runbooks/cpu-baseline.md`); keep start-up ≤ 200 ms. Builder b4; measured before/after in the run file.

### Code read, part 1 (C1–C27): reviewer claude-opus-5-5/high, 2026-12-12, on e4902fc6

Base: design/admin-10 (origin/main e4902fc6 + run file), read-only. Paths are under `apps/admin/src/` unless stated.
Skills: `code-review` (ran as a forked helper over apps/admin/src; each of its findings re-verified here, some re-graded). `frontend-design:frontend-design` is not available in this session.

Counts: 0 critical, 3 high (C1, C2, C25), 9 medium (C3–C7, C16, C17, C19, C20), 15 low (C8–C15, C18, C21–C24, C26, C27); 7 copy questions.

Severity: critical / high / medium / low. "Tier A" = touches money, tax, payments, client scoping, staff auth or deletion. "Fence" = the real fix is in a fenced package. No finding here needs a fenced package: every fix is in `apps/admin/src`. Tier A items: C3, C6 (credit at period end), C7, C8, C9, C27.

#### Shared components and app plumbing

##### C1 (high) NumberUnit hides the unit from assistive technology
`components/form.tsx:130-155`. The comment says "the unit is part of the accessible description", but the unit `<span>` is `aria-hidden` and nothing adds it to `aria-describedby`. Screen readers hear "Escalate after, edit text, 6" (months? days?), "Proposals and estimates valid for, 30", "GST rate, 18" without "%". WCAG 1.3.1 / 3.3.2.
Callers: `routes/settings/payment-terms.tsx:215,233`, `routes/settings/tax.tsx:337,515,638,652,661,675`, `routes/settings/retention.tsx:60`, `routes/clients/overview.tsx:547`, `routes/catalogue/editor.tsx:192`.
Scenario: an NVDA user sets "Escalate after" to 6 not knowing the unit is months; "Warn after"'s description says "this long" with no unit either.
Same pattern in the money inputs: `.money-in` puts the currency symbol in an `aria-hidden` span (`routes/projects/parts.tsx:87-96` and 15 inline copies, e.g. `payments/record-dialog.tsx`, `payments/refund-dialog.tsx:505`, `payments/client-credit.tsx:170`, `invoices/types-parts.tsx:1067`, `invoices/note-dialog.tsx:404,454,607`, `advices.tsx:558`, `payments/reductions.tsx:142`), so "Amount to use, edit, 500" never says rupees or dollars on a dialog that can be either (docs/06 §5.3 MoneyInput "shows the currency prefix"). `invoices/note-dialog.tsx:607` also lacks `inputMode="decimal"`.
Fix: give the unit span an id (`${a11y.id}-unit`), drop `aria-hidden`, and append the id to `aria-describedby` inside NumberUnit (or render a visually-hidden unit in the label). One change in the component fixes every caller; add a screen test asserting the description contains the unit.

##### C2 (high) "/" global-search shortcut can't be turned off (WCAG 2.1.4 Character Key Shortcuts, Level A)
`components/shell/global-search.tsx:65-76`. A bare "/" (punctuation, no modifier) anywhere outside a field jumps to search. 2.1.4 requires a way to turn a single-character shortcut off or remap it, or that it works only when the component has focus. Speech-input users (Dragon "slash") and anyone typing into a non-input widget (a focused tab panel, a menu, a chart) get their focus moved.
Fix (pick one): a "Keyboard shortcuts" switch in Your account (stored like the theme, default on) that this listener reads; or require a modifier (Ctrl/Cmd+K, keep "/" only when the switch is on). Update the hint text "Press slash…" (`global-search.tsx:167`) and `.gsearch__key`.

##### C3 (medium; Tier A staff auth) Sign out reports success when the sign-out request failed
`routes/shell.tsx:273-278`: both the success and failure handlers of `api.logout()` call `signedOut("You've signed out.")`. On a network failure or a 5xx the server session and the `__Host-ta_admin` cookie stay valid.
Scenario: a shared PC loses its connection; staff click Sign out, see "You've signed out."; the next person reloads (`api.me()` succeeds) and is in as them.
Fix: success (and a 429, which the server says still clears the cookie) → current line; `network`/5xx → stay signed in and show an error notice ("Sign-out didn't finish. Check your connection and try again.") with Try again; copy question below. Add a test.

##### C4 (medium) Native `<dialog>` can be closed by a second Escape while busy, leaving React state "open"
`components/dialog.tsx:136-144` (and `components/shell/app-shell.tsx:262-273` Drawer). `onCancel` calls `preventDefault()` while busy, but Chromium's close-watcher rules make the next `cancel` non-cancelable when there has been no user activation since the previous one, so a second Escape closes the dialog anyway. Nothing listens to the `close` event: `open` stays true in React, `shownDialogs` keeps the element, the request finishes into an invisible dialog, and the next `open=true` render never calls `showModal()` again (the effect only runs when `open` changes). Same for the step-up dialog (`busy` while checking).
Scenario: Owner confirms a refund (busy), presses Escape twice; the dialog vanishes, the result/refusal is never seen, and reopening the same action may show nothing until the screen re-mounts.
Fix: add `onClose` on `<dialog>`: if React still thinks it's open, either re-`showModal()` while `busy`, or call `onClose()`; drop the element from `shownDialogs`. Test in the dialog-focus test with a fake dialog.

##### C5 (medium) Forced-colours mode loses the "selected tab" and "current page" markers
`screens.css:484-488` draws the open tab with an inset `box-shadow` (removed in forced colours) plus weight 600 vs 500; `shell.css:199-224` draws the current rail item with pseudo-element backgrounds (forced to Canvas) plus weight. In Windows High Contrast only the 500→600 weight difference remains. The brief's 10/10 gate includes forced colours; WCAG 1.4.11/1.3.3 spirit.
Fix: in `@media (forced-colors: active)` give `.tabs__tab[aria-selected="true"]` a real `border-bottom: 2px solid Highlight` (or `text-decoration: underline 2px`), and `.rail__link[aria-current="page"]` `forced-color-adjust: none; background: Highlight; color: HighlightText` (as `.segmented__opt` already does, shell.css:946).

##### C6 (medium) "Show more" answer from before a reset is appended to the new list
`routes/reconciliation.tsx:183-197` (`usePages.showMore`) and `routes/payments/credit-held-tab.tsx:~70` (same shape, keyed by the period select). A key change (a tick, an undo, a new period) clears `more`/`next`, but a pending `showMore` still calls `setMore`/`setNext`/`setMoreStalled` with the old list's page.
Scenario: Owner presses Show more on Unmatched, ticks a row before it returns: page 2 of the old list lands after the refreshed page 1 (rows can show twice, duplicate React keys, the cursor jumps to the old page's `next`). On Credit at period end, rows of the previous GST period are mixed into the newly chosen one (Tier A: a period's figures).
Fix: capture the key (or a sequence ref) at the call and drop the answer when it changed; put the shared shape in `lib/keyset-pages.ts` as one hook (see C30, duplicated pager) with a test.

##### C7 (medium) Invoice editor re-sends a refused draft every 3 seconds forever
`routes/invoices/editor.tsx:182-187`: the autosave guard lacks `s.status === "error"` (the documents editor has it, `routes/documents/editor.tsx:134-146`, plus a retry keyed on `s.rev`). Each failure dispatches a new `s`, the effect re-runs, the draft is still dirty, and another PATCH is scheduled. An `invalid` (client-side) error loops without the network but re-renders every 3 s; the comment above it claims "a refused input waits for the next change".
Scenario: a server 400 on a field leaves the tab PATCHing the same body every 3 s (D1 reads, Worker CPU on the Free plan, the "Not saved" line flickering for screen readers).
Fix: port the documents editor's two effects (guard on `error`, retry on `s.rev`). Tier A (invoice drafts).

##### C8 (low) Invoice editor's in-flight bookkeeping differs from the documents editor
`routes/invoices/editor.tsx:104,129-131,150-169`: `save` awaits only the first in-flight promise, `finally` clears `inflight.current` even when a newer request replaced it, and `saveExtra` never registers its PATCH. Today the Issue/Request buttons are disabled while `s.saving`, so the "stale 409 on our own save" race the helper reported needs an unusual path (a dialog's `prepare()` while an export-field PATCH runs); still, the documents editor fixed the same three gaps (round 3 finding 5, round 4 L5).
Fix: `await waitForInflight(inflight)`, `if (inflight.current === p) inflight.current = null`, and set `inflight.current` for `saveExtra`'s request. Tier A.

##### C9 (low; Tier A staff auth) Step-up expiry survives sign-out and a new sign-in in the same tab
`api.ts:1149-1158`: `stepUpUntil` is set only by `api.me()` and `api.stepUp()`; `signedOut`, the 401 handler (`session.tsx:37-58`) and `totp`/`recovery` never clear it. After a sign-out and sign-in within 10 minutes, `withCode` (`lib/step-up.ts:17-28`) skips the code the person typed into a ConfirmDialog, the server answers `step_up_required`, and the global "Confirm it's you" dialog asks again. The server stays authoritative (no bypass).
Fix: `noteStepUp(null)` in `signedOut`, in the `onUnauthenticated` handler and on a successful `totp`/`recovery`.

##### C10 (low) A loader's own exception reads as "You seem to be offline"
`components/states.tsx:107`: `offline = error instanceof RequestError ? error.code === "network" : true`. Any non-RequestError (a TypeError from an unexpected answer shape, e.g. a 200 with a non-JSON body that `send` turns into `{}` at `api.ts:1253-1265`) shows the offline state and "Check your connection". CLAUDE.md: a server answer is never "offline".
Fix: `offline = error instanceof RequestError && error.code === "network"`; everything else is "This didn't load". Optionally make `send` treat a 2xx whose body didn't parse as a server error.

##### C11 (low) Global search: failure and "no results" are not announced; failure always blames the connection
`components/shell/global-search.tsx:207-216`: "Searching…", "Nothing matches…" and the failure line are plain `<p>`s; only the result count is in the `role=status`. The failure text "Check your connection" is shown for any refusal (a 5xx, a 429). Fix: route all four messages through the one status line; distinguish `network` from other errors via `RequestError.code` (copy question below).

##### C12 (low) The bell's error line is inserted with its live region
`components/shell/top-menus.tsx:295-299`: `<p role="status">` is mounted together with its text, which many screen readers don't announce. Fix: keep the region always rendered and change only its text.

##### C13 (low) Payments still carries an "arrives in milestone" entry; unknown sub-paths show "isn't built yet"
`components/shell/nav.tsx` (payments item, `arrives: { milestone: "M6.1–M6.5", … }`) with `routes/shell.tsx:322-329` and `main.tsx:135`. `/payments/a/b` (no route) falls to `Section`, which sees `arrives` and renders "Payments isn't built yet · Arrives in milestone M6.1–M6.5". Payments is the only item with `arrives`, so `ComingSoon` and the `arrives` field are otherwise dead.
Fix: remove `arrives` from Payments; then `ComingSoon`, `NavItem.arrives` and the `Section` branch can go (unknown section paths → `NotFound`).

##### C14 (low) Fixed element ids in shared components
`components/form.tsx:72-73` (`error-summary-title`), `components/data-table.tsx:229-231` (`page-size`), `:294-298` (`filter-q`), `:320-321` (`chips-${g.key}`). Two ErrorSummaries on one page (a settings form plus a dialog form) or two FilterBars repeat ids; `aria-labelledby` then names the wrong one. Fix: `useId()` in each.

##### C15 (low) FilterBar's toggle controls its own container
`components/data-table.tsx:291,308-313`: `aria-controls={groupsId}` points at the `<section>` that contains the toggle itself. Fix: wrap the chip groups and `extra` in a `<div id>` and point `aria-controls` at it.

##### C16 (medium) Approvals "Show more" has no busy state and swallows failures
`routes/approvals.tsx:401-412` and `routes/invoices/issue-queue.tsx:187-198`: `onClick={async () => { const r = await …approvals(…); setMore(…) }}` with no `disabled`, no `aria-busy`, no `try/catch`.
Scenario: a double click appends the same page twice (duplicate React keys, the same request listed twice); a failed read is an unhandled rejection: nothing on screen, nothing announced, and the button looks dead.
Fix: use the shared keyset "Show more" hook (C18) or at least `loadingMore` + `disabled` + an on-screen error line.

##### C17 (medium) Errors that appear only in a toast (docs/06 §5.3 "never the only place an error appears")
Examples: `routes/leads/lead.tsx:366` (note not saved), `:380` (stage not changed), `routes/leads/board.tsx:120` (move failed; the card snaps back), `routes/settings/email.tsx:79` (test email not sent), `routes/audit.tsx:132` (export stopped), `routes/projects/deed.tsx:769`, and every "Show more" failure (`routes/reconciliation.tsx:192`, `payments.tsx:364`, `payments/credit-held-tab.tsx:75`, `payments/refunds-tab.tsx:56`, `projects/notes.tsx:72`, `projects/files.tsx:154`, `projects/client-tabs.tsx:35`, `time.tsx:579`, `requests.tsx:102`, `invoices/client-tab.tsx:34`, `care/client-tab.tsx:34`, `documents/client-tab.tsx:34`, `clients/requests.tsx:47`, `leads/board.tsx:141`, `advices.tsx:223,324,694,880`). `milestones.tsx:110,129` does it right (a `failure` line plus the toast).
Scenario: the error toast leaves after 10 s; a person who looked away sees the note still in the box (lead note) or a list that silently stopped, with no reason on screen.
Fix: the shared "Show more" foot (C18) gets an inline error line beside the button (`KeysetFoot` already has a live line); the lead note/stage, test email and audit export each get a `Notice tone="error"` next to their control, the toast kept as the echo.

##### C18 (low) Fifteen hand-rolled "Show more" pagers
`reconciliation.tsx:153-197`, `payments.tsx:326-367`, `payments/credit-held-tab.tsx:43-79`, `requests.tsx:52-105`, `clients/requests.tsx:25-50`, `clients/contacts.tsx:64-100`, `projects/notes.tsx:51-75`, `projects/files.tsx:65-157`, `projects/client-tabs.tsx:~25-40`, `time.tsx:~570-580`, `invoices/client-tab.tsx:~25-35`, `care/client-tab.tsx:~25-35`, `documents/client-tab.tsx:~25-35`, `invoices/issue-queue.tsx:81,187-198`, `approvals.tsx:~380-412`, `leads/board.tsx:~126-145`. Each re-implements `more`/`next`/`loading`/dedupe/reset with small differences, which is where C6 (stale answer after reset), C16 (no busy/catch) and C17 (toast-only error) come from; only `requests.tsx` keys its answer to the list it was asked for.
Fix: one `useShowMore(load, key)` in `lib/keyset-pages.ts` (sequence-guarded, dedupe by id, `loading`, `error`, `empty = showsEmpty(...)`), rendered through `KeysetFoot`; tests in `lib/keyset-pages.test.ts`.

##### C19 (medium) Lead note can be posted twice
`routes/leads/lead.tsx:351-367,732`: "Add note" is disabled only while the box is empty, not while the request runs; a double click or a second Enter sends two `addLeadNote` calls with the same text (two identical activity rows; notes are append-only).
Fix: a `busy` state (disabled + `aria-busy` + "Adding…"), and keep the text on failure with an inline error (C17).

##### C20 (medium) Forms with optional fields but without the one-line "All fields are needed unless marked optional" (docs/06 §5.4, owner decision 2026-10-24)
Missing in: `routes/leads/new.tsx` (8 optional fields, `<form>` at :114), `routes/leads/lead.tsx` (follow-up and contact forms), `routes/settings/company.tsx`, `routes/settings/flags.tsx`, `routes/settings/tax.tsx` (LUT form), `routes/clients/overview.tsx` (details/billing edit), `routes/time/entry-dialog.tsx`, `routes/projects/milestones.tsx` (milestone dialog), `routes/documents/dialogs.tsx`, `routes/invoices/types-parts.tsx` (advance dialog), `routes/payments/review-tab.tsx`, `routes/payments/notices-tab.tsx`, `routes/payments/parts.tsx` (proof picker), `routes/care/terms-fields.tsx` when used in the plan's terms-change dialog. Present in: clients/new, projects/new, care/new, catalogue/new and service, payments/record-dialog, requests/log, settings/bank and kit, advices (ZN `formIntro`), deeds.
Fix: one shared `<FormNote />` (text in one constant, copy owner-approved already) placed at the top of each form/dialog that marks optional fields; a screen test could list the forms.

##### C21 (low) Time CSV export: its own download code revokes the URL in the same tick
`routes/time/export.tsx:72-80` builds the link and calls `URL.revokeObjectURL` straight after `click()`; every other download uses `saveFile` (`lib/reports-api.ts:122-131`, revokes after 1 s). Some engines (older Firefox, Safari) drop the download. Fix: `saveFile(csvBlob(timeCsv(all)), name)`.

##### C22 (low) Fetch-based PDF reads don't route a 401 to the sign-in screen
`lib/reports-api.ts:97-120` (`pollStatementPdf`) and `lib/invoices-api.ts:470-489` (`askSupplierCopy`) call `fetch` directly; a 401 `unauthenticated` becomes "couldn't be read"/"failed" instead of "Your session has ended" (every `send` and the XHR uploads call `unauthenticatedHandler`). Fix: export a small `noteUnauthenticated(status, code)` from api.ts and call it in both.

##### C23 (low) XHR uploads keep only code and message from a refusal
`api.ts:1722-1730` (`uploadFile`), and the same shape in `uploadPaymentDoc` (~2547) and `uploadSignedDeed` (~2627): `new RequestError(status, code, message, requestId)` drops `fields` and `extra.details` (`retryAfterS`, `reason`, …) that `send` copies through `plainDetails`. Fix: share one error-body parser between `send` and the XHR paths.

##### C24 (low) Four names for one money formatter
`lib/payments.ts:23` `amountText`, `lib/projects.ts:215` `moneyText`, `lib/invoice-types.ts:223` `amount` (wraps `moneyText`), `lib/reports.ts:23` `inr`: all `formatMoney(money(minor, currency))`. Not a correctness bug (all integer minor units through core), but four imports of the same thing invite drift (one gaining a `wholeUnits` option). Fix: one `moneyText` in `lib/format.ts`, the others re-exported or removed.

##### C25 (high, a11y WCAG 2.4.3; verify live) Focus falls to `<body>` after deleting a row through a ConfirmDialog
`components/dialog.tsx:34-38` with `components/dialog-focus.ts:218-236`: on close the focus goes back to the opener, which is still connected at that moment; the screen then reloads quietly and the row (with its button) is removed, so focus drops to `<body>`. The fallback (dialog title, `#main`) is only tried at close time. Seen in `routes/projects/notes.tsx:126-145` (Delete note), `routes/projects/files.tsx:336-353` (Delete file), and every row action that removes its row (contacts, time entries, milestones, payments withdraw, legal-hold release, users revoke invite, Your account › "Sign out" of another browser at `routes/account.tsx:~110`…). Only `routes/leads/lead.tsx:243-272` (`focusAfter`) handles it.
Scenario: a keyboard user deletes a note; the next Tab starts from the top of the page (skip link), and a screen reader says nothing about where they are.
Fix: a shared rule: ConfirmDialog/Modal accept `returnFocus?: () => HTMLElement | null` (the list's heading, the next row's button, or the section's "Add" button), used when the action removed the opener; or a `useFocusAfterRemoval(listRef)` that, after the reload, focuses the next row's first control or the list heading if `document.activeElement === body`. The browser reviewer should confirm on notes, files and time entries.

##### C26 (low) Lines tables are a Tab stop even when nothing scrolls
`routes/documents/money.tsx:129-130,201-202`, `routes/invoices/notes-parts.tsx:393-394`, `routes/invoices/note-dialog.tsx:649-650`, `routes/reports/parts.tsx:152-154`: `tabIndex={0}` (and a region role) always, whereas `components/scroll-region.ts` (`useScrollRegion`) adds the stop only while the box overflows (CLAUDE.md: "`useScrollRegion` marks only boxes that scroll"). At 1440 px these add an empty Tab stop and a region landmark per table. Two mechanisms (`useScrollCue` + always-on tabindex vs `useScrollRegion`) for the same job.
Fix: take `useScrollRegion`'s props in these boxes (keep `ScrollCue` for the fade).

##### C27 (low; Tier A notes) Credit/debit note dialog: a failed read of the open draft shows an empty form
`routes/invoices/note-dialog.tsx:129-141,291-297`: `existing` (the draft to resume) is handled for `loading` and `ready` only; on `failed` the dialog shows a blank compose form, and the answer is cast unchecked (`existing.data as InvoiceWithNotes`). A submit then meets the server's one-open-draft rule. The loading state is an empty body with a hidden "Loading…" (no skeleton).
Fix: render `LoadFailed` (with Try again) in the dialog body on `failed`; a two-line skeleton while loading; type `invoicesApi.get` to return `InvoiceWithNotes` or narrow it.

#### Checked and found sound (no finding)
- `useLoad` (`components/states.tsx:141-166`): sequence-guarded, ignores answers after unmount and out-of-order answers; filters/search keyed by the query string.
- `answerError` / `send` (`api.ts:1196-1301`): one path; a non-JSON error answer is `internal`, never `network`; 429 GET retry bounded.
- Dialog focus return and fallback (`components/dialog.tsx`, `dialog-focus.ts`, tested); ConfirmDialog step-up slot and wrong-code handling; `useRefusalFocus`.
- Tabs (APG manual activation, roving tabindex, Home/End, focus ring on unselected tabs per AU15); MenuButton (APG menu button); global search combobox markup (apart from C2, C11).
- DataTable: caption, `scope`, `aria-sort` with a button, card view keeps labels, empty state full width; raw `<table>`s elsewhere all have a caption or `aria-label` and `scope`.
- One h1 per screen (PageHeader / Card only); no bare `<input type="date">` or `type="number"`; every DateField is labelled (FormField or an explicit `-label` id).
- No raw hex/rgb colours in CSS or TSX; no font size below the 12 px caption token; `outline: none` only on script-focus targets or with a `:focus-visible` replacement; reduced-motion blocks present; 44 px targets on buttons, icon buttons, chips (36 px pill + 4 px bands), menu items, crumbs, rail links.
- Money: no `toFixed`/`parseFloat`/float maths on minor units; formatting through core `formatMoney(money())`; `inrPerUsdText` in bigint.
- Role gating spot-checked against `packages/core/src/permissions.ts` and `worker/guard.ts`: care plan cancel/terms (Owner via `carePlans.changePrice`, server `decide` agrees), note edit/delete (author or Owner, server agrees), reconciliation tick (`payments.reconcile`), users (no actions on yourself), supplier copy. No action found shown to a role the API refuses.
- Markdown renderer sets no HTML; links `noopener noreferrer` with "(opens in a new tab)".
- Refund dialog for a waiting gateway payment locks the amount (`refund-dialog.tsx:519` `readOnly`), so the helper's report of a free amount there was a false positive.
- Sign-in: the held client hash is dropped on any email or password change; Turnstile token single use.

#### Copy questions (current text; not final wording)
1. `routes/shell.tsx:275-276` "You've signed out." is also shown when sign-out failed (C3). A line is needed for the failure, e.g. along the lines of "Sign-out didn't finish. Check your connection and try again."
2. `components/shell/global-search.tsx:210` "Search didn't work just now. Check your connection and type again." is shown for server errors too (C11); a second line for a server refusal is needed.
3. `components/shell/global-search.tsx:167` "Type at least 2 characters. Press slash to come back here from anywhere." changes if the shortcut becomes switchable or Ctrl+K (C2); a switch label for Your account would also be new copy.
4. `components/shell/nav.tsx` Payments `arrives.what` "Payments by Razorpay, Stripe, PayPal and bank transfer, with receipts and refunds." and the "Arrives in milestone M6.1–M6.5" note can still reach the screen (C13); proposed: delete, not reword.
5. `components/states.tsx:122-124` "You seem to be offline" / "The admin couldn't reach the server…" is shown for client-side exceptions (C10); no new words needed if C10's fix is taken.
6. The shared optional-fields line (C20) reuses the approved "All fields are needed unless marked optional." (with a full stop in most screens; `lib/deeds.ts:197` has none): one form of it is needed.
7. Unit/currency words for C1 (e.g. "days", "months", "%", "rupees"/"US dollars" as the hidden text after a value) are new screen-reader-only words.

#### Areas not read in full
Read fully: every file in `components/` (incl. `shell/`; `chart/` skimmed: `core.tsx`, `columns.tsx`, CSS focus/forced-colour rules), `api.ts` request/error/step-up core, `session.tsx`, `main.tsx`, `lib/keyset-pages.ts`, `lib/access.ts`, `lib/date-field.ts`, `lib/step-up.ts`, `lib/password-sign-in.ts`, `routes/shell.tsx`, `routes/sign-in.tsx` (first 140 lines).
Read in part (the paths the findings name, plus grep sweeps across all routes for: raw colours, font sizes, outline, forced-colours, reduced motion, tables, icon buttons, h1, native date inputs, money floats, `role=status` mounting, toasts, Show-more pagers, busy guards, stale handling, optional-field note, autocomplete, role checks): invoices editor/note-dialog/issue-queue, documents editor/side/money, payments list/credit-held/refund-dialog/record-dialog submit paths, reconciliation pager, leads lead/board, projects notes/files/project, clients client, care plan, users, settings payment-terms/tax/retention/email, time export, reports frame/manual-entries.
Not read beyond grep: `routes/payments/panel.tsx`, `gateway-parts.tsx`, `refund-parts.tsx`, `advices.tsx`, `projects/deed.tsx`, `requests/detail.tsx`, `clients/data-tools.tsx`, `leads/data-tools.tsx`, `catalogue/*`, `reports/*` (except frame), `dashboard*.tsx`, `invite.tsx`, `account*.tsx`, most of `lib/*` copy files, and the CSS files beyond the grep sweeps. The worker was read only for `guard.ts` rows, `care.ts` status rule, `notes.ts` author rule and `payments.ts` list paging.

### Code read, part 2 (D1–D26): reviewer claude-opus-5-5/high, 2026-12-12, on e4902fc6

Base: design/admin-10 (origin/main e4902fc6 + docs), read-only. Paths are under `apps/admin/src/` unless stated. Scope: the areas audit-code.md (C1–C27) did not read in full.
Skills: `code-review` loaded (it ran as a forked helper over `routes/payments`; each of its findings was re-verified here and some re-graded). `frontend-design:frontend-design` is not available in this session. `dataviz` was not loaded: no chart is being designed, and the chart text alternatives were checked against docs/06 §8 directly.

Counts: 0 critical, 2 high (D1, D11), 11 medium (D2–D10, D12, D13), 13 low (D14–D26); evidence added to C1, C5, C12, C17, C18, C20 and C25; 8 copy questions.
"Tier A" = money, tax, payments, client scoping, staff auth or deletion. "Fence" = the real fix is in a fenced package. **No finding here crosses a fence**: every fix is in `apps/admin/src` (D2 and D3 read the worker's answer shape but need no worker change).

#### High

##### D1 (high, Tier A payments) A refused TDS entry is never shown: the dialog just stays open
`routes/payments/record-dialog.tsx:437-444` with `:468-495`. A refusal that names a listed document (`details.documentId`: `exceeds_balance`, `tds_not_allowed`, `client_mismatch`…) goes to `allocErrors` and focuses `pay-alloc-<id>`. TDS mode renders no `AllocationTable` (that branch is `!tds` only, `:550-694`), so the error is drawn nowhere, the focus target doesn't exist, and `failure` stays null. WCAG 3.3.1 / 4.1.3; docs/06 §5.3.
Scenario: the Owner opens Record TDS on an invoice with a ₹1,000 balance, types ₹2,000 and submits. The server answers 409 `exceeds_balance` with the invoice's id. Busy clears, nothing is shown or announced, and pressing again repeats the same silent refusal.
Fix: when `tds` is set, put the coded line (`m71ErrorText(e, { onRow: true })`) on `errors.invoice` and focus `pay-invoice` (or `setFailure` plus `refusal.show()`); add a screen-logic test for the TDS branch.

##### D11 (high, a11y WCAG 2.4.3; verify live) Focus falls to `<body>` when a dialog or an inline panel swaps its content
Separate from C25 (that one is about a removed row). The pressed control unmounts and nothing takes focus:
- `routes/requests/detail.tsx:52-83`: "Close request" swaps the dialog body for `CloseForm`, and "Back" swaps it back. The pressed button is gone, `Modal` gets no `titleRef`, and `CloseForm` focuses nothing on mount. The same happens after a step (`:150-178`): the "Acknowledge" or "Identity checked" button unmounts once the step is done.
- `routes/projects/overview.tsx:193-198, 274-285`: Details › Edit unmounts the Edit button and focuses nothing in the form; Cancel unmounts itself and the Edit button comes back unfocused (Save is the same).
- `routes/catalogue/service.tsx:125-129`: `stop()` (Cancel, and the SaveBar's Discard) drops focus; `start()` and the save path do move it (`:123`, `:152`).
Scenario: a keyboard user presses "Close request". The next Tab starts at the top of the dialog (or of the page, depending on the browser), and a screen reader announces nothing, either for the new form or for its heading.
Fix: pass `titleRef` from `useFocusOnChange(mode)` to `Modal` in `RequestDialog`, and focus the next step's button or the steps heading after a step. In the inline panels, focus the first field on Edit and the Edit button (by id) on Cancel, Discard and Save, as `service.tsx:152` already does.

#### Medium

##### D2 (medium, Tier A payments) One online payment is listed twice on an invoice's Payments panel
`routes/payments/panel.tsx:216-218` and `:353-354`. `p.pending` comes from `PENDING_FOR_DOCUMENT_SQL` (`apps/admin/worker/payment-ledger.ts:420-432`), which by its own comment includes "an online payment that came through its checkout with no request (a mismatch)". `onlineWaiting` keeps every `pending_verification` gateway row with `proformaPending` false, and `proformaPending` is `requested_allocations !== null` (`payment-ledger.ts:715`). That is the same no-request row.
Scenario: a Razorpay payment on a tax invoice doesn't match and is recorded pending with no request. The panel shows it under "To check" (`Waiting`, with Confirm) and again under "Paid online" (`OnlineWaiting`, with Open payment), so the Owner sees one payment as two.
Fix: skip rows in `Waiting` for which `gatewayOf(p, w.paymentId)` is set (they belong to `OnlineWaiting`), or the reverse; add a panel test with a no-request gateway row.

##### D3 (medium, Tier A payments) A proforma's mismatched online payment says "tax invoice to follow… issuing now"
`routes/payments/panel.tsx:727-742`. For an online row the text is `GW_UI.proformaToFollow`, plus `GW_UI.issuingNow` unless the row has an `advance_blocked` item. A pending gateway payment with no request (a mismatch, or a review item of another kind) gets no automatic tax invoice. `packages/db/src/sql-rules.ts:330-333` says the portal "must not say 'tax invoice to follow'" for exactly this case, and the admin panel says it.
Scenario: a client pays a proforma's link with a wrong amount. The panel reads "Paid online, tax invoice to follow · issuing now" indefinitely, when the Owner actually has to act in Needs review. The Confirm button is also styled secondary, as for a payment that needs nothing.
Fix: show "to follow"/"issuing now" only when the gateway row's `proformaPending` is true (it has a request) and no review item is open for that payment; otherwise show `GW_UI.paidOnline` with the item's reason and a primary Confirm (copy question 3).

##### D4 (medium, Tier A payments) A 409 `stale_version` traps the Payments panel's dialogs
The dialogs send `expectedUpdatedAt` captured when the panel loaded: `panel.tsx:962-970` (Use credit), `:989-991` (Move excess), `routes/payments/gateway-parts.tsx:658` (Create payment link) and `routes/payments/client-credit.tsx:105-111`. A stale answer is shown as `DOC_ERRORS.stale_version` ("Someone else saved this at the same moment. Reload and try again.", `lib/documents.ts:546`), but nothing reloads. Closing the dialog doesn't reload the panel either (`onClose = setDialog(null)`), so "try again" repeats the same 409 until a full browser reload. Elsewhere the admin shows `StaleNotice` with a Reload button (deed, notes, catalogue, project overview).
Scenario: a webhook confirms a payment while the Owner has "Use credit" open. Every press answers stale, and the dialog never gets the new version.
Fix: on `stale_version`, close the dialog and `panel.reload(true)` (or show `StaleNotice` with Reload inside the dialog); one shared helper for the four dialogs.

##### D5 (medium, Tier A payments) Client "Use credit": a failed or empty credit read leaves a skeleton forever and disables the checks
`routes/payments/client-credit.tsx:50-59, 76-77, 94, 133-137`. A failed credit read only sets `failure` (no retry). `held` stays undefined, so the placeholder at `:136` never resolves, `currency` falls back to INR, `pick()` doesn't prefill, and the `exceeds_credit` check at `:94` is skipped. A successful read with no credit rows (the credit was used meanwhile) also leaves the skeleton up.
Scenario: for a USD client, the credit read fails for a moment while the documents read succeeds. The Owner sees a skeleton and an error with no Try again, and can still submit an amount parsed as rupees with no client-side cap. The server refuses it, but the form misleads.
Fix: give the credit read its own state (`LoadFailed` with Try again, as the documents read has at `:148-149`); show "no credit" when `credits` is empty; disable submit until `held` is known.

##### D6 (medium, Tier A personal data) Data export can be started twice
`routes/clients/data-tools.tsx:88-113, 206-211` and `routes/leads/data-tools.tsx:146-167, 273-278`. `running` turns true only after the summary request (and its step-up) has answered. Until then the "Export data"/"Try again" button is enabled and the Modal isn't busy.
Scenario: a double click, or a second press while the code is checked, starts two runs. Both page through every part (twice the audited export rows, twice the D1 reads on the Free plan), both write progress into one status line, and two files download.
Fix: set a `starting` step (busy, button disabled, Modal `busy`) before the first `await`; ignore `run()` while not `ready`/`failed`/`cancelled`. The two dialogs are near-copies (see D18): fix once in a shared component.

##### D7 (medium, Tier A payments) Proof, bank-letter, advice and signed-deed files aren't checked before upload
`routes/payments/parts.tsx:124-179` (`FilePick`), used by `record-dialog.tsx:391-408`, `panel.tsx:1028-1039, 1127-1132`, `proof-form.tsx` and `advices.tsx` (`FileStep`); `routes/projects/deed.tsx:1029-1036`. No type or size check: `sha256Hex` reads the whole file and the XHR sends it before the server refuses it. docs/06 §5.3 FileDrop: "type and size checked before upload". The project file vault already checks before sending (`lib/projects.ts:426-427`), and the words exist (`PAY_ERRORS.file_too_large`, `file_type_not_allowed`, `lib/payments.ts:228-229`).
Scenario: Staff record a bank payment with a 30 MB scan attached. The payment is recorded, the browser hashes and sends 30 MB, then the proof is refused, and the result is a mixed toast (see D8 for the same pattern). On a phone the hash alone can take seconds with no progress shown.
Fix: check the size (5 MB) and the type in `FilePick`'s `onChange` and on submit (the field's error, focus), as `lib/projects.ts` does; the same in the deed upload (its limit).

##### D8 (medium, Tier A FEMA records) A failed bank-letter upload appears only in a green success toast
`routes/payments/panel.tsx:1036-1040` with `:198-202`. `ExtendDialog` appends `payErrorText(err)` to "Extension saved." and `done()` always calls `toast("success", …)`, so an error shows only in a success-styled `role=status` toast that disappears. docs/06 §5.3 Toast: errors are `role=alert` and "never the only place an error appears". `record-dialog.tsx:415-416` switches to "error" for the same case.
Scenario: the Owner records "Bank extended the date" with a 6 MB letter. The extension saves, the letter is refused, and a green toast reads "Extension saved. The file is larger than 5 MB." The row's "No letter" is the only lasting sign.
Fix: pass a tone (or `{ text, failedUpload }`) through `onDone`; on a failed letter, an error toast plus a `Notice` near the extension row, or keep the dialog open on the letter step with the error under the file field.

##### D9 (medium) Record payment from a notice reloads its documents on every Payments-page render
`routes/payments/notices-tab.tsx:258-281` builds new `client`, `from` and `notice` objects on every render, and `RecordBody`'s effect depends on `props.from` and `notice` (`record-dialog.tsx:195-232`). Every re-render of the Notices list (a badge count arriving, a sibling load finishing) sets `docs` to null and asks `noticeDocsOf` again. Also `recording.currency as Currency` (`:265, :272`) is an unchecked cast.
Scenario: Staff open "Record payment" from a notice just as the page's counts arrive. The allocation row goes back to its skeleton, Record is disabled (`docsWaiting`) and a second request goes out; a slow connection makes it flicker repeatedly.
Fix: `useMemo` the three objects on `recording` (as `panel.tsx:205-212` does for `from`); narrow the currency with a guard.

##### D10 (medium, Tier A payments) /payments "Record payment": the chosen client disappears from its picker
`routes/payments/record-dialog.tsx:780-822`. The select's `value` is the chosen client, but after a new search that client is no longer among the options, so the select shows blank while the dialog still holds it and lists its invoices. A failed search is turned into an empty list (`.catch(() => setList([]))`), which looks like "no matches".
Scenario: the Owner picks client A, then types "B" in the search box and stops there. The select is blank and the allocation table still shows A's invoices. Submitting records the payment for A, with no "pick a client" error.
Fix: always keep the chosen client as an option; give the search its own failed state (an error line with Try again); announce the result count.

##### D12 (medium, Tier A staff auth) Invite and sign-in: client-side field errors are neither focused nor announced
`routes/invite.tsx:178-187` (empty name, short password) and `:313-318` (code length); `routes/sign-in.tsx:111-114` (code length) and `:131-134` (recovery code). The error text is drawn under the field (`Field`/`CodeField` → `FieldError`, no live region), but focus stays on the submit button and nothing is announced. Every other admin form focuses the first invalid field or an `ErrorSummary` (docs/06 §5.3 ErrorSummary, §5.4).
Scenario: a new staff member using NVDA presses Continue with an empty name. Nothing is said, and the form seems not to respond.
Fix: focus the first invalid field (and pass `errorKey` from `useFieldError`, so the field scrolls into view and repeated errors re-trigger), or an `ErrorSummary` at the top of invite step 1.

##### D13 (medium) Send receipt again: a failed send is shown without focus or announcement
`routes/payments/receipt-send.tsx:89-91, 180`. A refusal other than the receipt stops (network, 5xx, 429) is drawn as a `FieldError` under the contacts (no role). Focus stays on Send, and it isn't announced. Also `:70` focuses `${groupId}-0`, which can be a disabled checkbox (a blocked contact), so the focus goes nowhere. The client read at `:49-56` has no retry.
Fix: show non-field refusals in a `Notice tone="error"` with `useRefusalFocus`; focus the first enabled checkbox; `LoadFailed` with Try again for the contacts read.

#### Low

##### D14 (low, Tier A refunds) Refund payment picker shows the wrong amount, in the wrong currency
`routes/payments/refund-dialog.tsx:137-141`. Every option reads `amountText(x.freeMinor, cur)`, where `cur` is the currently chosen payment's currency, not `x.currency`. On an invoice panel `freeMinor` is only the credit part (often ₹0), while the "this invoice's excess" source draws on `holdingMinor`. The option says "Received 01 Nov: ₹0.00 available" for a payment that can refund from the invoice.
Fix: format with `x.currency`; from an invoice, show `max(freeMinor, min(excess, holdingMinor))`.

##### D15 (low) Proof dialog can be closed while it uploads
`routes/payments/proof-form.tsx:133-144`: `ProofDialog` renders `Modal` without `busy` (every other money dialog passes it). Escape or Cancel closes it mid-upload; the upload continues, then a toast and a panel reload arrive after the person has moved on, and a failure is lost with the unmounted form.
Fix: lift `busy` (as `RefundDialog` does with `onBusy`) and pass it to `Modal`.

##### D16 (low, Tier A) A payment's receipt and refunds: a failed read says something untrue or nothing
`routes/payments/refund-parts.tsx:381-385`: a failed receipt read shows "Receipt being prepared" (`ZO_UI.receiptPreparing`); `:368-373, 426`: a failed refunds read shows no refunds at all. The file's own comment promises "one quiet line".
Fix: a quiet failed line with Try again for each (`LoadFailed` small, or a text button).

##### D17 (low) Payments panel: hand-rolled failed state, and an empty section on 404
`routes/payments/panel.tsx:129-147`. It doesn't use the shared `LoadFailed` (so an offline failure doesn't say "offline", and it has its own words, copy question 1). On a 404 it renders the "Payments" heading with nothing under it.
Fix: `LoadFailed headingLevel={3}`; on 404 render nothing, or one line saying why.

##### D18 (low) Duplicated code in the scope
- The contact and lead export dialogs are near-copies (`routes/clients/data-tools.tsx:64-228` vs `routes/leads/data-tools.tsx:129-284`, each with its own `download()`); fix D6 once in a shared `ExportRunner`.
- `CODE_MISSING` is defined three times: `routes/payments/parts.tsx:54`, `routes/clients/data-tools.tsx:54`, `routes/leads/data-tools.tsx:29`.
- "Enter an amount above zero." is typed twice (`routes/payments/refund-dialog.tsx:280`, `refund-parts.tsx:522`), duplicating `INVT_COPY.amountZero`.
- IST is worked out by hand (`+ 19_800_000`, `refund-parts.tsx:72, 249, 252`) instead of core `@techaust/core/dates`.
- More hand-rolled pagers (see C18).
- `PLACEHOLDER_MARK` and a wrapper switch are copied into nine `lib/copy-*.ts` files (`copy-x.ts:5-8` … `copy-zm.ts:56-57`), and every switch is `true`: dead branches.
Fix: one shared constant or component each; drop the dead switches (or keep one `approved()` helper).

##### D19 (low) Dead "arrives with payments" placeholders on the dashboard
`routes/dashboard.tsx:76-95` renders a finance placeholder when `t.finance` isn't a finance tile, and `routes/dashboard-finance.tsx:224-231` renders `DASH_COPY.footLine` when `collected.available` is false. The worker never sends either: `apps/admin/worker/dashboard.ts:421-422` always sets `collected: { available: true, … }`, and no `{ available: false, arrivesWith }` finance tile exists. The stale words (`lib/dashboard.ts:26-29`, "…arrive with payments") remain in the bundle. This is the C13 family.
Fix: remove both branches, the type arm in `api.ts:876` and the copy (copy question 4).

##### D20 (low) Your account › Notifications has no unsaved-changes guard
`routes/account-notifications.tsx:42-147` is the only screen with a `SaveBar` and no `UnsavedChangesGuard` (every settings form and editor has one). A switch flipped and left loses the change silently.
Fix: `<UnsavedChangesGuard dirty={dirty && !busy && !stale} what="your notification settings" />` (copy question 5).

##### D21 (low) Deed form: the error summary points to the wrong date; the cancel reason error appears twice
`routes/projects/deed.tsx:435-438`: an unreadable date in any row is linked to `deed-date-0`. `:827-832`: a missing cancel reason sets the field error, focuses the field, then throws `Error(C.cancel.noReason)`. `ConfirmDialog` (`components/confirm-dialog.tsx:73-74`) shows the same words again in its notice and moves focus there.
Fix: link the summary to the first unread date's index (from `dates`); validate the reason before `onConfirm` (or return without throwing) so one error, on the field, is shown.

##### D22 (low, Tier A deletion) Closing an erasure request reads only 50 audit rows per action
`routes/requests/detail.tsx:391`: `api.audit({ action, from, limit: "50" })`, with no paging. After more than 50 erase or anonymise rows since the request arrived, the matching one can be missed: the form says none was found (`ZR_CLOSE.actionNone`) and the request can't be closed as Done.
Fix: page until the person's own row is found (or filter by subject server-side if the audit route supports it).

##### D23 (low) A document's review reasons come from the first page of all open items
`routes/payments/gateway-parts.tsx:194-202` (`useDocReview`) reads `paymentsApi.review({ status: "open" })` once and filters by document. With more than one page of open items, the panel says "N items need review" but lists none of the reasons.
Fix: a `documentId` filter on the review route if it exists, else page until the count is met.

##### D24 (low; verify live) Dashboard list links aren't 44 px targets
`routes/dashboard-finance.css:192-195`: `.fin-list__main` (the overdue and exports "next" links) has no `min-height`. The row is 44 px but the link is one text line. `.tile-list__main` has the rule (`care.css:961`). CLAUDE.md UI: 44 px targets.
Fix: the `.tile-list__main` treatment (inline-flex, `min-height: var(--target-min)`).

##### D25 (low) The deed text's h2 sits inside `<summary>`
`routes/projects/deed.tsx:646-652`: `<summary>` has a button role with presentational children, so many screen readers don't expose the `h2` as a heading (heading navigation misses "the deed").
Fix: put the heading outside the `summary` (`<h2><button aria-expanded>` disclosure, or the heading above the `details`).

##### D26 (low) Status lines that mount with their text (see C12)
The C12 pattern is also at `routes/reports/m73-parts.tsx:195-199` (export progress), `routes/payments/record-dialog.tsx:640-644` (the leftover line), `routes/payments/parts.tsx:69-77` (`EarlierMonthWarning`, `role=status` mounted when the month appears), `routes/clients/data-tools.tsx:161-172` and `routes/leads/data-tools.tsx:230-241` (the first progress message is mounted with the region), and `routes/projects/deed.tsx:965-967`.
Fix: keep each region rendered empty and change only its text.

#### Evidence added to earlier findings
- **see C1: also at** `routes/payments/gateway-parts.tsx:692-701` (link amount), `panel.tsx:903-912` (AmountDialog), `refund-parts.tsx:565-574` (INR amount), `payments/parts.tsx:245-256, 283-293` (each allocation row: the currency is `aria-hidden` and the label is "Amount on this invoice: INV-…" with no currency).
- **see C5: also at** `deeds.css:83-113` (the deed rail's done/here/next nodes are backgrounds, lost in forced colours; only `aria-current` remains); `care.css:40-52` (the dashboard care tile's hours bars); `components/chart/chart.css:592-598` (every `chart-seg__part` becomes CanvasText, so the ageing segments merge into one bar; the legend and table still carry the figures).
- **see C17: also at** `routes/payments/gateway-parts.tsx:506-517` (PayPal "Check now": a refusal and the "retry" result only in a toast), `routes/payments/review-tab.tsx:79, 85-98` ("Try again" on a review item: "blocked" and failures only in a toast), `refund-parts.tsx:330-334` (Make the PDF again), `routes/projects/deed.tsx:940-944` (Make the PDF again), `notices-tab.tsx:86`, `approvals-tab.tsx:43`, `review-tab.tsx:79` (Show more).
- **see C18: also at** `routes/payments/review-tab.tsx:71-83`, `notices-tab.tsx:77-89`, `approvals-tab.tsx:33-48`, `routes/advices.tsx:173-199` (`usePages`: no dedupe and no reset guard). `routes/reports/ageing.tsx:44-71` is the model to copy (run counter, inline error line).
- **see C20: also at** `routes/payments/refund-dialog.tsx:686` (Note optional), `routes/requests/detail.tsx:623` (Close: note optional), `routes/payments/panel.tsx:1085` (Bank extended the date: letter optional), `routes/payments/proof-form.tsx:103` (reference optional), and `routes/projects/overview.tsx:201-272`. The last also hand-builds its fields instead of using `FormField` (docs/06 §5.4, CLAUDE.md UI "fields through FormField"), so its hints and errors don't follow the head/body rows.
- **see C25: also at** `routes/payments/parts.tsx:32-52` (`useDialogState` focuses the opener in a rAF before `props.onChanged()`'s reload removes it: "Record payment" once the balance reaches 0, "Use credit" once the credit is used, "Move excess", "Attach letter"; the `pay-h` fallback is never reached because the opener is still connected); `routes/requests/detail.tsx:150-178` (a step button removed by its own step).

#### Checked and found sound (no finding)
- Reports (`routes/reports/*`): ageing and care-hours "Show more" are guarded by a run counter, with an inline `role=alert` error; `ExportButton` (`m73-parts.tsx:143-203`) asks for step-up per export, stops on unmount and shows its refusal inline; every chart has a table (`TableView`, DataTable with caption); skeletons, not spinners.
- Dashboard: tiles are stat tiles with text; Sparkline and SegmentedBar carry text labels and value texts; the usage tile has its own loading, empty and failed states plus a data table; money only through core `moneyText`; no colour-only state (counts carry their `dt` words; pills have icons).
- Money in scope: no `Number()`/`parseFloat`/`toFixed` on minor units (the `Number()` uses are retry seconds, URL page numbers, a template index and a percentage of upload progress); amounts parsed by `moneyFrom` and formatted by core.
- Role gating in scope matches `packages/core/src/permissions.ts` and `worker/guard.ts`: payments.record/applyCredit/attachProof/link/verify/review, refunds.issue/read, realisation.extend/reduce, receipts retry (`invoices.draft`, guard `:362`), advices (attachProof, adviceUnlink Owner), catalogue write/publish (Owner), requests.log, usage.read, time.writeOwn.
- Idempotency: Record payment and refunds pick their UUIDv7 once per dialog; refund Try again and Cancel honour `too_soon`/`retryAfterS`.
- Deed: stale handling (`StaleNotice`), unsaved guard, finalise step-up, PDF wait polling bounded to 5 minutes.
- Catalogue service: stale and conflict notices, ErrorSummary, "All fields…" line, unsaved guard; publish focuses its answer.
- Invite: the token stays in the fragment and is removed from the address bar after setup; focus moves to each step's heading; the password is cleared after use.

#### Copy questions (current text; not final wording)
1. `routes/payments/panel.tsx:139` "This didn't load. Try again in a moment." is the panel's own wording; the shared `LoadFailed` lines would replace it (D17). No new words if the shared state is taken.
2. `routes/payments/refund-dialog.tsx:280` and `routes/payments/refund-parts.tsx:522` "Enter an amount above zero." are typed in place; same words as `INVT_COPY.amountZero` (D18). No new words needed.
3. `routes/payments/panel.tsx:731, 741` `GW_UI.proformaToFollow` and `GW_UI.issuingNow` are shown for a mismatched proforma payment (D3); a line for "paid online, waits for your check" is needed (it may already exist in 07-ZI/07-ZM).
4. `lib/dashboard.ts:26-29` "Collected figures arrive with payments." / "Payments waiting for checks arrive with payments." / "Collected figures and payments waiting for checks arrive with payments." are dead (D19); proposed: delete, not reword.
5. D20's guard needs a `what` phrase ("your notification settings" or similar) in the shared "unsaved changes" sentence.
6. D8: on a failed letter the current toast joins `PAY_UI.extensionSaved` ("Extension saved.") with the upload error; a line that says the extension saved but the letter didn't is needed if the fix keeps one message.
7. D7 reuses the approved `PAY_ERRORS.file_too_large` "The file is larger than 5 MB." and `file_type_not_allowed` "Attach a PDF, JPEG or PNG file." (`lib/payments.ts:228-229`); the deed upload needs its own limit's line if it differs.
8. D12 needs no new words (the field errors exist); invite step 1 may need an ErrorSummary title if one is added (the shared one is approved).

#### Areas not read in full
Read fully: `routes/payments/{panel,gateway-parts,record-dialog,refund-dialog,refund-parts,parts,client-credit,receipt-send}.tsx`, `routes/requests/detail.tsx`, `routes/clients/data-tools.tsx`, `routes/leads/data-tools.tsx`, `routes/dashboard.tsx`, `routes/dashboard-finance.tsx`, `routes/dashboard-usage.tsx`, `routes/invite.tsx`, `routes/account.tsx`, `routes/account-notifications.tsx`, `routes/sign-in.tsx` (lines 30-294), `routes/projects/deed.tsx` (1-1075), `routes/catalogue/publish.tsx` (38-147), `routes/catalogue/service.tsx` (99-268), `routes/reports/ageing.tsx` (30-130), `routes/reports/m73-parts.tsx` (100-203), `routes/advices.tsx` (61-310), `routes/projects/overview.tsx` (130-290), `components/dialog.tsx` (55-180).
Read in part or by grep: `routes/payments/{review-tab,notices-tab,approvals-tab,proof-form}.tsx` (the paths named), `credit-held-tab`, `refunds-tab`, `client-refunds`, `reductions` (grep only), `routes/advices.tsx` 310-1119 (grep: dialogs, pick step, remove step), `routes/projects/{new,client-filter,client-tabs,milestones,files,notes,parts,project}.tsx` (grep and the paths named), `routes/requests/{log,clock}.tsx`, `routes/catalogue/{editor,new,parts,services,template,templates}.tsx` (grep), `routes/reports/{gst,revenue,pipeline,edf,realisation,refunds,payments,sales-register,care-hours,manual-entries,parts}.tsx` (grep for states, exports, tables and charts), `lib/copy-*.ts` (grep for marks and switches), CSS (grep sweeps in scope for forced colours, reduced motion, line clamps, 44 px rules on the links named; `outline: none` already covered by C-sweeps).
The worker was read only for `payment-ledger.ts:420-432, 690-730`, `dashboard.ts:415-430`, `guard.ts` rows and `packages/db/src/sql-rules.ts:301-358`.

## Lead decisions (for 13)

| Date | Decision | Who | Where |
|---|---|---|---|
| 2026-12-12 | Admin global search opens with Ctrl+K (Cmd+K on a Mac); the one-key "/" shortcut is removed (WCAG 2.1.4: a single-character shortcut must be switchable or remappable; a modifier key needs no setting) | Lead | `apps/admin/src/components/shell/global-search.tsx`, 07-ZW S1 |
| 2026-12-12 | The staff password change (S-M2) raises its alert as `alert.2fa_change` with `summary.change = "password_changed"` (no new audit action: the 0079 retention scrub and its trigger cover only the three existing alert actions) | Lead | `apps/admin/worker/auth.ts`, `apps/jobs/src/staff-alerts.ts` (portal-10) |
| 2026-12-12 | `/proposals` and `/estimates` each take the h1 of their menu item, the list filtered to that type; the Emails log's breadcrumb is "Emails" alone, like the menu | Lead | `apps/admin/src/routes/documents.tsx`, `routes/emails.tsx` |
| 2026-12-12 | Each admin screen sets its own page title, "{screen} · TecHaust Admin" (L1, WCAG 2.4.2) | Lead | `apps/admin/src` shell |
| 2026-12-12 | S-M2 design: a new browser-made salt with `DEFAULT_PARAMS`; `/auth/me` returns the signed-in member's `pw_salt` and `pw_params`; a wrong current password counts toward the sign-in lockout; this session is kept and the member's other sessions end; no Turnstile; the password rules stay in the browser (server sees only a client hash), recorded as a docs/08 §3.6 deviation | Lead (analyst's draft) | `apps/admin/worker/auth.ts`, `apps/admin/src/routes/account.tsx` |
| 2026-12-12 | The admin's sign-out ends the session only on 200 (or a 401: already ended); a 429 can come only from the zone's edge rule, which revokes nothing, so the screen says sign-out didn't finish (07-ZW S2) | Lead (analyst's early check) | `apps/admin/src/api.ts` |
| 2026-12-12 | S-M2 reads the member's salt and parameters from its own `GET /api/v1/auth/password` (signed-in, `account.own`), not from the hot `/auth/me` | Lead (builder's proposal) | `apps/admin/worker/password-change.ts` |
| 2026-12-12 | NFR-3 for admin counts what a route loads on its first render (its lazy parts included), not only its static imports; every route and view stays under 250,000 bytes gzipped | Lead | `apps/admin/src`, [admin-10](runs/admin-10.md) |
| 2026-12-12 | S-M2's residual risk (a sign-in challenge issued with the old password before the change can be finished within 5 minutes with a valid TOTP or recovery code) is recorded in the docs/08 §3.6 S-M2 deviation row, not fixed in `packages/auth` | Lead (analyst's option A) | docs/08 §3.6 (PC) |
| 2026-12-12 | Fix order for stream A: the builder takes the code read's logic and state findings and the security stream's admin items (Tier A first, analyst early check), then the designer takes the visual and accessibility findings with the live sweep's | Lead | [admin-10](runs/admin-10.md) |

## Proposed CLAUDE.md text

(none yet)

## Follow-ups (for 12)

- **Staging cold CPU (main session, after the next staging deploy):** `PATCH /invoices/:id` and `POST /invoices/:id/advance-invoice` on the invoices Worker (runbook `cpu-baseline.md`): locally 4.9–6.3 ms first call after b4w's dry run; staging ×2.3–3.4 may still exceed 10 ms for advance-invoice.
- **Shared script changed (portal-10, PC):** `scripts/check-spa-headers.mjs` now also refuses a built page whose own script isn't a hashed `/assets/` file (`checkEntryScripts`, b4w); the portal build passes it today.
- **perf-10 (F) merges first (main session, 2026-12-13 03:20 IST):** it adds migration 0090 (two partial indexes on `documents`), SQL changes in `packages/db/src/reports.ts`, a new leads-board rows-read test in `apps/admin/worker` and regenerated `apps/admin/worker/warm-fixtures/*`. When admin-10 takes `main` in after F: the warm fixtures conflict with b4w's `warm-fixtures/invoices.ts` → regenerate them on the merge (`node scripts/cpu-probe.mjs --write-fixtures` after building admin and jobs) and re-run `warm-routes.test.ts`; this branch adds no migration. perf-10 also moved `--container-prose`, `--container-lede` and `--container-heading` from `ch` to `em` (exact Archivo equivalents, no visible change); the admin's own literal `ch` widths stay (fonts are cached after sign-in).
- **Done (#233, portal-10, merged 2026-12-13):** `password_changed` is in jobs' `CHANGES` on `main` (`apps/jobs/src/staff-alerts.ts:44`), so S-M2's alert email is sent once admin-10 is on `main`. ~~Merge order (main session): admin-10's S-M2 must not reach production before portal-10's `password_changed` entry in `CHANGES` (`apps/jobs/src/staff-alerts.ts`) and its email template are on `main`**, or a password change emails nobody (ASVS 5.0 notice after an authentication change).~~
- **docs/08 §3.6 (PC, security stream):** a deviation row for S-M2 (also its residual risk: a sign-in challenge issued with the old password before the change can still be finished within 5 minutes with a valid TOTP or recovery code; binding the challenge to the password needs `packages/auth`'s `Challenge` type): the server can't check a new staff password's length, strength or breach (it sees only the Argon2id client hash, as at `/invite/finish`); compensating controls: TOTP step-up, the current-password check, the address limit and the account lockout; the rules run in the browser (`apps/admin/src/lib/password-policy.ts`).
- **portal-10:** `password_changed` in `CHANGES` of `apps/jobs/src/staff-alerts.ts` with its email body (template in `packages/email`), so S-M2's alert is sent; until then it is acked as "ignored".
- **Q1 (code stream):** the hand-written IST "today" sites listed under "Audit" move to core `istIsoDay` once it is on `main`.
- **Optional (core schema, PC):** the refund id shape check of S-L1 also in `packages/core/src/schemas/payments.ts:179` (`text(255)` today).
- **Cloud dev tooling (M1, low; `scripts/dev-ports.mjs:134`):** in a cloud session the jobs dev server and the admin Vite plugin use different dev-registry folders, so `scripts/pay-simulate.mjs` answers `{"ok":true}` but nothing is paid unless jobs starts with `WRANGLER_REGISTRY_PATH`/`MINIFLARE_REGISTRY_PATH` at `~/.config/cloudflare/dev-registry/v5`. Shared tooling used by every stream: for the PC.
- **Core (PC):** `core/form-labels` and `core/settings` pull classic zod into the admin SPA's chunks; a zod/mini or a split there would shrink every route that uses them.
- **Not verified for S-M2:** a cold-CPU reading of `/auth/password` on staging (no hosted access here).
- **Commit 810c473** on `fix/admin-10-b1` cites ADM-PAY-09 (Receipts) but is a refunds fix (ADM-PAY-08); the squash message carries the right ID.

## Worker bytes

| Worker | main e4902fc6 (2026-12-12) | branch tip | ceiling |
|---|---|---|---|
| admin front | 123,612 bytes, startup 30.5 ms | 126,958 at the tip (+3,346), 30.8 ms | 150,000 |
| admin API | 573,964 bytes, startup 74.3 ms | 575,087 at the tip (+1,123) | 800,000 |
| admin finance | 440,538 bytes, startup 70.7 ms | 441,460 at the tip (+922) | 800,000 (plan line 500,000) |
| admin invoices | 581,356 bytes, startup 90.3 ms | 586,755 at the tip (+5,399; plan line 650,000), 93.4 ms | 800,000 (plan line 650,000) |

Measured in the cloud session: `pnpm --filter @techaust/admin build` (vite build), then `check-spa-headers` and `worker-budget.mjs` per Worker. Locally the plain build copies each Worker's `.dev.vars` into `dist/` and `check-spa-headers` refuses it (as designed); the copies were deleted from `dist/` before the budget run. The SPA's largest lazy chunks are the password-strength dictionaries (1.2 MB and 428 KB, loaded only by the password screens).

## Builder report b1 (Tier A part)

Builder claude-opus-5-5/high, 2026-12-12, branch `fix/admin-10-b1` (from `origin/design/admin-10` dae2faf; `origin/design/admin-10` merged in before this report). **Early check:** stopped after steps 1–2 for the analyst (`git diff origin/design/admin-10...fix/admin-10-b1`); the Tier B items (step 4) are not started.

**Skills:** `cloudflare:workers-best-practices` and `cloudflare:wrangler` (docs/14 §9, Worker code) are not available in this cloud session (no plugins load here), so none was loaded; the Worker changes follow CLAUDE.md's Worker rules directly. No other listed skill fits a builder's step (no screen, CPU budget work, SES or review).

### What each item became
**Worker (step 1)**
- **S-L3:** the **test**, not the derivation: a derivation can't know which older parameters real accounts still hold without reading them (a D1 read on the unknown-email path, which would change the timing). `worker/auth.test.ts` enrols an account through the route and checks `/salt` gives it the same parameters as an unknown email, and pins `DEFAULT_PARAMS` to `{v:1, m:19456, t:2, p:1}`, so changing the defaults fails until a re-hash (or a fake mirroring the stored mix) is planned with it.
- **S-L1:** one shape per gateway in `worker/gateway/refund-ids.ts` (`REFUND_ID_SHAPES`, `refundIdFits`; Razorpay `rfnd_…`, Stripe `re_…`/`pyr_…` as the client already had, PayPal `[A-Z0-9]{1,64}`), read by the three clients (which now also `encodeURIComponent` the id in `/refunds/:id`) and by `POST /payments/:id/refunds`: a refund recorded as made in the gateway (`outside.origin = "outside"`) whose id can't be that gateway's is **400 `provider_refund_id_invalid`** (`details.provider`) before any gateway read or write. A lost dispute (`chargeback`) carries the dispute's id and is recorded as entered (unchanged). Its message reuses `outside_not_at_gateway`'s words (no new wording; see question 2). Tests per gateway in `worker/refunds-ec2.test.ts` (route refusals with no gateway call and nothing written; each client never fetches a bad id).
- **S-M1:** `X-Frame-Options: DENY` in `apps/admin/public/_headers` `/*`; `scripts/check-spa-headers.mjs` gains `APP_HEADERS` (admin `x-frame-options: DENY`; portal `{}` for portal-10 to extend; the PC can add web), checked like the shared set (only on `/*`). Tests in `worker/headers.test.ts` (`?raw` of the file, and the guard itself: admin refuses a missing or SAMEORIGIN value and a narrower path, the portal has no such rule). `apps/web/test/spa-headers.test.ts` (fenced, only run) still passes.

**SPA, Tier A (step 2)**
- **C3:** `signOutEnded` (api.ts): ok and 401 end the session (early check item 1: a 429 can only be the zone rule at the edge, which revokes nothing); network, 5xx, 403 and 429 keep it, and the shell shows 07-ZW S2 in a `Notice` (focused) with Try again; one sign-out at a time.
- **C9:** `noteUnauthenticated` (api.ts) drops the step-up with the session on every 401 path (`send`, the three XHR uploads; C22 will reuse it); `totp`, `recovery` and `inviteTotp` start with no step-up; `logout` drops it when the session ended; `signedOut` clears it too.
- **C6:** `answerGuard` (lib/keyset-pages.ts): Reconciliation and Credit at period end take a ticket per "Show more" and drop an answer whose list was reset; Credit at period end now starts its list again when the period changes (it never did) and refuses "Show more" while the page on screen is another period's. The shared pager hook is C18 (Tier B).
- **C7, C8:** `invAutosaves` (lib/invoices.ts) stops autosave on `error` until the next edit (an edit sets `idle`); the editor uses `waitForInflight` in save, prepare and delete, clears only its own promise, and registers `saveExtra`'s PATCH.
- **C27:** `notesApi.draft` reads the open draft typed (no cast); a failed read is `LoadFailed` with Try again; loading shows two skeleton rows.
- **D1:** `recordRefusalOf` (lib/m71-errors.ts): in TDS mode a refusal naming the invoice goes on the invoice field (focused).
- **D2:** `splitWaiting` (lib/gateway.ts): a no-request online payment is listed once, under Paid online.
- **D3:** `proformaOnlineOf`: "tax invoice to follow" and "issuing now" only with its request and nothing open in Needs review; otherwise 07-ZW S5 (label and line) with a primary Confirm. **No approved 07-ZI or 07-ZM line says this** (searched `GW_UI`, `copy-zm.ts`, `copy-zn.ts`), so S5 is used. `advance_blocked` keeps its banner as before.
- **D4:** `isStaleVersion` (lib/payments.ts): Use credit, Move excess, Create payment link and the client's Use credit read the data again on a 409 `stale_version` and keep the dialog open with the stale line, so the next press carries the new version. The Payments panel is now keyed on the invoice id and reloads quietly when `updatedAt` changes (before, a new version unmounted the panel and its dialog through the loading state).
- **D5:** the client's Use credit: the credit read has its own state (`LoadFailed` with Try again), none left reads "Credit held: ₹0.00" (approved line; the currency comes from a new optional `currency` prop the Overview passes), the cap check always runs, and submit waits for the read.
- **D6:** both data exports (contact, lead) go busy (`starting`) and hold a run guard before the first request.
- **D7:** `uploadProblem` (lib/upload-limits.ts; `PROOF_UPLOAD` 5 MB PDF/JPEG/PNG, `DEED_UPLOAD` 10 MB PDF, as the server's rules) refuses a file when picked in `FilePick` (proof, bank letter, advice; approved `PAY_ERRORS` lines) and the deed's picker (the server's own two messages, pinned to `worker/deeds.ts` by a test), so it is never hashed or sent.
- **D8** (not in b1's list, but the lead's message gave S6's rule, so done here): a bank letter that didn't upload after the extension saved is an error toast in 07-ZW S6's words (`extensionLetterFailed`, one full stop after the reason). The lasting sign is still the row's "No letter"; a `Notice` near the row is the designer's if wanted.
- **D10:** `withChosen` keeps the chosen client among the picker's options; a failed search shows the reason on the search field with Try again. The result count is not announced (needs words; question 3).
- **D14:** `refundAvailableMinor`: each option in its payment's own currency, from an invoice the larger of its credit and what it holds up to the excess.
- **D16:** a failed receipt read says "This didn't load." (LoadFailed's title, now `LOAD_FAILED_TITLE`) with Try again; a failed refunds read is `LoadFailed`.
- **D22:** `readErasures` (lib/requests.ts) pages each action's audit list (at most 20 pages of 50) until the person's own row is found.
- **D23:** `readDocReview` pages the open review items (at most 10 pages) until the document's count is found.

### Files changed
Worker: `apps/admin/worker/gateway/refund-ids.ts` (new), `gateway/{razorpay,stripe,paypal}.ts`, `refunds.ts`; tests `worker/auth.test.ts`, `worker/refunds-ec2.test.ts`, `worker/headers.test.ts`. Static headers and guard: `apps/admin/public/_headers`, `scripts/check-spa-headers.mjs`. SPA: `src/api.ts`, `src/session.tsx`, `src/components/states.tsx`, `src/lib/{copy-zw.ts (new), upload-limits.ts (new), deeds.ts, gateway.ts, invoices.ts, keyset-pages.ts, m71-errors.ts, notes-api.ts, payments.ts, refunds-api.ts, requests.ts}`, `src/routes/shell.tsx`, `src/routes/reconciliation.tsx`, `src/routes/invoices/{editor,note-dialog}.tsx`, `src/routes/payments/{client-credit,credit-held-tab,gateway-parts,panel,parts,record-dialog,refund-dialog,refund-parts}.tsx`, `src/routes/projects/deed.tsx`, `src/routes/clients/{data-tools,figures}.tsx`, `src/routes/leads/data-tools.tsx`, `src/routes/requests/detail.tsx`; tests `src/api.test.ts`, `src/lib/{admin10-tier-a,record-refusal}.test.ts` (new), `src/lib/{gateway,invoices,keyset-pages,notes}.test.ts`.

Commits: 8803073 (S-L3), 810c473 (S-L1), 3719111 (S-M1), 1f04acf (C3, C9), 2ae02bb (C6), 4271556 (C7, C8), 60de4e4 (C27), 7c5d572 (D1), 96f031e (D2, D3, D23), a719b72 (D4, D5, D7, D10, D14, D16), 7919ed9 (D6, D22, tests), b167668 (D8).

### Commands and results
- Single files while working: `pnpm exec vitest run` on `worker/refunds-ec2.test.ts` + `worker/auth.test.ts` (51 passed), `worker/headers.test.ts` (10), `src/api.test.ts` (23), `src/lib/keyset-pages.test.ts` (12), `src/lib/invoices.test.ts` (33), `src/lib/notes.test.ts` (33), `src/lib/record-refusal.test.ts` (3), `src/lib/gateway.test.ts` (25), `src/lib/admin10-tier-a.test.ts` (18); `apps/web` `test/spa-headers.test.ts` (49, run only).
- `node scripts/check-spa-headers.mjs --source`: ok.
- `bash tools/heavy.sh --log b1-admin-typecheck pnpm --filter @techaust/admin typecheck`: exit 0 (after one fix: a test imported `RequestView` from the wrong module).
- `bash tools/heavy.sh --log b1-admin-test pnpm --filter @techaust/admin test`: exit 0, **204 files, 5,528 tests passed**.
- `bash tools/heavy.sh --log b1-admin-build pnpm --filter @techaust/admin build`: exit 0; check-spa-headers ok (no `.dev.vars` in this worktree, so nothing to delete).
- `pnpm exec biome check` on every changed file: clean. **The whole-repository `pnpm lint` is not run yet:** it runs once, as b1's final check after the Tier B part.

### Worker bytes (this branch, `worker-budget.mjs` from the build)
| Worker | main e4902fc6 | fix/admin-10-b1 | ceiling |
|---|---|---|---|
| admin front | 123,612 bytes, 30.5 ms | 123,612 bytes, 28.9 ms | 150,000 |
| admin API | 573,964 bytes, 74.3 ms | 573,964 bytes, 86.2 ms | 800,000 |
| admin finance | 440,538 bytes, 70.7 ms | 441,019 bytes (+481: refund-ids and the route check), 73.0 ms | 800,000 (plan line 500,000) |
| admin invoices | 581,356 bytes, 90.3 ms | 581,356 bytes, 95.2 ms | 800,000 (plan line 650,000) |
Startup differences on unchanged bytes are machine load (fastest of 7).

### Not verified
- Nothing was looked at in a browser (no dev server started): the SPA changes are proved by pure tests and source-text tests only; the designer and the reviewer's live sweep should see C3's notice, D3's line, D5's states, D7's field errors, D10's Try again and D16's quiet line.
- D4's "panel keyed on the invoice, quiet reload on a new version": an action that changes the invoice now reads the panel twice quietly (the action's own `panel.reload(true)` and the version effect); harmless, but two reads where one was.
- No e2e run.

### Open questions (for the lead)
1. **D4 wording:** the stale line `DOC_ERRORS.stale_version` "Someone else saved this at the same moment. Reload and try again." now follows an automatic reload, so "Reload and" is redundant. A 07-ZW staff line such as "Someone else changed this at the same moment. The figures are up to date now, so try again." would read true; until then the approved line stays.
2. **S-L1 wording:** `provider_refund_id_invalid` reuses `outside_not_at_gateway`'s words ("The gateway shows no completed refund with that id for this payment and amount"). True for a malformed id, but a dedicated staff line (e.g. "That isn't a {gateway} refund ID.") would say why; and the core schema's `text(255)` for `providerRefundId` (fenced, `packages/core/src/schemas/payments.ts:179`) could take the same shapes as a follow-up.
3. **D10:** announcing the client search's result count needs words (e.g. "{n} clients found."); not done.
4. **Commit 810c473** cites ADM-PAY-09 (Receipts); the right ID is ADM-PAY-08 (Refunds). It was already pushed, and force-push is not allowed, so it stays; the squash merge's message can carry the right ID.
5. **D8** was done although b1's list didn't name it (the lead's S6 note implied it); D8 is otherwise unassigned in the brief.

## Early check of b1 (analyst claude-opus-5-5/high, 2026-12-12, on `fix/admin-10-b1` 1938caf): CHANGE (one medium, four low)

Skills: `security-review` invoked but its harness failed (it diffs against `origin/HEAD`, which this clone lacks), so the check is the analyst's own read; the Cloudflare skills aren't in this cloud session. The analyst is read-only, so the lead copied its reply here.

1. **Medium, Tier A staff auth (C3).** `apps/admin/src/api.ts` `signOutEnded` treats a 429 as "signed out". The admin's `/auth/logout` is a `public` row (`guard.ts:55`, returns at `guard.ts:440` before `sessionLimit`), isn't in `ADDRESS_LIMITED` (`rate-limit.ts:30-38`) and always answers 200 and clears the cookie (`auth.ts:630-650`); the only possible 429 is the zone rule at Cloudflare's edge, which revokes nothing ("a 429 still clears the cookie" is the portal's `RL_SIGNOUT`). Fix: `signOutEnded = (e) => e instanceof RequestError && e.status === 401`; in `src/api.test.ts` move `429 rate_limited` to the not-ended list and expect the step-up kept on a 429; reword the comments and the C3 report line.
2. **Low, S-L1 tests.** Add a case (if missing) showing a `chargeback` entry with a non-refund id (Stripe `dp_…`, PayPal `PP-D-…`) still goes through: the exemption at `worker/refunds.ts:~325` alone protects the lost-dispute flow.
3. **Low, S-L1 wording.** Word `provider_refund_id_invalid` in the refund dialog's error map with 07-ZW S10 (approved), not the borrowed line.
4. **Low, D3.** `proformaOnlineOf` (`src/lib/gateway.ts`) returns `unmatched` when any other review item is open (e.g. `refunded_outside` on a matched payment), so S5 would claim "It doesn't match this proforma". Use S5 only when `!proformaPending`; otherwise `GW_UI.paidOnline` plus `itemReason`, with the primary Confirm.
5. **Low, D10 (not verified).** `ClientPick` keeps only a client picked inside the picker; a caller that opens with `props.value` set can still show a blank select. Seed `chosen` from `props.value` or build its option from it.
6. **Info, D4.** The panel's quiet reload keyed on `updatedAt` holds only if the invoice page's `onChanged` reloads quietly (check `routes/invoices/read.tsx`, `types-parts.tsx`); the live re-check looks at it.

Checked and sound: S-L3 (the test, not a derivation: a derived fake would need a D1 read on the unknown path); S-M1 (`APP_HEADERS` only adds rules; portal `{}`; web doesn't use this guard; `outsideRootBlock` catches a narrower path); S-L1 shapes (the clients' old regexes moved into one file, so nothing newly refused; the only new refusal is the 400 on an `outside` refund, which would have ended as `outside_not_at_gateway`; formats match the public docs: Razorpay `rfnd_` + ~14 alphanumerics, Stripe `re_…` (`pyr_…` in one docs example), PayPal 17 upper-case alphanumerics; stub, jobs and admin test ids all fit; `encodeURIComponent` is a no-op on a valid id); C9; C6; C7 and C8; C27; D1; D2; D5; D7 (same extension set and limits as the server's `uploadHead`); D8; D14; D16; D22 (bounded at 20 pages); D23 (bounded at 10 pages). D6 checked from the builder's report only.

### Lead's triage (2026-12-12)
All six taken into b1's continuation (items 1–5 fixed with tests; item 6 checked in the code and in the live re-check). Item 1 is the GO condition for C3; the rest of the Tier A diff is GO.

## S-M2 brief (staff change their own password; Tier A staff auth; drafted by the analyst, final by the lead)

Owner's decision 2026-12-12 16:05 IST (main session's message). Builder step **b2** (route and logic; stop for the analyst's early check), then the designer builds the screen.

**Contract.** `POST /api/v1/auth/password` on the **front** Worker: `ROUTES` row `F("POST", "/auth/password", "account.own", { audit: "auth.password_change" })`, default JSON body, CSRF through the existing middleware, step-up through the existing mechanism (missing step-up → the existing `step_up_required`, nothing written). Body schema in `apps/admin/worker/` (zod/mini, namespace import; `packages/auth` is fenced and needs no change): `{ currentHash, newSalt, newHash }`, both hashes pass `isClientHash`, `newSalt` base64url decoding to exactly `SALT_BYTES` (16).

**Salt and parameters.** The browser makes a new 16-byte salt (`crypto.getRandomValues`) and runs Argon2id on the new password with it and `DEFAULT_PARAMS` through `@techaust/auth/client` (the Web Worker, as sign-in and enrolment); `pw_params` is stored as `DEFAULT_PARAMS` (keeps S-L3's rule). The current password is hashed with the stored `pw_salt` and `pw_params`, which `GET /auth/me` returns to the signed-in member (lead: yes, signed-in only); never through the public `/auth/salt`.

**Server order.** CSRF → address limit (`"/api/v1/auth/password": "RL_SIGNIN"` in `ADDRESS_LIMITED`, on top of `RL_SESSION`) → session and step-up → read the member (`status = 'active'`, `pw_hmac` and `pw_salt` set; otherwise 409 `password_not_set`) → the account lock: the login's `auth_attempts` reserve, refuse and lock under the member's `acct:` key, so a wrong current password counts toward `LOCK_AFTER` (lead: yes, the same counter; a thief needs the session **and** a fresh TOTP step-up first) → `verifyPassword(PASSWORD_PEPPER, pw_salt, currentHash, pw_hmac)` in constant time. Wrong: 400 `current_password_wrong`, counted, **never 401** (the SPA would sign the member out). Locked: the login's locked answer with `retryAfterS` and the lockout alert as at login.

**One batch through `mutate`, every condition in SQL:** `UPDATE staff_users SET pw_salt, pw_hmac, pw_params, updated_at WHERE id = ? AND status = 'active' AND pw_hmac = <the value read>` (a raced second change writes nothing: 409 `stale_version`); the `auth.password_change` audit row guarded on `changes() > 0` (never `= 1`: D1 counts trigger writes); the alert audit row `alert.2fa_change` with `summary.change = "password_changed"` and the same summary keys as the other alerts (ua, city, country), guarded on the first audit row; `UPDATE staff_sessions SET revoked_at = ? WHERE user_id = ? AND id <> <this session> AND revoked_at IS NULL`, guarded the same way; the account's failure counter cleared as `startSession` does. After the batch, `{kind: "staff.alert", auditId}` on `EMAIL_QUEUE` as the existing alerts do (jobs acks it as "ignored" until portal-10's template is on main). **This session is kept** (lead: it has just passed a step-up and the current password; ASVS asks for the *other* sessions to end), with its step-up.

**Password rules.** The rules live in the browser (`apps/admin/src/lib/password-policy.ts`: length, zxcvbn score ≥ 3, the HIBP range check; as `routes/invite.tsx`), and "not the same as the current one" is **checked on the server** (main session, 17:25 IST): the browser also sends the new password's client hash under the **stored** salt and parameters (`newHashCurrentSalt`), and the Worker refuses 400 `same_password` (07-ZW S24) when `verifyPassword(PASSWORD_PEPPER, pw_salt, newHashCurrentSalt, pw_hmac)` holds; this costs a third Argon2id run in the browser. The server sees only a client hash and can't check them, as `/invite/finish` today: a known deviation for docs/08 §3.6 (follow-up for the PC), defended by the step-up, the current-password check and the lockout. No Turnstile (signed in, step-up, address limit, lockout).

**SPA logic (builder) and screen (designer).** A pure module in `src/lib` (validation order, same-as-current, confirm mismatch, error placement by code, no 401 handling on `current_password_wrong`) and the api client call; the screen is a "Password" section in `routes/account.tsx`: current (`autocomplete="current-password"`), new (`new-password`, invite's strength meter, zxcvbn and HIBP through the same lazy import), confirm (`new-password`); `FormField`, `ErrorSummary`, the shared step-up; browser checks first with focus on the first invalid field, then Argon2id twice with a busy state, double submits guarded, then the request; success clears the fields, a notice says other devices were signed out, the sessions list reloads; errors: wrong current password on its field with focus, locked with the wait, stale, network and 5xx with the existing lines, a cancelled step-up does nothing; the password text is never kept after use.

**Tests (workerd):** wrong current password counted, the tenth locks and writes the lockout alert; a locked account refused before any check; no step-up → `step_up_required`, nothing written; bad salt or hash shape → 400; success: salt, hmac and params change, sign-in works with the new password and fails with the old, other sessions revoked and this one works; exactly one `auth.password_change` row, one `alert.2fa_change` with `password_changed`, one queued message; two changes at once: one wins, the other writes nothing; CSRF failure; the address limiter's 429; a non-active member. `split.test.ts` route ownership and parity. SPA pure-logic tests as above.

**Budget:** the admin front is 123,612 of 150,000; the estimate is +2–4 KB; measure and report. **No migration.** Copy: 07-ZW S19 onwards (drafted by the lead; until approved, "[Placeholder]").

## Builder report b1 (Tier B part) and b2 (S-M2)

Builder claude-opus-5-5/high, 2026-12-12, branch `fix/admin-10-b1`. Written as items finish (the lead's request at 69 % usage); the full summary, commands and byte counts follow at the end.

### Done so far (one line each, commit in brackets)
- Early check items 1–5 [07a4dc3, af46229, 19a13e7]: sign-out ends only on 200/401; chargeback dispute ids (Stripe `dp_`, PayPal `PP-D-`) tested; S10 on the refund id field; D3 `in_review` (matched payment with another item: "Paid online" + the item's reason, never S5); a client given to Record payment keeps its option. Item 6 checked: `routes/invoices/invoice.tsx` reloads quietly (`page.reload(true)`), so the panel's dialogs stay open. S9 on the Payments panel's stale dialogs, S11 the client search count.
- C4 [f7ed48f] dialog `close` event (`nativeCloseAction`); C2, C11 [965c638] Ctrl/Cmd+K, S1, S3, one status line; C10 [b81c05c] `isOffline`; C13, D19 [375fe82] dead lines removed (S4); C14, C15 [57ad3a1]; C16–C18 [326a60d, a51b57e, 9aafa07, 63e39c6, bf7e89a, db82d8e, 98d143a, 95f7214, b0965c6] `useShowMore`/`morePager`/`ShowMoreFoot` and the pagers moved onto it (client tabs, notes, files, time, requests, payments list, approval queues, Payments tabs, reconciliation, credit held, advices; contacts and the lead board keep their own pagers with the guard added); C19, C21, C22, C23 [981149d]; C24 [034594c] one `moneyText`; D9, D15, D17 [3114889]; D18 [16835b1] copy gate, CODE_MISSING, AMOUNT_ZERO, clickDownload (ExportRunner merge and the hand-written IST not done: see open questions); D20 [5269012] S7.
- Live items: L1 [b71d2a1] page titles; S12 [c48369c]; live C2, C8 [d6fedb9]; S14 [ac42b47] (+ S6 now "Extension recorded"); S15 [1199442]; S16/L15 [6f9f78b]; S17/L16 [29fff8b]; S18/L10 [217a9b1]; S13/L12 [e5e719d, 0b14cc3, 761c47f] with `GET /invoices/:id/next-number` (invoices Worker, `invoices.read`, read-only).
- Code stream Q2, Q4 [6e1a415]; Q3 and P2 [c68992c] (`OPEN_REFUND_STATUSES` built into the SQL; a test pins packages/db's lists).
- b2 S-M2 [96d3632, daf7da3, b7d8644]: `POST /auth/password` and `GET /auth/password` on the front Worker; `lib/password-change.ts`; api calls. Deviation: the stored salt and parameters come from `GET /auth/password` (signed in, `account.own`), not `/auth/me`: `/auth/me` is a hot route whose start-up dry-run fixtures are generated by `cpu-probe --write-fixtures`, and a new read there needs that regeneration.
- b3 (NFR-3) [b89bcd7 to 7c6046c, the `perf(admin)` commits]: done for every route, see "b3 measurements" below.
- b3 (NFR-3) first step: the shell's closure cut from 226,112 to 136,547 B gz by `lib/gateway-nav.ts` (the nav no longer pulls the payment, documents, invoices and catalogue words and zod); entry + shell + dashboard 241,666 B gz (was 261,245); the client page's tabs lazy (`components/lazy.tsx`).

### b3 measurements (NFR-3)
Method (scratchpad script `/tmp/claude-0/s/999591512705/scratchpad/b3/combo.mjs`, the main session's method): gzip level 9 of the entry chunk plus every chunk a route's chunk statically imports, shared chunks counted once. The zxcvbn dictionaries (`dist-*`) load lazily on the password screens only and aren't counted. Build `vite build --sourcemap` of 7c6046c; the plain build (no source-map comments) of the final tip reads entry 121,471, entry + shell 136,737, client 241,427.

| | Before (main session's reading, the branch before b3) | After (7c6046c) |
|---|---|---|
| entry | 119,818 | 121,471 (plain build) |
| entry + shell | 225,066 | 137,237 |
| client | 339,845 | 244,172 |
| reports (the page; each report now loads its own chunk) | 320,008 | 149,775 (heaviest report frame) |
| project | 313,444 | 222,396 |
| invoice | 313,191 | 203,597 (the page) |
| plan | 298,383 | 207,263 |
| payments | 291,745 | 229,031 |
| settings | 287,684 | 140,661 (+ a group: tax 228,041, the heaviest) |
| approvals | 282,009 | 204,711 |
| document | 270,375 | 160,492 |
| lead | 264,208 | 218,902 |
| dashboard | 259,990 | 223,548 |
| time | 250,797 | 176,265 |

Every route chunk is now under 250,000 B gz on top of entry and shell (the heaviest is client, 244,172). Still over, honestly: a view and the parts it loads on its first render together. The invoice read view with its ledger panel 261,466 (232,337 + the panel); a proforma's read view with its proforma parts 269,665; the invoice editor view 243,191. The next levers would be splitting `lib/documents.ts` (27 KB raw, imported by 34 modules) and the panel's gateway parts; neither is done.
How: the shell no longer imports `lib/gateway.ts` (`lib/gateway-nav.ts`); small modules for words and rules that pulled big ones (`lead-stages`, `countries`, `lead-dates`, `qty`, `catalogue-labels`, `signature-scale`, `copy-zm-limits`, `payment-href`; `Fact` in `components/display.tsx`); `components/lazy.tsx` (`lazyNamed`, `LazyPart` with the shared loading rows) for the client tabs, project tabs, settings groups, each report, the invoice and document views, the Payments tabs and dialogs, the ledger panel and its dialogs; `routes/invoices/types-parts.tsx` split into `fx-parts.tsx` (editor) and `proforma-parts.tsx`. No feature or words changed. `lib/lazy-boundaries.test.ts` fails a static import that would undo a boundary; `lib/split-modules.test.ts` pins the split modules to their sources.

### Files changed (b1 Tier B, b2, b3; `git diff --stat origin/design/admin-10...fix/admin-10-b1` for the full list)
- Worker: `worker/auth.ts`, `worker/password-change.ts` (+ test), `worker/guard.ts`, `worker/alerts.ts`, `worker/rate-limit.ts`, `worker/invoice-issue.ts` (`nextNumberOf`), `worker/routes-invoices.ts`, `worker/refunds.ts`, `worker/gateway/refund-events.ts`, tests `next-number.test.ts`, `open-refund-statuses.test.ts`, `rbac.test.ts`, `split.test.ts`, `invoices.test.ts`, `m75-hardening` and `accountant-read-only` lists.
- SPA libs: `api.ts`, `lib/{copy-zw,copy-gate,page-title,search-keys,audit,invoice-type-labels,password-change,emails,format,invoices,keyset-pages,gateway-nav,lead-stages,countries,lead-dates,qty,catalogue-labels,signature-scale,copy-zm-limits,payment-href}.ts` and their tests (`admin10-tier-b`, `shared-ids`, `search-keys`, `password-change`, `split-modules`, `lazy-boundaries`).
- SPA components and routes (behaviour and loading only, no new design): `components/{lazy,dialog-focus,dialog,data-table,display,form,keyset-foot,states,ui,use-show-more}`, `components/shell/{app-shell,global-search,nav}`, the pager call sites listed above, `routes/{account-notifications,advices,approvals,audit,clients,dashboard,dashboard-finance,documents,emails,invite,payments,reconciliation,reports,requests,settings,shell,sign-in,time}`, `routes/invoices/{invoice,read,editor,types-parts,fx-parts,proforma-parts}`, `routes/projects/{project,overview}`, `routes/clients/{client,overview,figures}`, `routes/payments/*`.

### Commands and results (final)
- `bash tools/heavy.sh --log final-admin-typecheck pnpm --filter @techaust/admin typecheck`: exit 0.
- `bash tools/heavy.sh --log final-admin-test pnpm --filter @techaust/admin test`: 212 of 213 files, 5,625 of 5,626 tests passed; the one failure was `worker/invoices.test.ts` "every invoice route is declared" (the S13 next-number row was missing from its list). Fixed in 9dc7dc5 (`test(admin): the invoice route table lists the next-number read`); `vitest run worker/invoices.test.ts` then 20 of 20. The whole suite was not re-run after that one-line test change.
- `vitest run src` (SPA, through heavy.sh): 59 files, 911 tests passed before the last b3 step; `lib/lazy-boundaries.test.ts` 6 of 6 after it.
- `bash tools/heavy.sh --log final-lint pnpm lint` (once): exit 0, 14 warnings and 6 infos, all in files this branch doesn't touch (`apps/web`, `apps/portal` CSS, `packages/core/src/public-text.ts`, `packages/pdf/test`).
- `vite build` then `check-spa-headers.mjs admin` (ok) and `worker-budget.mjs` per Worker (the `.dev.vars` copies deleted from `dist/` first, as before).

### Worker bytes (final tip)
| Worker | main e4902fc6 | fix/admin-10-b1 | ceiling |
|---|---|---|---|
| admin front | 123,612 bytes, 30.5 ms | 126,682 bytes (+3,070: `GET`/`POST /auth/password`), 31.4 ms | 150,000 |
| admin API | 573,964 bytes, 74.3 ms | 574,152 bytes (+188), 92.7 ms | 800,000 |
| admin finance | 440,538 bytes, 70.7 ms | 441,236 bytes (+698: refund-ids, `OPEN_REFUND_STATUSES` in SQL), 66.6 ms | 800,000 (plan line 500,000) |
| admin invoices | 581,356 bytes, 90.3 ms | 582,508 bytes (+1,152: `GET /invoices/:id/next-number`), 95.1 ms | 800,000 (plan line 650,000) |
Startup is the fastest of 7 under machine load; differences on near-equal bytes are load.

### Not verified
- No browser run: the screens' look after the lazy boundaries (loading rows appear where a part's code arrives) and the S-M2 screen (designer's) are unchecked live. No e2e run.
- The whole admin suite after the last one-line test fix (only that file re-run).
- The `/auth/password` start-up dry run: the route isn't in the warm set, so no fixture was added; cold CPU on staging not measured.

### Open questions (for the lead)
1. The audit label for `auth.password_change` shows `[Placeholder] changed their password` (no 07-ZW line): a line is needed (suggested: "{name} changed their password").
2. S-M2 reads the salt and parameters from `GET /auth/password`, not `/auth/me` (hot route with generated fixtures; see the b2 line). Keep, or regenerate the fixtures and move it?
3. NFR-3 left over: a view plus the parts it loads on first render (invoice read + ledger panel 261,466; proforma read + its parts 269,665). Next lever: split `lib/documents.ts` and the panel's gateway parts (a further task?).
4. D18: the ExportRunner merge isn't done, and the hand-written IST dates wait on Q1.
5. Core follow-up (packages/* is off-limits here): `@techaust/core/form-labels` and `core/settings` pull classic zod into SPA chunks.
6. Commit 810c473 cites ADM-PAY-09 where ADM-PAY-08 was meant (pushed; not rewritten).
7. The search key label width (`.gsearch__key`) is the designer's; S34, S37 and S38 weren't needed (no convert or reconciliation words touched).

### Lead's triage of builder b1 (Tier B), b2 and b3 (2026-12-12)
Merged `fix/admin-10-b1` (61d6367) into `design/admin-10` (e0ad3ee); the lead re-ran on the tip e0ad3ee: `pnpm --filter @techaust/admin typecheck` exit 0; `pnpm --filter @techaust/admin test` **213 files, 5,626 tests, all passed** (both through `tools/heavy.sh`, logs `.logs/admin10-typecheck.log`, `.logs/admin10-test.log`). Answers to the builder's questions:
1. The `auth.password_change` audit label: 07-ZW S42 "{name} changed their password" (drafted; goes in the last batch); "[Placeholder]" until approved.
2. S-M2 keeps `GET /auth/password` for the salt and parameters (not `/auth/me`): `/auth/me` is a hot route with start-up fixtures, and a separate read keeps the member's salt off every page load. Lead decision.
3. The invoice and proforma read views with the parts they load on first render (261,466 and 269,665 gzipped) are over NFR-3 in practice even though the static-import gate passes: they stay in this stream (builder step b4: split `lib/documents.ts` and the panel's gateway parts), not a separate task.
4. D18's ExportRunner merge joins b4; the IST dates wait for Q1 (follow-up).
5. Core pulls classic zod into SPA chunks (`core/form-labels`, `core/settings`): a follow-up for the PC.
6. 810c473's PRD ID: the squash message carries ADM-PAY-08 (follow-up line already there).
7. `.gsearch__key` width: designer d1.

**Next, after the 21:40 IST reset:** the analyst's early check of b2 (S-M2, Tier A) and a look at b3's lazy boundaries **in parallel with** designer d1 (the screens, on the merged b1–b3) → builder b4 on the designer's result (fixes from the check, the NFR-3 leftovers including any the designer's screens add, D18's ExportRunner) → reviewer (code + visual) → fixes → re-check. (Changed 2026-12-12 21:45 IST: the designer starts now rather than after b4, so the two longest steps don't run back to back; b4's refactors come after the designer's screen edits to avoid conflicts.)

## Early check of b2 (S-M2) and b3 (analyst claude-opus-5-5/high, 2026-12-12, code as at e0ad3ee): CHANGE (small; no critical or high)

Skills: `security-review` loaded, its harness failed (no `origin/HEAD` in this clone), so the security read is the analyst's own; the Cloudflare skills aren't in this session. Ran (through `tools/heavy.sh`): `worker/password-change.test.ts` + `worker/split.test.ts` 533 passed; `src/lib/password-change.test.ts` + `src/lib/lazy-boundaries.test.ts` 11 passed. Copied by the lead from the analyst's reply.

**Verified as the brief asks:** CSRF before the guard (test :193); `RL_SIGNIN` on POST only (real order CSRF → `RL_SESSION` → session → address limit: harmless, no D1 before the per-session limit); step-up checked in the route before anything is reserved and again in `PASSWORD_CHANGE_SQL`; the active-member read and 409 `password_not_set` with the reservation given back; the lock is sign-in's own (same `acct:` key, `attempt()` with `RESERVE_GATED_SQL`, `ipFail`, `lockoutAlert` + `queueAlerts` at `LOCK_AFTER`, sign-in's 429 with `retryAfterS`; test :136 proves the tenth wrong password locks sign-in too); never 401 on a wrong password (400 `current_password_wrong`); `timingSafeEqual`; same-password decided on the server (400 `same_password`, test :159); salt exactly 16 bytes base64url (test :169), `pw_params` = `DEFAULT_PARAMS`; one batch through `mutate` (compare-and-set on the read `pw_hmac` → 409 `stale_version`; audit guarded on `changes() > 0`; `alert.2fa_change` with `password_changed` and the usual summary keys; other sessions revoked, this one and its step-up kept; the account counter cleared; the alert message queued after the batch only when done, as `/recovery/regenerate`); GET returns only the member's own salt, `no-store`, cross-site GETs refused; both rows on the front, `split.test.ts` parity; front 126,682 of 150,000; not in the warm set. b1 Tier B items touching auth (C22, C9, C4) are right. b3: headings and tab focus survive (outside the boundaries); a lazy dialog opens only once its code has arrived, so the opener is captured.

**Items:**
1. **Medium (b3), `components/lazy.tsx:14-18`, `main.tsx:65`:** `LazyPart` is a bare `Suspense`; a chunk that fails to load after a deploy bubbles to the root `errorElement`, replacing the whole shell and losing anything typed (b3 turned ~45 in-screen clicks into such points; `React.lazy` keeps the rejection, so only a reload helps). Fix: a small error boundary inside `LazyPart` showing the existing `Failed` wording and Reload inside the part's own box; the dialog variant (`fallback={null}`) shows the line in the screen's status line; a test with a rejecting `lazyNamed` loader (the part's Reload renders, the heading stays).
2. **Medium (merge order):** jobs acks `password_changed` as "ignored" until portal-10's template and `CHANGES` entry are on `main`, so a password change emails nobody (ASVS 5.0 asks for a notice). Fix: portal-10's change on `main` before or with admin-10, or admin-10 held for production until then. No code change in b2.
3. **Low (tests), `password-change.test.ts:90-124`:** "the failure counter cleared" isn't really tested (the later `/auth/login` calls re-write it): assert `attemptsRow(key)` is null right after the 200; also assert this session's `step_up_until` is unchanged.
4. **Low (tests), `:186-191`:** the race test also asserts one `alert.2fa_change`, one queued message, the winner's salt stored, no sessions revoked by the loser.
5. **Low (tests):** (a) an expired step-up → 403, nothing counted; (b) `PASSWORD_CHANGE_SQL` run directly on a session with a past `step_up_until` or revoked → `changes = 0`; (c) the tenth wrong password also queues the lockout message, with `ua`/`country`/`city` in its summary; (d) a wrong current password counts the address's `ip:` failure; (e) GET for a member with no password → 409 `password_not_set`; (f) a deactivated member's POST → 401, nothing written.
6. **Low (hardening, lead decision):** a sign-in challenge issued with the old password before the change can still be finished within `CHALLENGE_TTL_MS` (5 min) with a valid TOTP or recovery code; the new session isn't among the ones ended. (A, recommended) record it as residual risk in the docs/08 §3.6 S-M2 row; (B) bind the challenge to the password (needs the fenced `packages/auth` `Challenge` type).
7. **Low (doc), `worker/rate-limit.ts:29`, `:74`:** two comments say the limited rows are public sign-in rows that run before the guard; not true for `/auth/password` (one clause each).
8. **Low (SPA), `src/lib/password-change.ts:45`, `:75`:** three Argon2id Web Workers at once (~19 MiB each) via `Promise.all`; on a low-memory phone one can fail and the plain `Error` is shown as the network line. Fix: hash one after another, and map a hashing failure to the sign-in screen's existing hashing-failure line (or a copy question if there is none).
9. **Low (b3 a11y), `lazy.tsx:16`:** the default fallback `SkeletonRows` is `aria-hidden` with no status text; add the visually hidden `role="status"` "Loading…" as `DocSkeleton` has.

For the lead (approved copy): S24 "Choose a password you haven't used here before." is checked against the current password only (older ones aren't kept).

### Lead's triage (2026-12-12)
Items 1, 3, 4, 5, 7, 8, 9 go to builder step **b4** (after designer d1, on its result; item 1 and 9 are shared-component changes the designer is told about so it doesn't build on the bare `Suspense`). Item 2: a merge-order condition for the main session (below, "Follow-ups"). Item 6: option A (residual risk in the docs/08 §3.6 S-M2 deviation row, PC follow-up). S24: a wording fix, "Choose a password that's different from your current one." (07-ZW S24 revision, in the last batch), since only the current password is compared.

### origin/main taken in (2026-12-12, after #231 at b1389bd3)
Merged cleanly; `pnpm install --frozen-lockfile` (the lockfile changed). On the merge: admin typecheck exit 0; admin test suite **213 files, 5,632 tests, all passed**; the admin build's NFR-3 gate (`scripts/worker-budget.mjs admin`): entry 122,078 + layout shell 15,298; **landing dashboard 222,497; heaviest route client 242,179 gzipped (limit 250,000)**; next payments 227,152, dashboard 222,497, project 220,936, lead 218,078. The gate then refused admin's allow-list entry as stale, so `scripts/spa-budget-allow.json` is `[]` (the entry is removed, as the main session asked). Worker bytes: front 126,682, API 574,104, finance 441,237, invoices 582,503 (all within ceilings). Locally the plain build still copies each Worker's `.dev.vars` into `dist/` and `check-spa-headers` refuses it, so the budget scripts were run by hand after deleting those copies.

### Lead's triage of b4w (2026-12-13)
Merged `fix/admin-10-b4w` (bf3a8dc1) into `design/admin-10` (6e1c3b71). F3 done (hashed `/assets/theme-boot-*.js`, immutable; `scripts/check-spa-headers.mjs` gains `checkEntryScripts`, which also checks the **portal** build: passes today; portal-10 and the main session should know the shared script changed). F5 done as asked but the advance route's first call stays at ~6 ms locally (about 1–1.5 ms saved): the remaining first-call cost is shared by every warmed route on this machine, so more dry-run calls won't move it. **Lead decision:** builder b4 profiles that shared first-call cost (`node scripts/cpu-probe.mjs --profile`, time-boxed) and fixes it if one cause stands out; the staging cold reading after the next staging deploy (runbook `cpu-baseline.md`) is the gate and is a follow-up for the main session. The reviewer checks the warm app's `newId` path (dry-run writes go only to the made-up D1 and are dropped; real requests keep UUIDv7).

### Lead's triage of designer d1 (2026-12-13)
Merged `fix/admin-10-d1` (5c079f1b) into `design/admin-10` (521bf64d; the run file's two appended reports kept side by side). d1's own results on its tip: admin typecheck 0; admin suite 216 files, 5,647 tests passed; `pnpm lint` 0; the extended `e2e/sweep.spec.ts` 13 passed (axe 0 and no sideways scroll at 375/768/1024/1440 in both themes, titles and row-link targets on every route, reflow at 320/1280/1600/1920); NFR-3 client 245,714, dashboard 226,440. Answers: (1) M12's `convertsTo` / `convertedTo.type` in `GET /documents/:id`: yes, builder b4; (2) M2 "Paid on {date}": 07-ZW S43 (batch 5); (3) Your account's intro: 07-ZW S44 (batch 5); (4) 3fd8e18's PRD ID: the squash message carries the right one. The lead re-ran on the merged tip (d1 + b4w, 521bf64d onwards): admin typecheck 0; the admin build's only refusal was the local `.dev.vars` copies in `dist/` (as before), and after deleting them `check-spa-headers` ok and `worker-budget.mjs`: front 126,900 (30.5 ms), API 574,322 (78.4 ms), finance 441,398 (60.6 ms), invoices 593,704 (100.6 ms), all within ceilings; NFR-3 entry 123,305 + shell 15,949, landing dashboard 226,440, heaviest client 245,714 (limit 250,000, no allow-list entry); admin suite **216 files, 5,649 tests, all passed**.

### Fix step b4 (builder): the remaining logic, after the 02:40 IST reset
Sub-branch `fix/admin-10-b4` from `origin/design/admin-10` (d1 and b4w merged). Items, each with tests, commit and push after each:
1. **Early check of b2, item 8:** the three Argon2id runs one after another (not `Promise.all`); a hashing failure (not a `RequestError`) shows the sign-in screen's existing hashing-failure line if there is one, else report it as a copy question.
2. **F2 (medium):** a signed-out visit loads nothing of the shell or dashboard before the session is known: gate the protected branch on the session before any child `lazy` runs (a parent loader that redirects, or the signed-out screens outside the protected tree); measure requests and bytes of a signed-out `/` before and after; keep the 401 → sign-in behaviour and deep-link return as today.
3. **F4 (low):** the zxcvbn dictionaries load on the first keystroke in a password field (invite and the S-M2 section, which now share the strength meter), not on page load; measure `/invite` before and after.
4. **NFR-3 first render:** the invoice read view with its ledger panel (261,466) and a proforma's read view (269,665) measured as what they load on first render: bring both under 250,000 (split `lib/documents.ts` and the panel's gateway parts) and widen the client route's headroom (245,714 now); report every route's gate figure and these two first-render totals before and after.
5. **M12:** `GET /api/v1/documents/:id` adds `convertsTo` (from `invoiceTypeFor`, for a convertible estimate) and `convertedTo.type`; the confirm title and Sales' line follow them (07-ZW S34 words); tests for both fields and every role.
6. **D18:** the ExportRunner merge (one export runner for the data tools).
7. **F5 follow-up (time-boxed, about 30 minutes):** profile the first-call cost shared by every warmed route on the invoices Worker (`node scripts/cpu-probe.mjs --profile`); fix it only if one cause stands out and the fix is small and safe; otherwise report the profile's top frames.
8. S42, S24's revision, S43 and S44 (approved 2026-12-13 00:20 IST): S42 replaces the `[Placeholder]` audit label; S24 in `PASSWORD_COPY.same`; S43 on the link card; S44 in Your account's intro.
Fence and rules as before (portal-10's lines in `invoice-send.ts`, `invoice-send.test.ts`, `offers.test.ts` untouched; no migrations; `scripts/spa-budget-allow.json` stays `[]`). Report under "## Builder report b4".

### Lead's triage of builder b4 (2026-12-13)
Merged `fix/admin-10-b4` (42a29c6a) into `design/admin-10` in a side worktree (the reviewer is reviewing the earlier tip 3c8eed02 in the main checkout; b4's diff goes to the re-check). b4's own results: admin typecheck 0; admin suite **221 files, 5,675 tests passed**; `pnpm lint` 0; admin build 0. NFR-3: entry 123,649, shell 15,964, dashboard 220,627, client 238,259 (heaviest); first render: invoice view + ledger panel 242,299 (was 261,739), proforma view + parts + panel 244,848 (was 269,805). Workers: front 126,900, API 574,541, finance 441,398, invoices 584,553 (−9,151). F2: a signed-out `/` loads 8 requests, 169,802 B gz (was 60, 298,027). F4: the dictionaries load on the first keystroke. F5 profile: nothing in the bundle stands out (settings merge 4.1 %, row reader 4.0 %, zod ~6 % total); the staging cold reading stays the gate (follow-up).
**For the re-check (Tier A, staff auth):** F2 builds the router only once signed in (`lib/app-gate.ts`; signed-out sign-in outside the router; `SessionProvider` wraps the router): check the deep-link return, the 401 → sign-in path, `/invite`, sign-out, the step-up and the session expiry; and `vite.config.ts` marking `lib/documents.ts` side-effect free (guarded by `doc-split.test.ts`).
Answers: (1) a hashing failure gets its own line on both the sign-in and the password change: 07-ZW S45 (batch 6); (2) M12: `convertedTo` also carries the made document's status, and once it is issued Sales' line drops "draft": 07-ZW S46 (batch 6), the builder's fix step after the review; (3) D18's aligned "Try again" behaviour: accepted.

## Review 1 (reviewer claude-opus-5-5/high, 2026-12-13, on 3c8eed02: b1–b3, b4a, b4w, d1): SEND BACK (2 high, 3 medium, 9 low)
Skills: `code-review` (its helper's six findings checked by hand and kept: R4, R5, R7, R8, R9, R10), `security-review` (harness failed: no `origin/HEAD`; the Tier A read is the reviewer's own), `frontend-design:frontend-design`. Copied by the lead from `.logs/admin-10/review-1.md`.

**Verdict: SEND BACK**: 2 high, 3 medium, 9 low. Both highs are reflow failures at 320 px (WCAG 1.4.10): one a regression from d1's L6 fix (Emails), one a `.docno` rule that stops gateway ids and document numbers wrapping (Payments, receipts). Everything else held up: S-M2 end to end, the Tier A Worker changes, and axe 0 in 1,080 page loads across four roles.

#### Skills
- `code-review` loaded (high, target design/admin-10). I checked each of its helper's six findings by hand and kept all six: R4 (refund INR in USD), R5 (invite 429/5xx, also live), R7 (password-change alert row; its missing email is the known portal-10 merge-order follow-up, not a new finding), R8 (sign-out notice), R9 (Approvals copy) and R10 (open-refund lists).
- `security-review`: invoked, but its harness failed (`git diff origin/HEAD...`: this clone has no `origin/HEAD`). The Tier A read below is my own.
- `frontend-design:frontend-design` loaded and used as the visual bar for the live pass (this review builds nothing).

#### Part 1: code (diff origin/main...design/admin-10, 256 files)

##### What I checked and found sound
- **S-M2 Worker** (`worker/auth.ts` GET/POST `/auth/password`, `password-change.ts`, `guard.ts` rows, `rate-limit.ts`): CSRF → `RL_SESSION` → session → `RL_SIGNIN` address limit → body → step-up (route and `PASSWORD_CHANGE_SQL`) → sign-in's own `acct:` reservation → constant-time current check → same-password check on the server → one `mutate` batch (compare-and-set on the read `pw_hmac`, audit guarded, alert row, other sessions revoked, counter cleared), alert queued only after success; reservation given back on `password_not_set`, `same_password` and `stale_version`; wrong password 400 never 401. Live end to end (below).
- **S-L1** (`gateway/refund-ids.ts`, three clients `encodeURIComponent`, route 400 `provider_refund_id_invalid` only for `origin: "outside"`, chargebacks exempt); **S-L3** (test pinning `DEFAULT_PARAMS`); **S-M1** (`X-Frame-Options: DENY`; `APP_HEADERS` per app, portal `{}`).
- **C3/C9** (`signOutEnded` = 401 only besides ok; `freshSession` on totp/recovery/invite totp/logout; `noteUnauthenticated` on every 401 path incl. the three XHR uploads; `signedOut` clears step-up).
- **F5 warm `newId`** (`context.ts`): counter ids only when `c.var.warm === true`, which only `createApp(…, { warm: true })` sets (`app.ts:115`); real requests keep `uuidv7()`; `mutate`'s audit id, the warm access row and `invoice-advance.ts` ids go through it. Sound.
- **`checkEntryScripts`** (`scripts/check-spa-headers.mjs`): portal `index.html` has only its module entry, so the portal build passes; the rule skips other hosts. Sound.
- **Ctrl+K** (`lib/search-keys.ts`): no modifier besides Ctrl (Cmd on a Mac), works from fields; "/" no longer opens (live). **C11** status line (live: "1 result", "Nothing matches …", S3 on a 503).
- **`focus-rescue.ts`**: acts only while focus is on `<body>`; anything that places focus wins; pure decision tested. Live: sign-in, password form, settings save (focus to the h1), sign-out failure notice all correct.
- **`LazyPart`** boundary: a failed chunk shows the line and Reload in the part's box, h1 and shell kept (live); see R5 for the one gap.
- **Toasts** (`toast.tsx` `place()`), **`LiveRegion`**, **`useShowMore`/`morePager`** (one press at a time, stale answers dropped by ticket, failure kept with cursor, dedup by id): sound.
- **Money formatting**: one `moneyText` (core `formatMoney`); refund picker in each payment's own currency (D14). One currency slip in the audit log (R3).
- **Role visibility**: new rows `GET/POST /auth/password` (`account.own`: all four roles), `GET /invoices/:id/next-number` (`invoices.read`: Owner, Staff, Accountant; Sales has no invoices screen). Dashboard `finance` is only sent when the tile is allowed (`worker/dashboard.ts:172`), so dropping the `{available:false}` type branch is safe.
- **D1 budget**: password change = 1 batch (attempt) + 1 batch (mutate) or 1 log batch; next-number = 1 batch of 3. D23's `readDocReview` ≤ 10 sequential page reads from the SPA (bounded).
- **Fence**: `git diff origin/main...design/admin-10 -- apps/admin/src/lib/invoice-send.ts apps/admin/src/lib/invoice-send.test.ts apps/admin/src/lib/offers.test.ts packages apps/portal apps/jobs apps/web .github` is empty: portal-10's lines are untouched.
- Tests: the tip's code equals 521bf64d's (only run-file commits since), where the lead ran admin typecheck 0 and the admin suite 216 files / 5,649 tests green; I did not re-run them.

- Branch state: `origin/main` has moved since the merge base (b1389bd3 → de926d3d, #232, web only, no file under `apps/admin` or `scripts/check-spa-headers.mjs`). Take `main` in before the PR (no conflict expected).

#### Part 2: visual (live, local, `node scripts/dev.mjs admin` at offset 0, stopped)
- Data: the main checkout's local D1 (the first audit's sample: crore payment, 100-character client, 56 leads, the stub gateway payments, refunds, the long staff address), plus throwaway Owner ×7, Accountant ×2, Staff ×2, Sales ×2 enrolled over the API (`/tmp/claude-0/s/999591512705/scratchpad/admin-10-review/state/`). One session per width/theme combination and a 1.5 s pause, so the per-session limit (240 a minute) never left a skeleton: 1,080 sweep loads, 0 stuck loading.
- **Sweeps** (`sweep.mjs`; in-app theme against the opposite OS theme, reduced motion): Owner at 1440, 768 and 375 in both themes (540 loads, 90 routes); Accountant, Staff and Sales at 1440 light and 375 dark (180 each); Owner reflow at 320 light and 1920 dark. Results: **axe 0 (WCAG and best practice) in every load**; every tab title "{screen} · TecHaust Admin" (L1); one h1 everywhere; no text under 12 px (the 14 px lines are hints and captions); console only the deliberate 404s (and 429s in my fast reflow pass, re-run by hand). **Sideways scroll:** `/emails` at 320, 375, 768 and 200 % zoom (R1); `/payments` lists and payment records at 320/375 and an export invoice's receipt link at 320 (R2). Nothing else from 320 to 1920.
- **Gates** (`gates.mjs`): Accountant 19 routes, forced colours at 1280 light, text spacing at 375, 200 % zoom (640 × 450 @2x), keyboard at 375 dark. Staff: keyboard, zoom and forced colours dark. Forced colours: the current rail item is in Highlight, the open tab keeps its mark, the wordmark is visible (L9/C5 ✔). Keyboard: focus always visible and never covered (chart bands draw their own ring). Text spacing: R2, R3 and R13. Zoom: R1 only.
- **Flows**: S-M2 (below); Ctrl+K and "/" (C2); search status lines incl. a 503 (C11, S3); phone search Tab order with the covered bar inert (L2: Close search, then the page); sign-out network failure (C3: S2 notice focused, Try again, axe 0); a lazy chunk blocked (b3 item 1: failure in the part's box, shell kept; R6); invite with a bogus link (L17 ✔) and a 429 (R5); sign-in arrival focus, empty fields with the app's own errors, refusal focused (L4, L19, L3 ✔); rail at 1280×900 and 1440×900 (L5: Settings reachable, hit test lands on itself, edge fade); Settings › Company save at 375 dark (L11: focus to the h1; toast clear of it); proposal Send panel blockers at 1280 light and 375 dark (L20: three 44 px rows, each centre opens its own section); editable line Tax "CGST … SGST …" (L13); Issue dialog with client, total, due (L12); Approvals (L16 partly: R11); M7 refund read-back ("You're refunding ₹9,87,65,432.10 by our bank transfer…", rupees in the field's description, axe 0); the Payments panel on a paid INR invoice and two USD export invoices at 1280/1440/375 (M2 card full width with a chevron, M3/M5 nothing past the panel, M4 "Refund a payment" in the head); convert line (M11/M12: Owner "Converted to a proforma draft. Open the proforma draft"; Sales still "an invoice draft", b4's item 5); statement at 768 with crore amounts (L8 ✔); care plans at 320 (L24 ✔); phone dashboard (L25 ✔: 5 activity rows, Show more); client at 375 (L21 ✔: breadcrumb stops at the parent); project at 1024 (L26 ✔); catalogue with text spacing at 375 (L27 ✔); Time at 320 (R12).
- **S-M2 Password section, end to end** (Staff, 1280 light; Sales, 375 dark): empty submit → ErrorSummary focused ("Enter your password.", "Use at least 12 characters."); mismatch → its field focused, S-line; wrong current password (after the step-up dialog: POST 403 → step-up 200 → 400) → field cleared and focused, "That isn't your current password."; same password → 400 `same_password` on the New password field (S24's first wording; its revision is b4's item 8); success → 200, fields cleared, the S27 notice focused, sessions list reloaded; lockout: 9 wrong tries over the API and the 10th in the browser ("That isn't your current password.", the lock starts), the 11th: "Too many wrong passwords. Your account is locked for 15 minutes; try again after that." focused. axe 0 at every step. The breach (HIBP) check could not be reached (the proxy refuses api.pwnedpasswords.com): the form went on without it, as the invite does.

#### Findings (most severe first)
Screenshots: `/home/user/techaust_platform/.logs/admin-10/shots-review/` (`flows/`, `spot/`, `gates/`, `pw/`, `sweep/`). Scripts and raw rows: `/tmp/claude-0/s/999591512705/scratchpad/admin-10-review/` (`results/*.jsonl`).

##### R1. HIGH (regression from d1's L6 fix): Emails: a long recipient address can't wrap any more, so the page scrolls sideways from 320 to 768 px
- Where: `/emails`, Owner and Staff (every role that opens it), both themes: 320 px `scrollWidth` 685 > 320; 375 px 685 > 375; 768 px 1040 > 768 (the table, 952 px wide, pushes the page 272 px); 200 % zoom 685 > 640. Shot `spot/emails-375-dark.png` (the card and the address run off the right edge); sweep rows `results/owner.jsonl`, `results/staff.jsonl`.
- What: `apps/admin/src/emails.css:28-34`: `.ml-to` became `display: inline-flex` (d1, L6). The link holds `<Address>` (`routes/emails.tsx:118-121`), which draws the address as one span per segment so it can break; as flex items on one unwrapped line they can't, so the card (375) and the table's "To" column (768) take the whole address's width. d1's e2e sweep passed because `e2e/sample-data.ts` has no long address.
- Why: WCAG 1.4.10 Reflow; the brief's "no sideways scroll 320–1920"; long-data state. A regression of a screen that passed in the first audit.
- Fix: keep the link inline and give it the 44 px target another way, e.g. `display: inline-block; padding-block: calc((var(--target-min) - 1lh) / 2)` with `max-width: 100%`, or add `flex-wrap: wrap; min-width: 0; max-width: 100%` to the flex version; then check 320, 375, 768 and 1440. Add the long address the first audit used (`a.very.long.invited.staff.member.address.for.wrapping.checks.number.one@example.test`) to the e2e sample, so the sweep catches it.

##### R2. HIGH: `.docno` never wraps, so gateway references and document numbers break reflow at 320 px (Payments lists, payment records, the invoice's receipt link)
- Where: `/payments?tab=all` (Owner), `/payments` and every tab and payment record under it (Accountant's and Staff's first tab), `/payments/:id`: 320 px 393 > 320, 375 px 393 > 375 (with text spacing at 375: 469). The reference is drawn over the Amount ("$4,000.00" unreadable): shot `flows/payments-all-320-light.png`, also `flows/over-accountant-_payments-375-dark-s0.png`. An export invoice's Payments panel at 320: the receipt link "TH/RCT/2627/0003" runs 5 px past the card and the viewport (325 > 320, `/invoices/01a26a01-…`; shot `flows/exp2-receipt-320.png`).
- What: `.docno { white-space: nowrap }` (`apps/admin/src/screens.css:116-120`) beats `.break { overflow-wrap: anywhere }` (`apps/admin/src/app.css:114-116`), so every `docno break` cell is unbreakable: `routes/payments.tsx:424, :852, :932`, `routes/payments/panel.tsx:603`, `routes/reconciliation.tsx:236, :365, :369, :481, :517`; the receipt link (`.rf-receipt__link .docno`) has no `break` at all. The overflowing ids here are the local stub's long gateway ids, but a 22-character RTGS UTR or a real Stripe id (`pi_` + 24 characters) already fills the half-width cell at 320 and runs into Amount. Not new in this branch, but in its scope (every screen, long data).
- Why: WCAG 1.4.10 (overlapping content and two-dimensional scrolling at 320 CSS px); the brief's 320–1920 gate. An accessibility failure, so at least high.
- Fix: `.docno.break { white-space: normal; overflow-wrap: anywhere; }` beside `.break` (or `white-space: normal` inside `.break`), and `break` on the receipt link's number (or let `.docno` wrap below 30rem). Add a long UTR and a long gateway id to `e2e/sample-data.ts` and `/payments?tab=all` with rows to the 320 px sweep.

##### R3. MEDIUM: Dashboard "Invoiced" tile: crore amounts run past the tile's border on a phone
- Where: `/`, Owner and Accountant (the finance tile), both themes. Table right 371 px against tile right 359 px at 375; 319 against 304 at 320 (no page scroll, but the figure crosses the card's border). With text spacing at 375 the page scrolls 59 px (434 > 375). Shots `flows/dash-fin-375-dark.png` ("₹1,24,70,678.50" over the right border), `flows/dash-fin-spacing-375.png`.
- Why: a visible defect in the long-data state (the L8 family, fixed only on the statement); the brief's text-spacing gate.
- Fix: in `routes/dashboard-finance.css` (`.fin-invoiced`, :110 on), below about 30rem put "This month" and "This financial year" on their own rows per currency (or let the amount step down a size and wrap); add a crore invoice to the e2e sample.

##### R4. MEDIUM (one-line): the audit log shows a USD refund's INR figure as dollars
- Where: `apps/admin/src/lib/audit.ts:502` (`plainFact` formats every `*Minor` key in the summary's `currency`), fed by `apps/admin/worker/refunds.ts:701` (`refund.inr`: `{ currency: row.currency /* USD */, inrMinor }`). The Owner records ₹83,000.00 as the bank's INR debit, and the log and its CSV say "Inr: $83,000.00". (Code read; the sample data has no recorded INR figure.)
- Why: a money figure in the wrong currency in the Owner's record (CLAUDE.md money convention; L15's own aim).
- Fix: a key named `inrMinor` or ending in `InrMinor` is INR whatever the summary's currency; add the case to the L15 tests.

##### R5. MEDIUM: the invite page calls a rate limit or a server failure a broken link, and tells the person to ask for a new invite
- Where: `apps/admin/src/lib/format.ts:59-66` (`inviteStartFailure`), `routes/invite.tsx:52-63`. Live: `/auth/invite/start` answering 429 `rate_limited` shows "This invite link isn't complete. Open it again from your email, or ask the owner for a new invite." (shot `flows/invite-429-375-dark.png`). `RL_INVITE` allows 10 a minute per address (`apps/admin/wrangler.jsonc:47`), so a few reloads reach it; any 5xx does the same.
- Why: the wrong error (docs/06: say what happened and how to fix it), and following it makes the owner send a new invite, which replaces the valid one.
- Fix: use S14 only for the shape refusal (400 `invalid`); `rate_limited` and 5xx keep the server's words (`errorText`). Add 429 and 500 cases to `lib/admin10-tier-b.test.ts`.

##### R6. LOW: once one lazy part fails, every other part shown in the same `LazyPart` says "Reload the page…"
- Where: `apps/admin/src/components/lazy.tsx:29-38` (`LazyBoundary` never resets). Live: client page, with Statement's chunk blocked the failure box shows; then the Activity tab, whose code is fine, shows the same box (shot `flows/lazy-failed-then-activity-1440.png`). The boundary also catches a render crash, so one broken tab disables every tab until a reload.
- Fix: key the boundary by the part (`<LazyPart key={tab}>` at the client, project and settings call sites), or reset `failed` when the child's type changes.

##### R7. LOW: after a password change, the audit log describes its alert row as "changed two-step sign-in", with "Change: password_changed"
- Where: `apps/admin/src/lib/audit.ts:33` (one label for `alert.2fa_change`); the `change` fact is printed raw. Shot `spot/audit-375-dark.png` (Review staff's rows after the S-M2 change). The `auth.password_change` row's own label is S42 (b4's item 8).
- Fix: label `alert.2fa_change` by `summary.change` (words for `password_changed`, `recovery_code_used`, `recovery_codes_regenerated`, `reset_by_owner`: a 07-ZW staff line for the lead) and never print the raw value.

##### R8. LOW: "Sign-out didn't finish" stays on every screen after one failed sign-out
- Where: `apps/admin/src/routes/shell.tsx:282-293, :330-337`: `signOutFailed` is cleared only by a successful sign-out (code read). The live notice itself is right: shot `flows/signout-failed-375-dark.png`, focused, axe 0.
- Fix: clear it on navigation (an effect on `location.key`) or give the notice a Close button.

##### R9. LOW (copy): Approvals' empty Issue tab says "No issue invoices waiting for your approval."
- Where: `apps/admin/src/lib/copy-zw.ts:70-74` (`approvalsEmptyLine` lower-cases "Issue invoice" and adds "s"); `lib/admin10-tier-b.test.ts:226` pins that sentence.
- Fix: one plural noun per tab for S17 (for example "invoices to issue"; a copy line for the lead), and update the test.

##### R10. LOW (one-line): two hand-written "open refund" lists remain after Q3
- Where: `apps/admin/worker/refunds.ts:132` and `apps/admin/src/routes/payments/refund-parts.tsx:85` (`=== "requested" || === "processing"`). `worker/open-refund-statuses.test.ts` checks only the SQL strings.
- Fix: `OPEN_REFUND_STATUSES.includes(status)` in both.

##### R11. LOW: L16 is only partly done: "Clear filters" shows when only the default "Pending" is chosen, and the nav has no Approvals count
- Where: `/approvals`, Owner, 1280 dark (shot `spot/approvals-1280-dark.png`), `routes/approvals.tsx`. Opening on the first tab with something waiting, and the per-tab counts, are fixed.
- Fix: hide "Clear filters" while the filters equal the defaults; add the nav count L16 asked for (or record that the lead dropped it).

##### R12. LOW: Time at 320 px: "‹ Previous" still fills its button edge to edge
- Where: `/time`, 320 px (shot `spot/time-320.png`): 4 px inline padding, the icon 1 px from the left border and the word touching the right one. L22 asked for room.
- Fix: below 22.5rem show the icons only (the words are already in `.week-nav__word`), or narrow the gap and keep `--space-2` padding.

##### R13. LOW: with text spacing (1.4.12) at 375 px, a document's and an invoice's facts strip pushes the page 3 px sideways
- Where: `/documents/:id` (the estimate number cell) and `/invoices/:id` ("Against invoice"), 375 px: 378 > 375 (`dd > .docno`, nowrap). The root cause is R2's.
- Fix: R2's change, or `overflow-wrap: anywhere; white-space: normal` on `.docno` inside the facts strips.

##### R14. LOW (on main before this branch; for the record): two chart hit targets are under 24 px
- Where: `/reports/ageing`: the segment bar's parts are focusable hit targets 8 px tall (`.chart-seg--thin .chart-seg__part.chart-hit`, `components/chart/chart.css:376-392`); `/reports/revenue` at 375: month bands 19 px wide and touching (`div.chart-plot > svg > g`). WCAG 2.5.8 passes only if the same values are reachable through an equivalent control (the report's table).
- Fix: confirm each chart has its data table on the same page (then record the "equivalent" exception), else make the hit band at least 24 px.

#### Verified fixed (live unless marked "code")
- Security and Tier A: S-M1, S-L1, S-L3 (code); **S-M2** (live, end to end, incl. the lockout); C3 (live), C9 (code), D1–D7, D10, D14, D16, D22, D23 (code, with the analyst's checks); M7 (live).
- Shared parts: L1 (every route and role), L2, L3, L4, L5, L6 (Requests, dashboard lists, Refunds dates: right; Emails regressed, R1), L7, L9/C5, L10 (toast clear of the focused control), L11/C25/D11 (settings save, sign-in, password form, sign-out notice), L19, D12, C1 (rupees in the field's description), C2, C10 (code), C11, C12/D26 (code), C14, C15 (code), C16–C18 (code), C20 (FormNote seen on the forms opened), C26 (code), analyst's b3 items 1 and 9 (live: failure box; "Loading…" status, code).
- Areas: L8, L12, L13, L14 (code), L17, L20, L21, L24, L25, L26, L27, M2 (layout; S43 is b4's), M3, M4, M5, M10 (axe 0 on the accepted estimate in every sweep), M11, M12 (Owner's line; the confirm title and Sales' line are b4's item 5), M13 (code: hold notice, erase off), D21, D25 (code).
- Gates: axe 0 in 1,080 loads (Owner 1440/768/375 both themes; Accountant, Staff and Sales 1440 light and 375 dark; in-app theme against the opposite OS theme); titles; one h1; text ≥ 12 px; forced colours; 200 % zoom (apart from R1); keyboard (focus visible, never covered); reduced motion (every new transition has a reduced-motion block); reflow 320–1920 everywhere except R1 and R2.
- Fence: portal-10's lines in `invoice-send.ts`, `invoice-send.test.ts` and `offers.test.ts` are untouched; nothing under `packages/*`, `apps/{web,portal,jobs}` or `.github`.

#### Not verified, and why
- NVDA, JAWS, VoiceOver, Windows High Contrast themes, real browser zoom, other browsers and real devices: none in a cloud session (Chromium emulation only).
- The HIBP breach check in the password form: the proxy refuses `api.pwnedpasswords.com`, so only the fail-open path ran.
- M9 (proforma "Email to client" then Send), M14 (the real-deletion switch needs a trial report from the jobs cron), D8 (a bank letter failing after an extension), M6 (the credit note's final step), C4 (Escape while a dialog is busy): not driven live (data or timing the local sample lacks); checked in code only, or not at all for M6.
- M13 live (a legal hold wasn't set, to keep the shared local data as it was): code only.
- I didn't re-run the test suites, typecheck, lint or build: the code at 3c8eed02 equals 521bf64d (only run-file commits since), where the lead ran typecheck 0 and 5,649 admin tests green. No Worker bytes measured (no Worker code changed since that run).
- Builder b4's items (F2, F4, NFR-3 first render, M12's title, D18, the profile, S24/S42/S43/S44): not in this diff, so for the re-check.

### Lead's triage of review 1 (2026-12-13)
Every finding is fixed in this task (none deferred): the designer's step **d2** takes R1, R2, R3, R6, R8, R9 (07-ZW S47), R11, R12, R13, R14; the builder's step **b5** takes R4, R5, R7, R10, plus the approved 07-ZW S45 (hashing-failure line on sign-in, invite and Your account › Password; b4 used the network line) and S46 (`convertedTo` carries the made document's status; Sales' line drops "draft" once issued). R9: a new staff line, 07-ZW S47 (batch 7). After d2 and b5: the **second review** (re-check of every gate, b4's diff included, as a high was found). `origin/main` (#232, web only) taken in at 85a75617.

### Lead's triage of builder b5 (2026-12-13)
Merged `fix/admin-10-b5` (38b40520) into `design/admin-10`. b5's results: admin typecheck 0; admin suite **222 files, 5,702 tests passed**; admin build 0; `pnpm lint` 0. Workers: front 126,900, API 574,660, finance 441,372, invoices 584,672. NFR-3: entry 123,810, dashboard 220,916, client 238,432. Decisions: (1) S46 sends only "draft" or "issued" (Sales never sees the real status), so a voided invoice reads "Converted to an invoice.": accepted (the conversion did happen; Sales can't open invoices). (2) R5's temporary-failure card: accepted; the designer adds a "Try again" button with the existing approved label. Copy question: `recovery_code_used` alert rows get 07-ZW S48 (batch 8, at the end).

### Merge order and the next steps (main session, 2026-12-13 05:45 IST)
#233 (portal-10) merged; #234 (the PC's perf-10, migration 0090) is on auto-merge. Once #234 is on `main`: take `origin/main` in, regenerate the warm fixtures (`node scripts/cpu-probe.mjs --write-fixtures` after building admin, jobs and portal), re-run the checks. Any migration of ours would number from 0091 (none planned). With #233 merged, our follow-up is due: **builder b6**: the send dialog's email preview follows `paid`/`settled`/`bank` as the real email does (X45 wording on a settled document; no bank sentence when `bank` is ""), now that portal-10's lines in `src/lib/invoice-send.ts` and its test are on `main`.

## Second review, phase 1 (reviewer claude-opus-5-5/high, 2026-12-13, code since 3c8eed02): no critical, high or medium; four low (T1–T4)
Skills: `code-review` (its helper's seven points checked by hand: three kept as T1–T3), `security-review` (harness failed on the missing `origin/HEAD`; own Tier A read), `frontend-design:frontend-design`. Full text `.logs/admin-10/review-2.md`. Verified in code: F2's router gate (deep link, 401, expiry, sign-out, `/invite`, step-up; access unchanged: the server guards every call), F4, the `lib/documents.ts` split and its side-effect-free mark, M12/S46, D18, S45, R4, R5 (logic), R7, R10, the copy of S24 rev and S42–S46, the #232 merge. Findings:
- **T1 (low, before this branch):** every Payments-panel action read the panel twice (`panel.tsx` `updatedAt` effect plus `onChanged`).
- **T2 (low):** the server's `SAME_PASSWORD` message still had S24's first wording.
- **T3 (low, before this branch):** `lib/upload-limits.ts` let a 0-byte file through to a 400 `empty_file`.
- **T4 (low, branch state):** take `main` in; set `REQUIRED_BY_APP.admin = ["x-frame-options"]`; #233 brings jobs' `password_changed`.

### Lead's fixes after phase 1 (2026-12-13, 41dd6c54)
- **`origin/main` taken in** (#233 portal-10, #234 perf-10): conflicts in `scripts/check-spa-headers.mjs` (resolved onto main's `REQUIRED_BY_APP`, admin added: T4) and the invoices warm fixture (regenerated with `node scripts/cpu-probe.mjs --write-fixtures` after building admin, jobs and portal; the other five fixtures changed only in random ids and times and were restored). **A clash found on the merge:** #233 gave the portal its own `/theme-boot.js`, which b4w's `checkEntryScripts` refused, failing the portal build; the check now runs for `HASHED_ENTRY_APPS = ["admin"]` only (follow-up for portal-10 below).
- **T1:** the panel reads once per change: the page's quiet reload hands it a new view object, and that is the one trigger (whether or not `updatedAt` moved; a proof upload or a link doesn't move it).
- **T2:** the server line is S24's revision.
- **T3:** an empty file is refused when picked (`empty_file`, 07-ZW S49, batch 8).
- **b6 (the follow-up after #233):** the send dialog's preview mirrors the template for paid (X29), settled by credit notes (X45), part paid (X28, X54 subject), no bank on the seal (X30), settled proforma and debit note (X55), reading `balanceMinor`, `paidMinor`, `tdsMinor` and the sealed issuer's bank block by currency as jobs' `documentData` does; pinned against `packages/email`'s own rendering for 18 cases plus the bank-by-currency rule (`src/lib/invoice-send.test.ts`).
Affected test files passed (invoice-send 50, admin10-tier-a, headers 11, password-change, panel: 104 in all). Then 07-ZW S48 (the recovery-code alert row) and S49 (reworded) went in (eccedea1), and on that tip: **`pnpm check` exit 0** (lint, typecheck in every package, the binding, Worker-config, SPA-header, migration and CSS-collision guards) and **the admin suite 224 files, 5,732 tests, all passed** (logs `.logs/admin10-check2.log`, `.logs/admin10-test5.log`). Phase 2 (live) of the second review waits for the 07:40 IST usage reset.

## Second review, phase 2 (live, reviewer claude-opus-5-5/high, 2026-12-13, on c5db86ec): APPROVE (T5, T6 medium and T7 low open)
No critical or high finding. Verified fixed: every review 1 finding (R1–R14; R13's estimate cell and R14's narrow buckets in code and unit tests), T1–T4, S45–S49, the b6 send preview (paid and part-paid crore cases live; credit-note and no-bank cases by the tests pinned to the templates), b4's signed-out flow live (a signed-out deep link loads only `sign-in.tsx` and `/auth/me`; the address, search and hash are kept through sign-in, expiry and sign-out; `/invite` loads only its own code). Gates: 1,362 page loads (Owner every route at 1440/768/375 both themes, other roles 1440 light and 375 dark, Owner reflow 320 and 1920; in-app theme against the opposite OS theme; reduced motion): axe 0, no sideways scroll 320–1920, one h1, titles right, text ≥ 12 px, 44 px targets, visible and unobscured focus, forced colours clean except T6, text spacing and 200 % zoom clean. Not verified: S46 live (needs a rendered estimate from jobs; Worker tests through the real routes), receipts at 320 (no jobs locally), the nav count after a decision (code), real screen readers and other browsers, HIBP (proxy). Skills: `code-review`, `security-review` (harness failed; own Tier A read), `frontend-design:frontend-design`. The full text, copied from `.logs/admin-10/review-2.md`:
#### Phase 2 (live, tip c5db86ec; side worktree's own local D1; `node scripts/dev.mjs admin` at offset 0)

Data:
- `e2e/sample-data.ts` (d2's long data): a crore invoice TH/INV/2627/0003 part-paid under a 58-character UTR with no break; an email to a 100-character address.
- Review 1's extras: a 100-character client name, plus a 105-character service and billing address and a 98-character contact name I added; 56 leads; a crore credit payment and a pending Staff payment with 55-character references; a USD payment; a long requester address.
- An invoice paid in full (TH/INV/2627/0004) for the send preview.
- Throwaway members: Owner ×7, Accountant ×2, Staff ×2, Sales ×2. Scripts: /tmp/claude-0/s/999591512705/scratchpad/admin-10-review2/.

##### Long-data reflow (rchecks.mjs; shots `shots-review2/flows/`)
Pages: `/emails`, `/payments`, `/payments?tab=all`, two payment records, the crore invoice, the export invoice, `/`, `/time`, the long client, the notes, two documents, `/approvals`, `/reports/ageing`, `/reports/revenue`. Each at 320 light, 375 dark, 768 light, 375 with text spacing, and 640×450 @2x (200 % zoom).
- No page scrolls sideways in any of them. The tab strips and report navs scroll inside their own box, by design.
- R1: the address wraps at its `<wbr>`s inside the card (`_emails-320-light.png`). FIXED.
- R2: UTRs wrap inside the card, and Amount stays clear of them (`_payments_tab_all-320-light.png`). FIXED.
- R3: Invoiced tile: "This month" and "This financial year" stack, ₹1,25,95,678.50 stays inside the tile at 375 dark (`_-375-dark.png`) and with text spacing. FIXED.
- R12: at 320 the week arrows are icons only, with room around them (`_time-320-light.png`). FIXED.
- R13: text spacing at 375 on the notes' "Against invoice" strip: ok. The estimate-number cell can't be shown locally (no sent estimate: sending needs the jobs Worker's PDF), but `.docno.break` (screens.css) covers it. FIXED (code plus notes live).
- The receipt link at 320: no receipt exists locally (receipts are issued by jobs). Code: `docno break` inside `.rf-receipt__link`, `max-width: 100%`. FIXED (code).

##### Flows (flows-a.mjs, flows-b.mjs)
- **R6** (Accountant, 1440): Statement's chunk blocked, so the failure box shows; Activity then renders its own panel ("Nothing here yet…"), no failure box (`r6-activity-after-failed-statement.png`); back on Statement the box shows again. FIXED.
- **R8** (Staff, 375 dark): sign-out network failure shows the S2 notice, focused, axe 0. After moving to Clients the notice is gone. FIXED.
- **R9**: the empty Issue tab reads "No invoices waiting for your approval to be issued" (S47). Discount: "No discounts waiting for your approval". FIXED.
- **R11** (Owner, 1280 dark): no "Clear filters" while only the default Pending is chosen. The nav's Approvals item shows "1" with the accessible "1 pending" (`r9-r11-approvals-1280-dark.png`). FIXED.
- **b4 F2, signed-out flow** (fresh context, 1280):
  - `/invoices/<id>?x=1#frag` signed out loads only `sign-in.tsx` and `GET /auth/me`: no shell or screen module, no data request. h1 "Sign in", axe 0.
  - After the right password, the shell and the invoice screen's modules are fetched while the code is typed.
  - After the code, it lands on `/invoices/<id>?x=1#frag` (search and hash kept), h1 the invoice number.
  - Expiry (cookies cleared, then a nav click): the 401 shows the sign-in with "Your session has ended…" at `/clients`.
  - `/invite` signed out loads only `invite.tsx`.
  - The server still refuses every API call signed out (only `/auth/me`'s 401 was sent).
- **R5** (375 dark): a 429 on `/auth/invite/start` shows the "Set up your account" card with the server's line and "Try again" (`r5-429-375-dark.png`, axe 0). A second 429 after Try again moves focus to the line. With the real server, the bogus link then gets the broken-link card with the server's words. FIXED, with the Try again the lead asked for.
- **S45 on sign-in** (hash Worker blocked): "Your browser couldn't prepare your password just now. Close other tabs or apps, then try again." shown and focused (`s45-sign-in-375.png`).
- **S45 on Your account › Password** (Sales, 1280, hash Worker blocked): the S45 line, focused, no field marked (`s45-account-1280.png`). With the invite (code: `errorText`), S45 is VERIFIED on all three screens.
- **T3** (Owner, 375 dark, Record a payment): an empty `scan.pdf` gives the field error "The file is empty. Choose another file." (S49), and it is never uploaded; axe 0 (`t3-empty-proof-375-dark.png`). The deed picker is code only (`routes/projects/deed.tsx:1102-1110`). FIXED.
- **b6, send preview** (Owner): paid invoice TH/INV/2627/0004 shows "Subject Invoice … (paid)" and "…issued on 13 Dec 2026 for the payment we received. Nothing is due on it." (`send-preview-paid-1280.png`, axe 0). The crore part-paid invoice shows "…: ₹1,37,15,401.00 still due by 20 Dec 2026" and "₹1,37,15,401.00 is still due, by 20 Dec 2026." with no sideways scroll at 375 dark. The settled-by-credit-note and no-bank cases were not built live (unit tests pin them against `packages/email`).
- The paid invoice's "The PDF couldn't be made. Try again." is the local state: no jobs Worker or Browser Run in this run. Not a finding.

#### T5. MEDIUM: dismissing a toast throws the page back to the top (focus rescue's fallback)
- Where: `apps/admin/src/components/focus-rescue.ts:53-63` (`fallbackTarget`) and `:117-121` (`target.focus(); target.scrollIntoView({ block: "nearest" })`), with the toast stack outside `#main` (`components/toast.tsx:78-95`).
- Live (toastf.mjs, Owner, Settings › Company):
  - save, then scroll to the bottom, then focus the toast's "Dismiss" and press Enter;
  - focus goes to the h1 "Company profile" and the page jumps from scrollY 1451 to 55 (1280×600), or 2220 to 63 (375×640);
  - shots `flows/toast-dismiss-1280.png`, `toast-dismiss-375.png`.
- Why: the removed control's living ancestor is `.toasts__region`, which holds no heading, so the climb reaches the shell and takes the page h1, then scrolls to it. A keyboard or screen-reader user who dismisses a toast loses their place on a long page (a visible defect; WCAG 2.4.3 is met only loosely). A mouse click on Dismiss does the same (re-run with `.click()`: 1451 to 55, and 2220 to 63), so every member who dismisses a toast low on a long page is thrown back to the top. The same happens to any self-removing control outside `#main`.
- Fix: when the lost control sat in `.toasts` (or anywhere outside `#main` and any open dialog), return focus to the last control focused inside `#main` before it, with `preventScroll`, and skip `scrollIntoView` when that target is already where the person was reading. Add a toast case to the focus-rescue tests.

#### T6. MEDIUM (the L9/C5 family; from before this branch, and the brief's "in-app theme against the OS theme" gate): in forced colours the wordmark on the sign-in, invite, loading and failure cards fades into the system background
- Where: `apps/admin/src/app.css:195-222` (`.logo-pair`: the card's logo follows `data-theme`) and `components/ui.tsx:16-30`. The rail has a forced-colours rule (`shell.css:276-300`, `.rail__brand { forced-color-adjust: none; background: var(--color-ink-900) }`); the card's lockup has none.
- Live (forcedsign.mjs, signed out, 1280, `forced-colors: active`):
  - in-app light with the OS dark: the colour lockup (ink "TecHaust") on the forced black card;
  - in-app dark with the OS light: the on-dark lockup (pale "TecHaust", only the verdigris strokes visible) on the forced white card (`flows/forced-signin-inapp-dark.png`, `forced-signin-inapp-light.png`).
  - The same card frames `Loading` (seen while a page loaded: `gates/forced-light-invoices_01a26d37_f662_….png`), `Failed`, the invite and the recovery steps.
- Why: the first screen every member sees loses the company's wordmark in Windows High Contrast whenever the in-app theme differs from the OS theme. Logotypes are exempt from WCAG's contrast criteria, so this is not an AA failure, but it is the visible brand defect L9 fixed for the rail.
- Fix: as the rail does, give `.card .logo-pair` (or `.card__top`) `forced-color-adjust: none` and a ground matching the shown lockup (ink behind `.logo--on-dark`, paper behind `.logo--on-light`). Alternatively, under `@media (forced-colors: active)`, pick the lockup by `prefers-color-scheme` instead of `data-theme`. Check both combinations.

#### T7. LOW (efficiency): the nav's Approvals count reads three 50-row queue pages on every section change
- Where: `apps/admin/src/routes/shell.tsx:255-277` (`useApprovalsCount(…, section)`) with `lib/approvals-nav.ts:44-52` (`readApprovalsWaiting`: the first page of discounts, issue requests and payments, only to count them). On `/approvals` the page reads the same three again for its tabs.
- Live (reqcount.mjs, Owner, dev, so effects run twice): every section change now sends the three approvals reads besides the review and request counts (`/clients` client-side nav: 7 requests, 5 of them counts). In my sweep at one page per 1.5 s, six Owner loads at 1440 hit the per-session limiter (429) and stayed on their skeletons; review 1 at the same pace had none.
- Why: D1 rows read and Worker requests for a badge (up to 150 rows per section change); the Free-plan budget, and the per-session 240/min limit reached sooner by quick navigation. No visible defect at a person's pace.
- Fix: one count route (`COUNT(*)` per queue, capped at 51, indexed), or read on the poll and on `APPROVALS_CHANGED` only, not on every section change. Let `/approvals` publish its counts to the nav instead of the nav reading them again.

##### Lead's fixes since phase 1
- **T1**: one panel read per change. Live (t1.mjs, Owner 1440, "Use credit on this invoice" ₹1,000 on the crore invoice): after the POST, exactly one `GET /invoices/:id` and one `GET /invoices/:id/payments`, even with StrictMode's doubled effects in dev. FIXED.
- **T2**: `worker/auth.ts:489` now has S24's revision. FIXED (code).
- **T3**: live above (S49). FIXED.
- **T4**: `scripts/check-spa-headers.mjs` `REQUIRED_BY_APP` has `admin: ["x-frame-options"]` (`_headers` sets it in `/*`). `checkEntryScripts` is held to `HASHED_ENTRY_APPS = ["admin"]` while the portal's `/theme-boot.js` waits for portal-10 (a follow-up). The lead's `pnpm check` is exit 0. FIXED (code).
- **S48**: `recovery_code_used` reads "signed in with a recovery code" (07-ZW batch 8 approved 06:00 IST); no raw code left (`CHANGE_FACT_WORDS` empty). VERIFIED (code).
- **b6 send preview**: live above; code mirrors the template's paid, settled, part-paid and bank branches (`lib/invoice-send.ts:347-483`). VERIFIED.

##### More live checks
- **R14** (r14.mjs, Accountant, 375 and 1440): the ageing bars' parts are focusable, with hit areas ≥ 24 px tall and as wide as their paint (the sample has one bucket per bar, so the narrow-bucket spread of `hitSpans` is proved by `src/lib/admin10-d2.test.ts` only). Revenue keeps its 19 px month bands with its two data tables on the page: the 2.5.8 "equivalent" exception, recorded by d2. FIXED.
- **Sign-out under the F2 gate** (signout.mjs, Owner 1280, Settings › Company):
  - sign-out shows "Sign in" at the same address with "You've signed out.", focus on Email;
  - signing in again (password, then code) returns to `/settings/company` with its h1, the router reused.
- **Gates for Owner** (gates.mjs on 19 routes): forced colours at 1280 (in-app light against an OS dark), text spacing at 375, 200 % zoom (640×450 @2x) and the keyboard at 375 dark. No sideways scroll. Focus is visible and never covered or out of view, and Tab cycles through to the browser and back (no trap). One exception: three routes stuck on a rate-limited load in the first run; re-run with a fresh session, clean.
- **Gates for Staff** (dark: keyboard, zoom, forced colours): clean.
- **Shell in forced colours**: the current rail item is in Highlight and the rail wordmark is visible (`gates/forced-light-home.png`). The sign-in card's wordmark is not: T6.
- **Reduced motion**: no transition or animation is added since phase 1; every context ran with `reducedMotion: reduce`.

##### Sweeps (sweep.mjs; the in-app theme against the opposite OS theme, reduced motion; one session per combination; screenshots `shots-review2/sweep/`)
- **Owner, 88 routes × 6** (1440, 768 and 375, light and dark). The first 375-dark pass ran signed out (I had signed that session out in a flow), so it was re-run with a live session: `results/owner-375dark.jsonl`. 18 loads stuck on the per-session limiter (429) were re-run at a slower pace (`owner-rerun-*`, `o375-rerun`).
- **Accountant, Staff and Sales, 88 routes × 2** (1440 light, 375 dark). Staff's 3 limiter-stuck loads were re-run.
- **Owner reflow** at 320 light and 1920 dark, 176 loads; its 13 limiter-stuck loads were re-run.
- **1,362 loads in total.** Results:
  - **axe 0** (WCAG 2.0–2.2 A/AA and best practice) in every load;
  - **no sideways scroll** from 320 to 1920;
  - one h1 everywhere, and every tab title "{screen} · TecHaust Admin";
  - `data-theme` follows the in-app choice in every load;
  - no text under 12 px (the 14 px lines are hints, captions and pager lines, as in review 1);
  - every control 44 px or more, or with a ≥ 44 px hit area (chips extend theirs with `::after`; the date field's 1 px native input is the known hidden helper);
  - console: only the deliberate 404s, and the 429/401s my own pace and sign-out caused (all re-run clean).

#### Verdict: APPROVE (0 critical, 0 high, 2 medium, 1 low open; phase 1's four lows fixed)

Every review 1 finding is fixed and verified, live where local data allows. b4's router gate holds live: a signed-out visit loads only the sign-in and `/auth/me`; the deep link, sign-out, expiry and invite flows are right. The lead's T1–T4 are fixed. The new findings are T5 (medium), T6 (medium) and T7 (low), plus the phase 1 lows T1–T4, now fixed. None is high.

##### Findings open (most severe first)
- **T5 MEDIUM**: `components/focus-rescue.ts:53-63, :117-121`. Dismissing a toast (keyboard or mouse) sends focus to the page h1 and scrolls the page to the top (scrollY 1451 to 55 at 1280×600).
- **T6 MEDIUM**: `app.css:195-222`. In forced colours the sign-in, invite, loading and failure cards' wordmark fades into the system background when the in-app theme differs from the OS theme (the L9 rule covers only the rail).
- **T7 LOW**: `routes/shell.tsx:255-277`, `lib/approvals-nav.ts:44-52`. The nav's Approvals count reads three 50-row pages on every section change.

##### Verified fixed
- Review 1: R1, R2, R3, R5 (with Try again), R6, R8, R9, R11, R12 and R14 live; R4, R7 and R10 in code with tests; R13 live on the notes' strips, and in code for the estimate number (no sent estimate locally).
- Review 2 phase 1: T1 (live), T2 and T4 (code), T3 (live).
- Copy: S24's revision, S42–S49 (S45 live on all three screens, S47 live, S49 live).
- b4: F2 (live), F4 (code), `lib/documents.ts` split (code and tests), M12 (code and tests), D18 (code).
- b6: the send preview's paid and part-paid cases live.

##### Not verified, and why
- **S46 live** (Sales' "Converted to a proforma." once issued): accepting an estimate locally needs a sent and rendered estimate, which needs the jobs Worker's PDF (Browser Run). Proved by `worker/documents-convert.test.ts` through the real routes and by `admin10-b5.test.ts`.
- **The send preview's settled-by-credit-note and no-bank cases**: not built live; pinned against `packages/email` by `invoice-send.test.ts`.
- **The receipt link at 320** (no receipts without jobs): code only. **Narrow ageing buckets for R14**: the sample has one bucket per bar; unit tests only.
- **The nav count after an approval decision** (`APPROVALS_CHANGED`): code only. The payment "Confirm" opens the payment page, and I didn't decide a discount or an issue request.
- **Real AT and browsers**: NVDA, JAWS, VoiceOver, Windows High Contrast, real zoom, other browsers and devices (Chromium emulation only).
- **The HIBP breach check**: the proxy refuses `api.pwnedpasswords.com`, so only its fail-open path ran.
- **Full test suite, build, lint and Worker bytes**: not re-run on c5db86ec (the lead's run on eccedea1, the same code: `pnpm check` 0, 224 files / 5,732 tests). Phase 1 ran the admin typecheck and the changed tests on cec64d7a.

### Lead's triage of builder b7 (2026-12-13)
Merged `fix/admin-10-b7` (76db5e38) and `origin/main` (#235, test-only) into `design/admin-10` (c280ce2a). b7's results: admin typecheck 0; admin suite **227 files, 5,775 tests passed**; `pnpm lint` 0; admin build guards ok. NFR-3: entry 124,111, shell 16,547, dashboard 222,068, client 239,905 (heaviest), `spa-budget-allow.json` `[]`. Workers: front 126,958, API 575,087, finance 441,460, invoices 586,755 (+2,083). T5 (focus returns to the last control used in the reading area, no scroll), T6 (the card lockup's forced-colours ground, as the rail's; a new stylesheet source test, `test.css.include` for `app.css` and `shell.css` in `vitest.config.ts`) and T7 (one count route `GET /api/v1/approvals/count` on the invoices Worker, `approvals.readOwn`, one statement with `LIMIT 51` per queue, the nav reads on open, poll and `APPROVALS_CHANGED`; `/approvals` publishes its counts). Accepted behaviour changes: the payments queue now counts to 50 like the others; changes made elsewhere reach the nav badge at the next 2-minute poll (payment checks and "Confirm by issuing" at once). Next: the reviewer's re-check of b7 (live T5, T6, T7 and the code), then `pnpm check`, the full `pnpm test`, the PR.

## Re-check of b7 (reviewer claude-opus-5-5/high, 2026-12-13, on d0fa9fd6): APPROVE
T5, T6 and T7 fixed in code and live; nothing new. b7's six test files re-run in the side worktree: 576 passed. Live: toast dismiss by mouse (1280) and keyboard (375) keeps the scroll position; the card lockup has its own ground in both forced-colours theme combinations and on the Loading card; a client-side section change sends no approvals read (`/clients` 4 requests, was 7); the Accountant never calls the count route; all four roles axe 0, no sideways scroll, one h1 on the shell and `/approvals` at 1440, 375 and 320. One 429 left in the reviewer's own scripted pace (a page every 1.5 s) on `/reports/pipeline`, which sends several report reads (six before b7): not a person's pace, kept (lead). Not verified live: the nav update right after a payment check or "Confirm by issuing" (code), a toast timing out unfocused (tests). Copied from `.logs/admin-10/review-2.md`:
 (reviewer claude-opus-5-5/high, 2026-12-13, on d0fa9fd6): APPROVE

**APPROVE:** T5, T6 and T7 are fixed, verified in code and live. No new finding.

Setup:
- Side worktree /home/user/admin10-review3 with its own local D1, `node scripts/dev.mjs admin` at offset 0.
- Data: the e2e sample plus review 2's extras.
- Scripts: /tmp/claude-0/s/999591512705/scratchpad/admin-10-review3/. Shots: `.logs/admin-10/shots-review3/flows/`.
- b7's tests re-run in the worktree: `focus-rescue.test.ts`, `forced-colors.test.ts`, `lib/approvals-count.test.ts`, `admin10-d2.test.ts`, `worker/approvals-count.test.ts`, `split.test.ts`: 6 files, 576 tests passed.
- Not re-run: the full suite, typecheck, lint and build (b7's results and the lead's triage stand).

##### Code (`git diff c5db86ec..d0fa9fd6 -- apps/admin scripts`)
- **T5** (`components/focus-rescue.ts`):
  - The reading area is `#main`, a `<main>` or an open `<dialog>` (`inReadingArea`). The last control focused there is remembered.
  - A control lost outside the reading area returns focus to that control with `preventScroll` and no `scrollIntoView` ("return"). If it can't take focus, nothing moves ("stay").
  - A loss inside the reading area keeps the heading rule.
  - A reading-area control the person left for nowhere is forgotten (`focusout`), so a toast never pulls focus back to it.
  - Pure `fallbackPlan` and `canTakeFocus`, with tests.
- **T6** (`app.css:223-242`): under `forced-colors: active`, `.logo-pair` gets `forced-color-adjust: none`, `--space-2` clear space and a ground: paper by default, ink under the same two selectors that show the on-dark lockup. Tokens only.
  - `src/forced-colors.test.ts` reads `app.css` and `shell.css` as text.
  - `vitest.config.ts` `test.css.include: [/\/src\/(app|shell)\.css/]` keeps only those two stylesheets as text; others stay emptied as before.
- **T7**: `GET /api/v1/approvals/count` (an `I` row on the invoices Worker, `approvals.readOwn`).
  - Permission per role: Owner, Staff and Sales are allowed; the Accountant is denied (403).
  - The shell's `useApprovalsCount` is enabled only for `approvals.decide` (Owner), so the Accountant never calls it. Live: no `/approvals*` request and no 403 for the Accountant.
  - One statement, `APPROVALS_COUNT_SQL`: each queue is `count(*)` over a `LIMIT 51` subquery. The only interpolations are constant kinds and the page size, and the member id is bound (`?1`) when `own` is set. Staff and Sales count only their own requests. Issue requests are counted only for `invoices.read`, payments only for `payments.read`, else NULL.
  - `waitingOfCount` caps the number shown at 50 with `more`.
  - EXPLAIN: the budget sweep in `worker/approvals-count.test.ts` passes (no bare SCAN).
  - Read points: shell open, the 2-minute bell poll, and `APPROVALS_CHANGED`. That event is now sent after `paymentsApi.verify` and `invoicesApi.advance` resolve (`lib/approvals-signal.ts`, import-free). It is never sent on a section change.
  - `/approvals` reads the same route for its tabs and publishes the total (`APPROVALS_COUNTED`, Owner only). The shell validates the event's detail (`publishedWaiting`) before showing it.
  - The route is matched before `/:id` (no GET `/:id` row exists), and split.test counts 49 rows on the invoices Worker.

##### Live
- **T5** (toastf.mjs and toast2.mjs, Owner, Settings › Company, after a save):
  - Dismiss by mouse at 1280×600 and by keyboard at 375×640: scrollY stays (1451 and 2220).
  - With focus on the form's last field before dismissing, focus returns to that field, in view.
  - In toastf.mjs (the page scrolled by script, not by focus), focus returns to the h1, where the save's own focus had put it, without scrolling. That is "the last control used".
  - A toast timing out under a reading-area focus leaves focus and scroll as they were. At 375 the focused toast stays paused, by design.
  - FIXED.
- **T6** (forcedsign.mjs, signed out, 1280, forced colours):
  - In-app light against an OS dark: the colour lockup on a paper ground on the black card (`forced-signin-inapp-light.png`).
  - In-app dark against an OS light: the on-dark lockup on an ink ground (rgb 20 35 31) on the white card.
  - The Loading card (with `/auth/me` held) is the same in both combinations (`forced-loading-inapp-dark.png`).
  - FIXED.
- **T7** (reqcount.mjs, Owner, client-side navigation, dev with doubled effects):
  - A section change sends no approvals request: `/clients` 4 requests, `/settings/terms` 2, `/invoices` 4. Before b7 it was 7 with three approvals page reads.
  - The shell's count is read once at open (`/approvals/count`); `/approvals` sends its list and one count.
  - Owner sweep at the earlier pace (88 routes, 1440 light, 1.5 s, axe): one 429 (`/reports/pipeline`, its own several report reads) against six at that pace before. axe 0, no sideways scroll, one h1.
  - FIXED.
- **Shell and Approvals per role** (rolepass.mjs; `/` and `/approvals` at 1440 light, 375 dark and 320 light):
  - Owner, Accountant, Staff and Sales: axe 0, no sideways scroll, one h1 everywhere.
  - Owner's nav: "Approvals 1" (accessible "1 pending").
  - Accountant: no Approvals item; `/approvals` shows "You don't have access" with no approvals request.
  - Staff: `/approvals/count` only on the Approvals page (200).
  - Sales: no count read (the page shows only the discount list).
  - Shots: `role-*.png`.

##### Not verified
- `APPROVALS_CHANGED` after a payment check or "Confirm by issuing": code only.
- The time-out case with the toast unfocused: covered by b7's stand-in tests.

## Integration notes (lead, 2026-12-13)
- **Merges:** every sub-branch (b1, b4a, b4w, d1, b4, b5, d2, b7) merged into `design/admin-10` by the lead; `origin/main` taken in up to #235 (4625a254 and the later test-only #235); no migrations on this branch.
- **Last fix by the lead (2930df07):** b4's client-only treeshake option (`lib/documents.ts` side-effect free) moved into a Vite plugin `configEnvironment` hook, because `apps/web/test/spa-headers.test.ts` pins `environments.client.build` to `{ assetsInlineLimit: 0 }`; the built bytes are identical (NFR-3 client 239,905, invoice route 194,722).
- **Final checks on the tip (both through `tools/heavy.sh`):** `pnpm check` **exit 0** (lint, typecheck everywhere, binding, Worker-config, SPA-header, migration and CSS-collision guards). Tests: **663 files, 14,205 tests passed** (packages: testing 4, ui 484 + 2 skipped, core 2,765, auth 156, email 235, db 1,150, pdf 456; apps: web 1,255 + 22 skipped, admin 5,775, portal 1,078, jobs 847). The web suite ran against real local `build:staging` outputs of admin and portal (its "today's real staging builds pass" check included); admin, portal and jobs ran one at a time after the full `pnpm test` run had stopped them (pnpm aborts siblings when one package fails; that failure was a stale local build marker, `apps/admin/.wrangler/deploy/config.json`, with no build beside it).
- **Builds:** the Vite builds pass; locally each plain or staging build copies the Workers' `.dev.vars` into `dist/` and `check-spa-headers` refuses that by design, so the guards were run by hand after deleting the copies: `check-spa-headers` ok (admin, portal); `worker-budget.mjs`: admin front 126,958 (30.8 ms), API 575,087, finance 441,460, invoices 586,755 (93.4 ms), all within ceilings and plan lines; NFR-3 entry 124,111 + shell 16,547, landing dashboard 222,068, heaviest client 239,905 (limit 250,000; `scripts/spa-budget-allow.json` `[]`).
- **Reviews:** review 1 SEND BACK (2 high, 3 medium, 9 low) → all fixed; review 2 APPROVE (T5, T6 medium, T7 low) → fixed; re-check of b7 APPROVE. Every Tier A part had the analyst's early check.
- **Kept with a reason:** the reviewer's scripted pace (a page every 1.5 s) still meets one 429 on `/reports/pipeline` (several report reads of its own); not a person's pace.

### Sent back by the main session, then fixed (2026-12-13)
CodeQL raised 3 high alerts in test code on e49fc841 (`checks` green): `src/lib/lazy-boundaries.test.ts:16` incomplete RegExp escaping → core `escapeRegExp`; `worker/headers.test.ts:79` and `:85` bad HTML filtering regexps → script tags read case-insensitively and the no-inline-script rule checked on the tags found (each closed at once), not by a filter (b987d87d). 07-ZW's S24 entry shows the approved revision (1299f4a3; the code already had it). On 1299f4a3: **CodeQL "No new alerts in code changed by this pull request"**, `checks` success, Analyze (javascript-typescript, actions, python) success. `origin/main` unchanged since the last merge.

## Handover

2026-12-13: done. Every review APPROVE, `pnpm check` and every test suite green on the tip, `origin/main` in, PR opened (Status line). For the main session: copy "Lead decisions (for 13)" and "Follow-ups (for 12)", the CHANGELOG line, and the proposed CLAUDE.md text (none needed beyond the follow-ups). The session stays open for merge, renumbering or CI fixes.
2026-12-12 15:20 IST: run file created; audit agents starting.

## Builder report b4a (builder claude-opus-5-5/high, 2026-12-12, on `fix/admin-10-b4a` from `origin/design/admin-10` df80efe9)

Scope: early-check items 3, 4, 5 (a)–(f) and 7 (worker side only; nothing under `apps/admin/src` touched).

**Skills:** `cloudflare:workers-best-practices` and `cloudflare:wrangler` (docs/14 §9's row for Worker code) aren't in this cloud session's skill list, so neither could load; no other listed skill fits a worker test and comment step (`code-review`/`security-review` are reviewer skills). Context7 failed to connect (proxy); not needed, no library API was used that the existing tests don't already use.

### What each item became (commit)
- **7** (8cd86e48): `rate-limit.ts` comments on `ADDRESS_LIMITED` and `addressLimit` now say `/auth/password` is the one signed-in row: the guard (the per-session limit, then the session read) runs before its address limit; the body and every other D1 statement still come after.
- **3** (960e5ca5): the success test asserts `attemptsRow(acct:)` is null right after the 200 and before any `/auth/login` call (the seeded counter had 2 failures, so a missing clear would leave a row), and this session's `step_up_until` equal to its value before the change.
- **4** (fcc0a7e1): the race now runs from **two** step-up sessions of the same member (so a loser that wrote its side statements would end the winner's session): one 200 and one 409 `stale_version`; the winner's `newSalt` stored; one `auth.password_change`, one `alert.2fa_change`, exactly one queued `staff.alert` with that id; revoked sessions are exactly the loser's and a third session, the winner's session has `revoked_at` null. Ran 3 extra times in isolation: stable.
- **5** (d5543112), a new describe block: (a) a past `step_up_until` → 403 `step_up_required`, user row unchanged, no `acct:` row, no audit; (b) `PASSWORD_CHANGE_SQL` run directly → `changes` 0 with a past step-up, 0 with a revoked session (step-up live), user row unchanged; control with a live step-up session → > 0 (the `changes() > 0` rule); (c) with a captured queue and a `User-Agent`, tries 1–9 queue nothing, the tenth queues exactly `{kind: "staff.alert", auditId: <the alert.lockout row>}`, whose summary keys are exactly `city`, `country`, `ua` (ua = the header; no `cf` in tests, so country and city are null); (d) a wrong current password from `CF-Connecting-IP` writes the `ip:` row with 1 failure; a right change from the same address adds none; (e) GET for a member with no password → 409 `password_not_set`; (f) a deactivated member's POST → 401, user row unchanged, no `acct:` row, no `auth.password_change` or `alert.2fa_change` rows, no session revoked.
- **No defect found** in `auth.ts` or `password-change.ts`; no production code changed except the two comments.

### Files changed
- `apps/admin/worker/password-change.test.ts` (+170 lines; imports `PASSWORD_CHANGE_SQL` from `auth.ts`, `ipKey`/`passwordHmac` from `@techaust/auth`, `extraSession` from the helpers)
- `apps/admin/worker/rate-limit.ts` (two comments)
- `docs/runs/admin-10.md` (this report)

### Commands and results
- `pnpm install --frozen-lockfile --offline`: done (links were missing in the new worktree).
- While working: `pnpm --filter @techaust/admin exec vitest run worker/password-change.test.ts`: 11 → 17 passed; `-t "two changes"` three times: 1 passed each.
- `pnpm exec biome check` on both changed files: clean.
- `bash tools/heavy.sh --log b4a-admin-tests pnpm --filter @techaust/admin exec vitest run worker/password-change.test.ts worker/split.test.ts`: exit 0, 2 files, **539 passed**.
- `bash tools/heavy.sh --log b4a-admin-typecheck pnpm --filter @techaust/admin typecheck`: exit 0, 0 `error TS` (wrangler types + both tsconfigs; the proxy refused wrangler's call to workers.cloudflare.com, which doesn't affect the generated types).
- `bash tools/heavy.sh --log b4a-lint pnpm lint`: exit 0 (14 warnings, 6 infos, all in files this step didn't touch: portal CSS, `packages/core/src/public-text.ts`, `packages/pdf/test/*`, `apps/web/src/lib/catalogue.ts`).

### Not verified
- The full admin suite and `pnpm check` weren't run (brief: the one file, split, typecheck). No Worker bytes change (tests and comments only).
- (c) checks the summary keys with `cf` absent (tests have no `request.cf`); real country and city values aren't exercised.

### Open questions
None.

## Builder report b4w

Builder claude-opus-5-5/high, 2026-12-12, branch `fix/admin-10-b4w` from `origin/design/admin-10` (1b421356). Progress lines first (lead's request); the full report follows at the end.

- **F5 done (cf4a1f79):** a warm request's new ids come from a per-request counter (`apps/admin/worker/context.ts` `newId`/`warmId`; a real request still draws UUIDv7), used by `mutate`'s audit row, the access row and `invoice-advance.ts` (invoice, lines, receipt). `PATCH /invoices/:id` (200) and `POST /invoices/:id/advance-invoice` (201) now run in the invoices Worker's start-up dry run with no refused operation; `scripts/cpu-probe.mjs` marks both warm (PATCH sends the draft's first line only: the invoices answer book keeps one row per answer); only `warm-fixtures/invoices.ts` regenerated (the other five admin fixtures and the portal's churned ids only and were restored). `warm-routes.test.ts` pins the new statuses and counts (6 invoices calls) and a `newId` test; 5 warm test files 42/42 pass.
- **F5 measured (local probe, interleaved A/B, old vs new invoices bundle, median of 7 per round, 3 rounds):** PATCH first call 6.5 / 6.8 / 6.5 → 5.6 / 4.9 / 4.9 ms; advance-invoice 7.4 / 6.9 / 6.4 → 6.3 / 6.0 / 5.9 ms (later calls unchanged, 2.0–3.1). Both are now level with the routes already dry-run on this machine (issue 6.1, GET invoice 4.6 ms first call), so the dry run has done what it can: the rest of the first-call cost is shared by every warmed route and is not route compile (still above the 2.5 ms local target; staging cold reading stays the gate).
- **Bytes and start-up (`scripts/worker-budget.mjs`, fastest of 7):** invoices 582,503 → 593,704 bytes (+11,201, the fixture; plan line 650,000), start-up 82.7 / 81.0 → 86.8 / 90.4 / 105.2 / 90.4 ms (noisy machine; limit 200); front 126,682 → 126,900; API 574,104 → 574,322; finance 441,237 → 441,398 (start-ups unchanged within noise: 66–78 and 65–78 ms).
- **F3 done (200fda49):** `theme-boot.js` moved beside `index.html` (out of `public/`); the Vite build treats a classic script's `src` as an asset (`html.additionalAssetSources`, module scripts untouched), so the built page loads `/assets/theme-boot-<hash>.js` (byte-identical to the source), which `public/_headers` already serves `public, max-age=31536000, immutable`. Chosen over inlining: no CSP hash to keep in step with every edit, `index.html` unchanged, and it stays a classic blocking `<script>` in `<head>`, so the in-app theme still lands before the first paint. Vite's "can't be bundled without type=module" warning for exactly that tag is filtered in `vite.config.ts`. `scripts/check-spa-headers.mjs` (after every admin and portal build) now refuses a built page whose own script is not a hashed `/assets/` file (`checkEntryScripts`); admin and portal builds pass it. Dev (offset 200, stopped) still serves `/theme-boot.js` from the root file (200, text/javascript). `headers.test.ts` 11/11 pass (new test: the source is not in `public/`, the Vite rule, `/assets/*` immutable, `checkEntryScripts` cases).

### Final report (b4w)

**Skills:** `cloudflare:workers-profiling`, `cloudflare:workers-best-practices` and `cloudflare:web-perf` are not available in this session (the Skill tool answers "Unknown skill"); no other listed skill fits builder work on Worker CPU or headers (`frontend-design` and `dataviz` are screen skills). Context7 failed to connect (proxy), so the Vite 8.3.3 option `html.additionalAssetSources` and its `script` handling were read from the installed `vite/dist/node` types and source instead.

**Files:** `apps/admin/worker/context.ts` (`warmId`, `newId`, `Vars.warmIdCount`; `mutate`'s audit id and a warm access row's id), `apps/admin/worker/invoice-advance.ts` (invoice, line and receipt ids through `newId`), `apps/admin/worker/warm-routes.ts` (comment; `warmIds` uses `warmId`), `apps/admin/worker/warm-routes.test.ts`, `apps/admin/worker/warm-fixtures/invoices.ts` (regenerated), `scripts/cpu-probe.mjs` (both cases warm; PATCH's `warmBody`), `apps/admin/public/theme-boot.js` → `apps/admin/theme-boot.js`, `apps/admin/vite.config.ts`, `apps/admin/worker/headers.test.ts`, `scripts/check-spa-headers.mjs`, this run file. Nothing in `packages/*`, `apps/web`, `apps/portal`, `apps/jobs`, `.github`, migrations, `scripts/worker-budget.mjs` or `scripts/spa-budget-allow.json`; no SPA screen file and no `index.html` change.

**Commits:** cf4a1f79 (F5), ea1e7dbd (progress), 200fda49 (F3), e34016e9 (progress), and this report.

**Commands and results** (all through `tools/heavy.sh`; logs in `.logs/b4w-*.log`):
- admin build before / after / final: exit 0 each; check-spa-headers ok; SPA first visit unchanged (entry 122,078, heaviest client 242,179 gz).
- jobs build: exit 0 (892,380 bytes, start-up 64.1 ms). Portal `vite build` (needed by the probe's seed only): exit 0.
- `node scripts/cpu-probe.mjs --write-fixtures`: exit 0; PATCH captured 200 (24 statements), advance 201 (40 statements). Only `apps/admin/worker/warm-fixtures/invoices.ts` kept; `api`, `front`, `finance`, `finance-rpc`, `invoices-rpc` and the portal fixture changed only by new random ids and times and were restored (still pass their tests).
- the probe before, after, after with `--runs 9`, and the interleaved A/B (3 rounds × old/new invoices bundle, `--runs 7`): exit 0 (figures above).
- the invoices bundle loaded under the probe's global-scope rules (scratch script): start-up results `[6, 1]` (6 HTTP calls below 400, the advance RPC issued).
- `vitest run` warm-routes, warm-fixtures, warm-rpc, warm-advance, warm-split: 42/42; headers.test.ts: 11/11.
- `pnpm --filter @techaust/admin typecheck`: exit 0.
- `pnpm --filter @techaust/admin test` (whole suite, `split.test.ts` and `warm-routes.test.ts` included): 213 files, 5,634 tests, all pass.
- `pnpm lint` (once, final): exit 0; 14 warnings and 1 info, all in files this change didn't touch (portal CSS, `apps/web/src/lib/catalogue.ts`, `packages/pdf/test/*`).
- `node scripts/check-spa-headers.mjs admin|portal|--source`: ok. No `.dev.vars` was in `apps/admin/dist` here (none to delete).

**Not verified:**
- Staging cold readings (the real gate). The local first call of both routes fell by about 0.8–1.6 ms, but it is still 4.9–6.3 ms, level with the routes already dry-run (issue 6.1, GET invoice 4.6 on this machine). The runbook's ×2.3–3.4 still projects above 10 ms cold for the advance route. The rest is a first-call cost that every warmed route shares, so more dry-run calls won't remove it. It needs a profile (`cpu-probe.mjs --profile`) or the staging reading; that's a lead decision.
- This machine reads higher than the runbook's 2026-11-03 table (issue 6.1 vs 4.5 ms), so compare only the A/B figures. Start-up readings are noisy (invoices 86.8–105.2 ms after, 81.0–82.7 before; limit 200).
- F3 in a real browser: I didn't check the no-flash on first paint (no browser agent ran). Dev serving `/theme-boot.js` was checked with curl at offset 200, and that server is stopped. Cloudflare's actual `Cache-Control` on the hashed file wasn't checked (no deploy); the `_headers` rule `/assets/*` already exists and is tested.

**Open questions:** none for the owner. For the lead: whether to profile the shared first-call remainder (F5 follow-up) before the staging reading.

## Designer report d1

Designer claude-opus-5-5/high, 2026-12-12, branch `fix/admin-10-d1` (from `origin/design/admin-10` 71141dd; `origin/design/admin-10` merged in once, df80efe). Progress lines first, as items finish; the full report follows at the end.

### Progress
- Skills loaded: `frontend-design:frontend-design`, `dataviz` (see the end).
- Shared focus rule [ecf9e9b]: `components/focus-rescue.ts` (installed in `main.tsx`): a busy (disabled) button gets the focus back when it is usable again; a control removed by its own action hands the focus to the nearest heading around it (dialog title, list or section heading, else the h1). L3, L11, C25, D11. Tests `focus-rescue.test.ts`.
- Toasts move to the top edge while the focused control is under their bottom place (L10, M9); after a dialog ends, the control that took the focus back is kept in view while its panel grows (M9).
- L2 (search folded open on a phone: the covered top-bar controls are `inert`), L5 (the rail's list and "Collapse menu" scroll together, with an edge fade), L7 (tab rows fade at the edge that hides more tabs), L9/C5 (forced colours: current rail item, open tab, rail wordmark, deed rail, hours bars, chart segments), L6/D24 (44 px row links: Emails, Requests, dashboard lists, Refunds dates), L26 (search placeholder ends with an ellipsis), M11/M12 (convert: "Open the proforma draft"/"Open the invoice draft" button; done title and the record's line by the draft's type).
- Lazy parts (analyst's b3 items 1 and 9) [7d4aedb]: `LazyPart` has its own error boundary (the app's "Reload the page…" line and Reload, in the part's box); the loading rows say "Loading…" to screen readers. Test `components/lazy.test.ts`.
- C1 (07-ZW S8): `NumberUnit` and every money field (`CurrencyMark`, 18 fields) say the unit or currency in words; test `form-units.test.ts`.
- C12/D26 (`LiveRegion`), C17 (lead stage, board move, test email, audit export, deed PDF, PayPal Check now, review Try again, receipt PDF: the reason stays in place), M8 (07-ZW S31: gateway ids on review items and in Mark as resolved; an info toast when an item still needs review), S37, S38.
- D13 (Send receipt again: failure notice with focus, first enabled contact focused, contacts read with Try again), C20 (the optional-fields line in 14 more forms, one form of it), C26 (lines tables a Tab stop only while they scroll), L19/D12/L3 (sign-in and invite: first field focused, field errors focused, refusals focused), D21, D25 (deed).
- Areas [6c42ce7, 97788cd, 2616b34, 65050d3, 92cc290]: L8 (statement tiles 2 columns from 768, 4 from 1280), L13 (CGST/SGST named on the editable line), L14 (blockers wait for the save; placeholder bars), L20 (section names a list of 44 px rows), L21 (phone breadcrumb stops at the parent), L22 (Time week at 320–375), L23 (round step nodes), L24 (care hours at 320), L25 (phone dashboard: 5 activity rows + "Show more", Reports first, care counts in one row; 3,737 px tall at 375), L26 (facts strip rules, placeholder ellipsis clear of "Ctrl K"), L27 (pills wrap below 30rem), M2 (link card full width, chevron), M3/M5 (panel tables stack below a 52rem panel; `minmax(0, 1fr)` track), M4 (S30 "Refund a payment" with the panel's actions), M6 (note reason on the final step), M7 (S41 read-back and review line), M8 (S31), M10 (S32), M11/M12 (S33/S34 where the type is known), M13 (S40), M14 (code field decided as the dialog opens), S37, S38; forced colours re-checked (rail item in Highlight).
- S-M2 [97788cd]: `routes/account-password.tsx` and the shared `components/strength-meter.tsx`; run live as Staff (empty, mismatch, wrong current, step-up, a real change; axe 0 at 1280 light and 375 dark).
- Gates on the pre-merge tip (my scripts, 1,032 page loads): Owner at 1440, 768 and 375 in both themes (in-app theme over the opposite OS theme), Accountant, Staff and Sales at 1440 light and 375 dark, 86 routes each: **axe 0** (WCAG and best-practice), **no sideways scroll**, one h1, every tab title "{screen} · TecHaust Admin", no text under 12 px. 2 kinds of console line only: the deliberate 404 route and transient 429s under the scripted load. Text spacing at 375, 200 % zoom (640 × 450 @2x) and the keyboard pass on 19 routes (Accountant): no sideways scroll, focus visible and never covered.
- After taking `origin/design/admin-10` in: `pnpm --filter @techaust/admin test` 216 files, 5,647 tests passed; typecheck exit 0; NFR-3 gate ok (heaviest client 245,714 of 250,000); Worker bytes unchanged. The e2e sweep (extended) is running.

### What each finding became (designer d1)
**Shared parts and shell**
- **L3, L11, C25, D11:** one rule for the whole app, `components/focus-rescue.ts` (installed once in `main.tsx`; pure decision tested): a button disabled while busy gets the focus back when it is usable again, unless something else took it meanwhile; a control removed by its own action (save bar, confirmed card, deleted row, swapped dialog body) hands the focus to the nearest heading still on screen (dialog title, list or section heading, else the h1). Chosen over editing the 198 `disabled={busy}` buttons one by one. Sign-in, invite and the password form also focus their own refusal notice.
- **L2:** the open search on a phone makes the top bar's other controls `inert` (live: Tab goes Close search → the page, never the hidden bell or account).
- **L5:** the rail's list and "Collapse menu" scroll together, with an edge fade; nothing sits over "Settings" at 1280–1440 × 900.
- **L6, D24, M11, L20:** 44 px targets: Emails "To", Requests row link, dashboard finance list links, Refunds dates, the convert dialog's way on (a primary button), the send panel's section names (a list of 44 px rows; wrapped inline links lost their overlapping padding).
- **L7:** tab rows fade at the edge that hides more tabs.
- **L9, C5:** forced colours: current rail item in Highlight/HighlightText (its block too), rail wordmark on its ink ground, open tab a 3 px Highlight border, deed rail nodes, care hours bars, alternate outlined chart segments.
- **L10, M9:** the toast stack moves to the top edge while the focused control is under its bottom place; after a dialog ends, the control that took the focus back is kept in view while its panel grows (2 s at most, ended by the person's own key, click or wheel). M9's exact flow (proforma send) was not driven live.
- **C1 (S8):** `NumberUnit` and all 18 money fields (`CurrencyMark`) say the unit or currency in words; a test fails a bare hidden symbol.
- **C12, D26:** `LiveRegion` (present before its words) at the bell, export progress lines, Record payment's leftover line, the earlier-month warning, both data exports.
- **C17, D13:** errors stay beside their control (lead stage, board move, test email, audit export, deed PDF again, PayPal Check now, review Try again, receipt PDF again); Send receipt again: a focused failure notice, the first enabled contact focused, the contacts' read with Try again.
- **C20:** `FormNote` ("All fields are needed unless marked optional.", one form) in 14 more forms; `lib/deeds.ts` got its full stop.
- **C26:** lines tables and the reports' wide lists are a Tab stop and named region only while they scroll (`useCuedRegion`).
- **D12, L19, L4:** sign-in focuses Email on arrival and the field in error; invite focuses "Your name", the first invalid field and its refusal. L4 (builder, S15) checked.
- **D21, D25:** the deed summary links to the first unreadable date; a missing cancel reason is said once (`ConfirmDialog` gained `validate`); the deed text's heading is a real h2 outside `<summary>`.
- **Analyst's b3 items 1 and 9:** `LazyPart` has its own error boundary (the app's existing "Reload the page…" line and Reload, `role="alert"`, in the part's box); its loading rows say "Loading…" to screen readers.

**Areas:** L8, L13, L14, L20–L27, M2–M8, M10–M14, S37, S38 as in the progress lines above. Not done or only partly: **M2**'s "Paid on {date}" line in a card that holds only earlier links (no approved words); **M12**'s title before converting and Sales' line (see open questions); **M14** and **D8** were not reproduced live (they need a trial report from the jobs cron, and an export invoice past realisation with an extension).

**S-M2:** `routes/account-password.tsx` (the "Password" section after "Where you're signed in"), the invite's strength meter moved to `components/strength-meter.tsx` and shared; browser checks first (one error: its field takes the focus; two or more: the ErrorSummary), then the builder's `lib/password-change.ts`, the shared step-up dialog, the server's answers on their field (wrong current password, same password) or in a focused notice (locked, not set, stale, network); success clears the fields and says S27 in a focused notice, and the sessions list reloads. Run live as Staff (empty, mismatch, wrong current, step-up, a real change).

### Files changed (d1)
`apps/admin/src/components/`: `focus-rescue.ts` (+ test), `lazy.tsx` (+ `lazy.test.ts`), `form.tsx` (`CurrencyMark`, `describedWith`, `unitWords`, `currencyWords`, `FormNote`, `NumberUnit`; + `form-units.test.ts`), `strength-meter.tsx` (new), `scroll-cue.tsx` (`useCuedRegion`), `tabs.tsx`, `toast.tsx`, `dialog.tsx`, `confirm-dialog.tsx`, `ui.tsx` (`LiveRegion`), `shell/{app-shell,global-search,top-menus}.tsx`, `chart/chart.css`. Routes: `account.tsx`, `account-password.tsx` (new), `sign-in.tsx`, `invite.tsx`, `dashboard.tsx`, `dashboard-finance.css`, `audit.tsx`, `reconciliation.tsx`, `advices.tsx`, `care/plan.tsx`, `clients/{data-tools,overview}.tsx`, `documents/{dialogs,lines,money,offer-panels,read,side}.tsx`, `invoices/{editor,note-dialog,notes-parts,proforma-parts}.tsx`, `leads/{board,data-tools,lead,new}.tsx`, `payments/{client-credit,gateway-parts,notices-tab,panel,parts,proof-form,receipt-send,record-dialog,reductions,refund-dialog,refund-parts,review-tab}.tsx`, `projects/{deed,milestones,overview,parts}.tsx`, `reports/{m73-parts,parts}.tsx`, `requests/detail.tsx`, `settings/{email,kit,retention}.tsx`, `time/entry-dialog.tsx`, `main.tsx`. Libs: `copy-zw.ts` (S30–S41 constants), `copy-zo.ts` (S37, S38; `gw` exported), `documents.ts` (S33/S34 helpers), `deeds.ts`; `lib/reports.test.ts` (one source-text check follows `useCuedRegion`). CSS: `app.css`, `shell.css`, `screens.css`, `care.css`, `clients.css`, `deeds.css`, `documents.css`, `dp.css`, `emails.css`, `notes.css`, `payments.css`, `refunds.css`, `reports.css`. E2E: `e2e/sweep.spec.ts`. Not touched: `lib/invoice-send.ts`, `invoice-send.test.ts`, `offers.test.ts`, `packages/*`, the worker.

### Screenshots (`.logs/admin-10/shots-d1/`, git-ignored)
- `rail-1280x900.png`: the rail at 1280 × 900, Settings under the edge fade, nothing overlapping. `tabs-768.png`: the Payments tab row's fade at 768 dark.
- `statement-768.png`: statement tiles with crore amounts in two columns (L8); the client tab row's fade.
- `dash-375.png`: the phone dashboard, five activity rows and "Show more", Reports after it (before the reorder; the reorder is CSS order only).
- `care-320.png` (L24), `time-375.png` and `time-320.png` (L22 before and after), `client-375.png` (L21 breadcrumb), `project-1024.png` (L26 strip; the placeholder overlap seen here was then fixed).
- `proposal-send-1280.png`: the send panel's section names as 44 px rows (L20) and CGST/SGST on the editable line (L13).
- `invoice-1440.png`: the Payments panel at 1440 dark, the link card full width (M2).
- `pw-0…pw-5-*.png`: the Password section: first state, empty submit (ErrorSummary), mismatch, step-up, wrong current password, done (1280 light, 375 dark).
- `l2-search-375-tab.png`: the open search at 375 with Tab (L2).
- `gates/forced-{light,dark}-*.png`: forced colours on dashboard, clients, payments, records; `gates/zoom-*.png`: 200 % zoom (640 × 450 @2x).
- `sweep-results/*.jsonl`: the raw sweep rows (1,032 page loads).

### Copy
Used as written: 07-ZW S8, S30, S31, S32, S33, S34 (where the type is known), S37, S38, S40, S41, S19–S28 (the builder's constants). S24 stays the approved "Choose a password you haven't used here before." (the lead's revision is not yet approved). No new words: "Show more" (L25) and "Loading…", "Reload the page…" (lazy parts) are the app's existing lines; "Reason: {reason}" (M6) is 07-T §1's. No `[Placeholder]` left by d1 (S42 is the builder's audit label, still a placeholder).

### Commands and results (d1)
- While working: `pnpm exec vitest run` on `components/focus-rescue.test.ts` (8), `components/lazy.test.ts` (4), `components/form-units.test.ts` (3), `lib/reports.test.ts` (50); `tsc -p tsconfig.json --noEmit` after each group; `pnpm exec biome check` on every changed file (clean); `node scripts/css-collisions.mjs` (ok: one owner per class, after moving `.tile--reports`'s order into its owner).
- `bash tools/heavy.sh --log d1-admin-typecheck pnpm --filter @techaust/admin typecheck`: exit 0.
- `bash tools/heavy.sh --log d1-admin-test pnpm --filter @techaust/admin test` (before taking `origin/design/admin-10` in): 216 files, 5,640 passed, 1 failed (`lib/reports.test.ts`, a source-text check of the old hook name; fixed in e7eb5dc and re-run alone: 50 passed).
- After taking `origin/design/admin-10` in (twice: the NFR-3 gate and the allow-list removal): `pnpm install --frozen-lockfile`; `bash tools/heavy.sh --log d1-admin-test2 pnpm --filter @techaust/admin test`: **216 files, 5,647 tests, all passed**.
- `bash tools/heavy.sh --log d1-admin-build pnpm --filter @techaust/admin build`: vite build ok; `check-spa-headers` refused the local `dist/*/.dev.vars` copies (as designed); deleted, then `check-spa-headers.mjs admin` ok and `worker-budget.mjs` for each Worker: **admin front 126,682 bytes, 38.2 ms; admin API 574,104, 94.7 ms; admin finance 441,237, 69.7 ms; admin invoices 582,503, 91.7 ms** (d1 changed no Worker code; startup differences are machine load). **NFR-3 (gzipped, limit 250,000):** entry 123,305, shell +15,949; landing dashboard 226,440; heaviest client 245,714; payments 230,249; project 224,439; lead 220,228; reconciliation 210,817; plan 208,105; approvals 206,138; invoice 205,509; every route under the limit with no allow-list entry. The client route is the tightest (4,286 bytes of headroom; it was 242,179 before d1: the shared `CurrencyMark`, `LiveRegion`, `FormNote`, the lazy boundary and the focus rescue are in the shared chunks).
- `bash tools/heavy.sh --log d1-e2e-sweep2 pnpm --filter @techaust/admin exec playwright test e2e/sweep.spec.ts` (the extended sweep, on the local dev server and D1 with the sample data): **13 passed (45.4 min)**: axe and no sideways scroll at 375, 768, 1024 and 1440 in both themes (in-app theme over the opposite OS theme), tab titles and the row-link targets on every route, reflow at 320, 1280, 1600 and 1920, the keyboard scroll boxes (10 met). The first run failed on the per-session rate limit (a read answered 429 waits its Retry-After with the skeleton kept, longer than the 15 s wait): `settled()` now waits one limiter window (75 s) and the describe's timeout is 30 min (c25ba954).
- My scripts (`/tmp/claude-0/s/999591512705/scratchpad/admin-10-d1/`: `sweep.mjs`, `gates.mjs`, `pw.mjs`, `l2.mjs`, `shot.mjs`), 1,032 page loads before the merge: as in the progress lines (axe 0, no sideways scroll, one h1, titles, no text under 12 px, forced colours, text spacing, 200 % zoom, keyboard).
- `bash tools/heavy.sh --log d1-lint pnpm lint` (once, at the end): **exit 0**, 14 warnings and 1 info, none in `apps/admin` (portal CSS, `apps/web/src/lib/catalogue.ts`, `packages/pdf/test`).
- The dev server and every browser I started are stopped.

### Not verified
- NVDA, JAWS, VoiceOver, other browsers, real devices, Windows High Contrast themes (Chromium's forced-colours emulation only), real browser zoom (emulated 640 × 450 @2x).
- M9's exact flow (proforma "Email to client" then Send), D8 (a bank letter that fails after the extension saves) and M14 (the real-deletion switch) were not driven live: the first two need data the local sample lacks (a proforma with a portal contact past send; an export invoice in realisation), the third a trial report written by the jobs cron. Each fix is in shared code (`dialog.tsx`'s keep-in-view, the builder's S6 toast, the dialog deciding its code field at open).
- M7's review line was checked in code only (the refund dialog wasn't opened live this pass: the sample has no refundable payment after the merge's data reset).
- The sample has no crore payment in `e2e/sample-data.ts` (L8 asked for one): not added, because the other e2e specs read the same data; my own sample (₹98,76,54,321.00) was used for the statement shot.

### Open questions (for the lead)
1. **M12 before converting:** the confirm title "Create a proforma draft from …?" and Sales' record line need the type the server will make (or made). The admin can't read the advance mode as Staff (`settings.read` is Owner and Accountant) and Sales can't read the invoice. A small builder change would close it: `GET /documents/:id` adds `convertsTo: "proforma" | "tax_invoice" | "export_invoice"` for a convertible estimate (from `invoiceTypeFor`) and `convertedTo.type`. Today: the done title, the button and the line for roles that read invoices follow the made type; the confirm title stays "Create an invoice draft from …?", and Sales' line stays "Converted to an invoice draft.".
2. **M2:** a paid link card that holds only "Earlier links" could say "Paid on {date}"; no approved words (a 07-ZW line if wanted).
3. **Your account's lede** still reads "Where you're signed in, and your recovery codes." now that the page also changes the password: a 07-ZW line if it should name it.
4. **S24's revision** ("Choose a password that's different from your current one.") is used once approved; the screen reads it from `PASSWORD_COPY.same`.
5. **Commit 3fd8e18** cites `ADM-PRJ-08`, which isn't a PRD ID (deed screens; the squash message can carry the right one).
6. The NFR-3 headroom on the client route is about 4 KB: b4's split of `lib/documents.ts` would widen it.

## Builder report b4

Builder claude-opus-5-5/high, 2026-12-13, branch `fix/admin-10-b4` from `origin/design/admin-10` (3c8eed02). Progress lines first; the full report follows at the end.

- **Item 1 (early check item 8) done (71926f8e):** `passwordChangeBody` runs the three Argon2id hashes one after another (one Web Worker at a time); a hashing failure stops the rest. The sign-in screen has **no** hashing-failure line of its own (it shows `errorText`, the network line, for a hashing failure too), so the password change shows the same line: copy question below. Test: at most one hash running, the order, a failure stops after one call and maps to the network line on no field.
- **Item 2 (F2) done:** `main.tsx` makes the router only once the session is known to be signed in, or on `/invite` (`lib/app-gate.ts` `routerAllowed`); React Router starts every matched route's `lazy` as it matches (read in `router.js`: `getDataStrategyMatch` starts the lazy promises before any loader or middleware), so a parent loader couldn't hold the screens back. Signed out, `SignIn` shows outside the router (with an error boundary showing the same `Failed`); `SessionProvider` now wraps the router instead of sitting inside its root element (so `/auth/me` also goes out at once instead of after the first chunks). When the password is right, `SignIn`'s new `onPasswordAccepted` warms the shell and this address's screen (`warmRoutes`, `matchRoutes` over the same tree) while the code is typed. Once made, the router stays: a session that ends still shows the sign-in inside it (unchanged), and the deep link comes back because the router starts at the address opened. Measured on the built SPA (scratch server, `/api/v1/auth/me` 401, headless Chromium, every request, gzip level 9): signed-out `/` **60 requests, 298,027 B gz (JS 47 files, 226,059) → 8 requests, 169,802 B gz (JS 2 files, 123,333)**; `/invoices/x` 66 → 8. Signed in: `/` still renders the dashboard (65 requests, as before). Flow at `/invoices/abc` (stubbed sign-in): signed out 8 requests; the code step warms shell + invoice parts; after the code the invoice screen renders at `/invoices/abc` with no further JS request. Tests: `src/lib/app-gate.test.ts` (5).
- **Item 3 (F4) done:** the invite's password field and Your account's "New password" preload the zxcvbn dictionaries from their change handler on the first non-empty value, no longer on focus (comments in `password-policy.ts` and `strength-meter.tsx` follow). `/invite#t=…` with a stubbed invite, built SPA, headless Chromium: before, load 12 requests 180,067 B gz, **focus +4 requests 838,132 B gz**, first keystroke 0; after, load 12 requests 180,332 B gz, **focus 0**, first keystroke +4 requests 838,132 B gz. (Neither build loaded them on page load itself in this measurement: the focus, which a Tab or a password manager reaches, did.) Test: `src/lib/strength-load.test.ts` (3).
- **Item 4 (NFR-3 first render) done:** measured as b3 did (gzip level 9 of the entry, the shell and each chunk's static closure, shared chunks once; plain build). **Invoice read view with its ledger panel 261,739 → 242,107; a proforma's read view with its proforma parts and panel 269,805 → 244,651** (before = this branch after items 1–3; b3's own reading on its tip was 261,466 and 269,665). How: (a) `lib/documents.ts` split: the names the invoice, note, payment and dashboard screens use moved verbatim to `lib/doc-shared.ts` (re-exported unchanged by `documents.ts`), their importers point at it, `routes/invoices/parts.tsx` takes the shared styles from `routes/documents/styles.ts` and `ApprovalPill` from `routes/documents/approval-pill.tsx` instead of importing the proposal screens' parts; `lib/invoice-send.ts` (fenced, untouched) still imports three names through `documents.ts`, so the client build declares `documents.ts` free of side effects (`vite.config.ts` `SIDE_EFFECT_FREE`, `treeshake.moduleSideEffects`; its top-level `X(...)` lines are marked `/* @__PURE__ */`), which Rolldown needs to leave the module out; (b) dialogs that open on a click load on first open, as b3's: the void and withdraw dialogs and the send dialog (`send-dialog.tsx`) of the read view, the proforma's advance dialog (`advance-dialog.tsx`), the panel's small dialogs (`panel-dialogs.tsx`: credit, excess, extension, letter, certificate; Payments' certificate dialog now loads that module, not the whole panel), an export invoice's reductions, the Payment link card's dialog (`link-dialog.tsx`). Code moved unchanged; no words changed. Gate figures (`worker-budget.mjs admin`): entry 123,558 → 123,611, shell 15,947 → 15,936, **client 245,948 → 238,154**, dashboard 226,688 → 220,537, payments 230,490 → 218,127, invoice 205,766 → 193,467. Tests: `src/lib/doc-split.test.ts` (4), `lazy-boundaries.test.ts` (new cases), `admin10-tier-a.test.ts` reads the moved dialogs from their new modules.
- **Item 5 (M12) done:** `GET /api/v1/documents/:id` returns `convertsTo` (`invoiceTypeFor(tax.advanceMode, client overseas)`) for an accepted, unconverted estimate of a client not anonymised, else null; `convertedTo` gains `type` (the invoice draft's own type, read in the same `CONVERTED_TO_SQL` probe; null for a care plan). `invoiceTypeFor` moved to `worker/invoice-type-for.ts` (re-exported by `document-convert.ts`; `start-project-plan.ts` imports it there) so the read doesn't import the convert route. SPA: `convertTitle` (S34 "Create a proforma draft from {document}?" / the invoice line), the convert dialog asks with the read's `convertsTo`, and Sales' record line is `convertedDraftLine(converted.type)` (S34) instead of the fixed invoice line. No D1 statement added (the probe gains a column). Tests: `documents-convert.test.ts` (2 new: every mode and the overseas client, all four roles read the same `convertsTo` and `convertedTo`; null for a draft, a sent estimate, a proposal, an anonymised client), `documents-care.test.ts` and `documents-review.test.ts` expectations carry the type, `src/lib/convert-words.test.ts` (3). Typecheck 0.
- **Item 6 (D18) done:** one export runner, `components/export-runner.tsx` (`ExportRunner`): the explainer and check line, the code field, the summary and every part page by page, progress, Cancel, the file and "Download again", the D6 single-run guard; the contact's `ExportDialog` and the lead's `LeadExportDialog` now pass only what differs (title, explainer, requests, part names, whether the summary counts as part 1, the file's body and name). A new contact remounts the runner by key (as the old `shown` reset did). One behaviour aligned to the lead's: a retry after a failure or a cancel doesn't ask again for a code whose field isn't shown. No words changed. Tests: `admin10-tier-a.test.ts` D6 checks the runner and that both dialogs use it; `clients.test.ts`, `copy-zg.test.ts`, `m74-screens.test.ts` pass (74).
- **Item 8 (07-ZW batch 5) done:** S42 replaces the marked audit label (`lib/audit.ts`: "changed their password", read after the name; the mark's import removed); S24's revision in `PASSWORD_COPY.same`; S44 as `ACCOUNT_INTRO` in Your account's intro (`routes/account.tsx`); S43 as `paidOnLine` on the Payment link card when it holds only earlier links and no Create button: the day the newest paid link's payment arrived (`paidLinkDay` over the panel's gateway rows; nothing shown when its payment isn't listed, as before). Words verbatim. Test: `src/lib/batch5-copy.test.ts` (4).
- **Item 7 (F5 follow-up, profile; time-boxed) done, no fix:** `node scripts/cpu-probe.mjs --runs 5 --only <5 invoices-Worker routes> --profile <scratch> --profile-runs 3` (through `tools/heavy.sh`, after building admin, jobs and the portal). First / later calls (median of 5): advance-invoice 6.0 / 2.8 ms, PATCH invoice 5.6 / 2.4, GET invoice 4.2 / 1.7, dashboard 3.4 / 1.6, issue 6.1 / 2.3 (level with b4w's readings). The 15 first-call profiles, with the profiler's own stop, SQLite (D1 runs outside the Worker's CPU) and the probe's scripts taken out, leave 86.2 ms (about 5.7 ms a call): 75.7 % in the Worker bundle, 12.9 % Node internals (Web Crypto, URL, encoding stand-ins), 2.9 % `(program)`, 0.5 % GC. Inside the bundle nothing stands out: the top self-time frames are the settings deep merge (4.1 %), the document row reader that parses the frozen JSON blocks (4.0 %), zod's run/parse/check (about 6.3 % together), the request middleware (2.9 %), the year-month helper (2.8 %), the session read (2.3 %), `c.json` (1.9 %), the tax computation's line mapping (1.7 %), amount in words (1.6 %), the settings cache (1.5 %). The first-call excess (about 3.5 ms over the later calls) is spread over every frame a request touches (lazy compile and cold inline caches), so no small, safe fix; the staging cold reading stays the gate (follow-up for the main session).

### Final report (b4)

**Skills:** `frontend-design:frontend-design` loaded (it fits the visible bits touched: the S43 and S44 lines, the convert question; no design was changed, the screens' layout is the designer's). `cloudflare:workers-profiling`, `cloudflare:workers-best-practices` and `cloudflare:web-perf` are not in this session's skill list (as for b4w and b4a), so item 7's profile and item 2's request measurements were done with the repo's own probe and a scratch Playwright script. Context7 failed to connect (proxy), so React Router 8.5.4's `lazy` timing and Rolldown 1.2.12's `treeshake.moduleSideEffects` were read from the installed sources and type files.

**Commits:** 71926f8e (item 1), 4c1586c6 (item 2), 9dee0b33 (item 3), a5477f26 (item 4), 087cbc99 (item 5), 69f4401a (item 6), 45304bff (item 8), the item-7 progress commit, and this report; progress lines above each.

**Files** (`git diff --name-status origin/design/admin-10`): new `src/lib/{app-gate,doc-shared}.ts`, `src/components/export-runner.tsx`, `src/routes/documents/{approval-pill.tsx,styles.ts}`, `src/routes/invoices/{advance-dialog,send-dialog}.tsx`, `src/routes/payments/{link-dialog,panel-dialogs}.tsx`, `worker/invoice-type-for.ts`, tests `src/lib/{app-gate,strength-load,doc-split,convert-words,batch5-copy}.test.ts`; changed `src/main.tsx`, `src/routes/sign-in.tsx`, `src/lib/{password-change,password-policy,documents,documents-api,audit,copy-zw,dashboard,invoice-types,invoices,notes,offers,payments}.ts`, `src/components/strength-meter.tsx`, `src/routes/{invite,account,account-password,payments,dashboard-finance}.tsx`, `src/routes/documents/{dialogs,money,parts,read}.tsx`, `src/routes/invoices/{dialogs,editor,issue-queue,milestone-action,new,note-dialog,notes-parts,parts,proforma-parts,read,send-parts}.tsx`, `src/routes/payments/{gateway-parts,panel,parts}.tsx`, `src/routes/clients/data-tools.tsx`, `src/routes/leads/data-tools.tsx`, `src/routes/projects/overview.tsx`, `src/routes/reports/{ageing,gst,m73-parts,parts,pipeline,revenue}.tsx` (import paths only), `vite.config.ts`, `worker/{documents,document-view,document-convert,start-project-plan}.ts`, tests `src/lib/{admin10-tier-a,lazy-boundaries,password-change}.test.ts`, `worker/documents-{convert,care,review}.test.ts`, this run file. Fence kept: nothing in `packages/*`, `apps/{web,portal,jobs}`, `.github`, migrations, `scripts/*` (`spa-budget-allow.json` stays `[]`), `lib/invoice-send.ts`, `invoice-send.test.ts`, `offers.test.ts`.

**Commands and results** (heavy ones through `tools/heavy.sh`, logs `.logs/b4-*.log`):
- `pnpm install --frozen-lockfile`: done.
- `pnpm --filter @techaust/admin typecheck` (final): exit 0, 0 `error TS`.
- `pnpm --filter @techaust/admin test` (final, whole suite): **221 files, 5,675 tests, all passed**.
- `pnpm lint` (once, final): exit 0; 14 warnings, 1 info, all in files this step didn't touch (portal CSS, `apps/web/src/lib/catalogue.ts`, `packages/pdf/test/*`).
- `node scripts/css-collisions.mjs`: ok.
- `pnpm --filter @techaust/admin build` (final, from a clean `dist`; no `.dev.vars` copies appeared here): exit 0; `check-spa-headers` ok; Worker bytes and start-up (fastest of 7): front **126,900** (33.6 ms), API **574,541** (79.7 ms; +219, `convertsTo`), finance **441,398** (64.6 ms), invoices **584,553** (100.0 ms; −9,151: `start-project-plan.ts` now imports the small `invoice-type-for.ts`, so the convert route's code left the invoices bundle). Start-up readings on this machine are noisy (the API read 63.8–149.9 ms across builds of the same Worker code).
- NFR-3 gate (`worker-budget.mjs admin`), before (this branch's base build) → final: entry 123,288 → 123,649; shell 15,944 → 15,964; landing dashboard 226,394 → **220,627**; heaviest client 245,624 → **238,259**; every route: client 238,259, dashboard 220,627, lead 219,946, payments 218,206, project 217,738, approvals 202,441, plan 201,431, reconciliation 198,820, invoice 193,551, invoices 191,551, advices 190,956, service 188,056, new (lead) 185,465, new (client) 184,308, leads 181,380, time 177,882, documents 177,059, catalogue 175,228, template 172,322, requests 163,484, new 162,067, document 158,706, account 158,494, care-plans 158,321, projects 154,149, clients 154,046, audit 153,947, new 153,934, email 153,840, new 152,942, reports 152,205, emails 150,964, users 150,347, invite 149,024, account-notifications 146,737, settings 143,227 (all under 250,000; no allow-list entry).
- **The two first-render totals** (b3's method, plain build; before = after items 1–3): invoice read + ledger panel **261,739 → 242,299**; proforma read + proforma parts + panel **269,805 → 244,848**.
- Signed-out `/` (item 2): 60 requests / 298,027 B gz → **8 / 169,802**. `/invite` (item 3): the 838,132 B gz of dictionaries moved from focus to the first keystroke.
- `node scripts/cpu-probe.mjs --runs 5 --only … --profile … --profile-runs 3` (item 7): figures above.

**Not verified:**
- No browser run of the screens touched by the lazy splits (the reviewer's live pass is the check): the void, withdraw, send, advance, panel and link dialogs now mount when opened (the b3 pattern); the Reductions list shows nothing while its code loads, as it shows nothing until its rows arrive. The e2e suite wasn't run (the reviewer's dev server holds offset 0; the sweep needs the local D1 prepared in this worktree).
- Item 2 was measured with a scratch static server and stubbed `/api` answers in headless Chromium, not `wrangler dev`; the sign-in → deep link flow (`/invoices/abc`) was exercised with stubbed sign-in answers only.
- The `treeshake.moduleSideEffects` rule is checked by source tests (`doc-split.test.ts`) and by the build output (`invoice-send` no longer imports the documents chunk); a later change that gives `lib/documents.ts` a real side effect would be dropped silently from screens that only take re-exported names: the test's left-margin and `X(...)` checks are the guard.
- Staging cold readings (F5's real gate) not taken (no deploy).

**Open questions (for the lead):**
1. Copy: the sign-in screen has no hashing-failure line of its own (a failed Argon2id run shows the network line, `errorText`), so the password change does the same (item 1). A 07-ZW line if a hashing failure should say something else (for example that the device ran out of memory).
2. Item 5, readers' line: for roles that open invoices the designer's logic is kept (an issued invoice by its number, a draft by its type once the invoice read answers); only Sales' line moved to S34's typed line. Sales sees "Converted to a proforma draft." even after that proforma is issued (it can't read the number). Fine as S34 reads ("one wording for every role"), or should Sales' line drop "draft" once issued (needs the status in `convertedTo`)?
3. Item 6 aligned one behaviour to the lead's dialog: the contact export's "Try again" after a failure or a cancel no longer insists on a code whose field isn't shown.

## Builder report b5

Builder claude-opus-5-5/high, 2026-12-13, branch `fix/admin-10-b5` from `origin/design/admin-10` (e00f99d4). Progress lines first; the full report follows at the end.

- **R4 done (b175e75b):** `lib/audit.ts` `plainFact`: a key `inrMinor` or ending in `InrMinor` is INR whatever the summary's currency; `inrMinor` reads "INR amount" (the words of its action label, "recorded the INR amount of a refund"). Tests `src/lib/admin10-b5.test.ts` (facts and CSV).
- **R5 done (82fd1b38):** `lib/format.ts` `inviteStartFailure`: S14 only for the shape refusal (`invalid`); `invite_invalid` keeps its words; anything else (429 `rate_limited`, 5xx, network, a non-request error) keeps `errorText`'s line. New `inviteLinkRefused`: only those two codes show the "This invite link doesn't work" card; any other failure keeps the "Set up your account" card with its line in a `Notice` (existing title and parts, no new words; for the designer to check). Tests per case in `admin10-b5.test.ts`; the one L17 case for `null` in `admin10-tier-b.test.ts` now expects `errorText`'s line.
- **R7 done:** `lib/audit.ts` `entryActionText` labels an `alert.2fa_change` row by its `summary.change`: `password_changed` → S42 "changed their password" (the alert's actor is the member, so "{name} changed their password" fits); `recovery_codes_regenerated` and `reset_by_owner` reuse the approved labels of their own action rows ("made new recovery codes", "reset someone's sign-in"; the reset's actor is the owner); `recovery_code_used` has no approved row words, so it keeps "changed two-step sign-in" and its fact reads "Change: Recovery code" (the sign-in method's existing word). The `change` fact is left out when the label says it; no raw code in the log or its CSV. Copy question below (a 07-ZW line for `recovery_code_used`, if wanted). Tests in `admin10-b5.test.ts`.
- **R10 done:** `worker/refunds.ts` `isOpen` and `src/routes/payments/refund-parts.tsx` `isOpen` read `OPEN_REFUND_STATUSES` from `@techaust/core/refunds` (already in the SPA through `copy-zo.ts` and `refunds-api.ts`, so no new chunk). `worker/open-refund-statuses.test.ts` gains a case for both files (core's list, no written-out pair).
- **S45 done:** `api.ts`: `hashPassword` rejects every failure (no Worker could be made, `postMessage` threw, `onerror`, `onmessageerror`, a not-ok answer) with the new `HashFailure`, and ends the Worker; `HASH_FAILED` holds S45 word for word; `errorText` reads `HashFailure` as S45 (only `hashPassword` makes one), so the sign-in screen (`fail` → `errorText`) and the invite's details step (`errorText`) show it; `lib/password-change.ts` `passwordRefusal` shows S45 on no field for a `HashFailure` and keeps the network line for any other non-request error (the password dictionaries' chunk failing to load). Tests in `admin10-b5.test.ts` (a stand-in Worker for each failure path, the three screens' wiring) and `password-change.test.ts` (its hashing case now expects S45).
- **S46 done:** `worker/documents.ts` `CONVERTED_TO_SQL` reads `CASE WHEN i.status = 'draft' THEN 'draft' ELSE 'issued' END AS status` in the same probe (NULL for a care plan), and `convertedTo` carries `status: "draft" | "issued" | null` (`ConvertedStatus` in `document-view.ts`). Only those two words, never the ledger's own status: Sales, who can't open invoices, reads this too (a lead decision, least disclosure; a voided invoice reads "issued", since it was). No D1 call added (test: the same call count before converting, as a draft and once issued). SPA: `lib/documents.ts` `convertedLine(type, status)` (S46 word for word once issued, S34's draft line before or on an older answer), used for the role that can't open invoices in `routes/documents/read.tsx`; Owner, Accountant and Staff keep the invoice read's line (by number once issued), as before. Tests: `worker/documents-convert.test.ts` (2 new: every role, draft then issued through the real save and issue routes, tax invoice and proforma; the void case and the call count), `documents-review`/`documents-care` expectations carry `status`, `src/lib/admin10-b5.test.ts` (the words, the per-role branch), `convert-words.test.ts` reads the new call.

### Final report (b5)

**Skills:** none of docs/14 §9's builder skills is in this session's list (`cloudflare:workers-best-practices`, `cloudflare:wrangler` are absent, as for b4); `frontend-design:frontend-design` was not loaded: b5 changes no design (the one visible change, R5's setup card, reuses the page's own title and `Notice`); `code-review`/`security-review` are the reviewer's. Context7 failed to connect (proxy), and nothing here needed library docs beyond the installed sources.

**Commits:** b175e75b (R4), 82fd1b38 (R5), 5b96c26f (progress), ab70ca6d (R7), d20e0ca8 (R10), c6e59560 (S45), addabb44 (S46), and this report.

**Files** (`git diff --name-status origin/design/admin-10...fix/admin-10-b5`): new `apps/admin/src/lib/admin10-b5.test.ts`; changed `apps/admin/src/api.ts` (`HashFailure`, `HASH_FAILED`, `errorText`, `hashPassword`), `src/lib/{audit,format,password-change,documents,documents-api}.ts`, `src/routes/{invite.tsx,documents/read.tsx,payments/refund-parts.tsx}`, `worker/{refunds,documents,document-view}.ts`, tests `src/lib/{admin10-tier-b,password-change,convert-words}.test.ts`, `worker/{open-refund-statuses,documents-convert,documents-review,documents-care}.test.ts`, this run file. Fence kept: no migrations; nothing in `packages/*`, `apps/{web,portal,jobs}`, `.github`, CLAUDE.md, 12, 13, CHANGELOG, `.claude/*`, `lib/invoice-send.ts`, `invoice-send.test.ts`, `offers.test.ts`; no CSS. Overlap with d2: `admin10-tier-b.test.ts` (one line of the L17 case, R5; d2 edits its L16 case for R9) and `payments/refund-parts.tsx` (`isOpen` only, R10).

**Commands and results** (heavy ones through `tools/heavy.sh`, logs `.logs/b5-*.log`):
- `pnpm install --frozen-lockfile`: done.
- Per item: `pnpm exec vitest run <files>` (admin) and `pnpm exec biome check <changed files>`: green.
- `pnpm --filter @techaust/admin typecheck`: exit 0, 0 `error TS`.
- `pnpm --filter @techaust/admin test` (whole suite): **222 files, 5,702 tests, all passed**.
- `pnpm --filter @techaust/admin build` (no `.dev.vars` under `dist/` before or after): exit 0; `check-spa-headers` ok; Workers (bytes, start-up fastest of 7): front **126,900** (30.9 ms), API **574,660** (73.7 ms; +119, S46's probe), finance **441,372** (67.6 ms), invoices **584,672** (93.0 ms; +119, the shared `documents.ts`). NFR-3: entry 123,810 (+161, S45 in `api.ts`), shell 15,962, landing dashboard 220,916, heaviest client 238,432 (all under 250,000).
- `pnpm lint` (once, final): exit 0; 14 warnings and 1 info, all in files this step didn't touch (portal CSS, `apps/web/src/lib/catalogue.ts`, `packages/pdf/test/*`). `node scripts/css-collisions.mjs`: ok.

**Not verified:**
- No browser run: R5's setup card with the 429 or 5xx line, S45 on a real Argon2id failure (proved with a stand-in Worker), S46's line for Sales (proved by the read's answer and the source branch). The reviewer's live pass is the check.
- R7's labels for `recovery_codes_regenerated` and `reset_by_owner` are proved by unit tests only (no live rows of those kinds made).

**Decisions taken (for the lead to confirm):**
1. S46: `convertedTo.status` is only `"draft"` or `"issued"` (anything past draft, including void and converted), never the ledger status, because Sales (no `invoices.read`) reads it. A voided invoice therefore reads "Converted to an invoice."
2. R5: a 429, 5xx or network failure keeps the "Set up your account" card with its line (a `Notice`), instead of the "This invite link doesn't work" card whose text asks for a new invite; `invite_invalid` (unknown, used, expired, replaced) keeps its server words on the broken-link card, as L17 had it.
3. R4: the INR figure's field reads "INR amount" (from the action's own label, "recorded the INR amount of a refund"); any `…InrMinor` key is INR too.

**Open questions (for the lead):**
1. R7 copy: `recovery_code_used` alert rows have no approved row words, so they keep "changed two-step sign-in" with "Change: Recovery code". A 07-ZW line if they should read otherwise (for example "signed in with a recovery code"); the reused labels for new recovery codes ("made new recovery codes") and an owner's reset ("reset someone's sign-in") are the existing approved ones, so the alert row reads like its action row.
2. R5's setup card for a transient failure has no "Try again" button (the lines already say to try again; a reload does it). The designer may want one.

## Designer report d2 (designer claude-opus-5-5/high, 2026-12-13, on `fix/admin-10-d2` from `origin/design/admin-10` e00f99d4; b5 merged in at 78c4dc80)

**Skills loaded:** `frontend-design:frontend-design` (set the bar: one quiet change per screen, no new chrome; it shaped R3 into a stacked stat form that keeps the display size instead of shrinking figures, and R12 into chevron squares rather than squeezed words); `dataviz` (R3 and R14: the Invoiced tile is a stat tile, so figures keep their size and the labels sit above them; chart hit targets at least 24 px and never overlapping, the chart tables kept as the equivalent for the column charts). Context7 was unreachable (proxy) and not needed: no library API changed.

**Items (all done; every one checked live, local, offset 0):**
- **R1** (`src/emails.css`): `.ml-to` is an inline block with `padding-block: max(0px, (44px − 1lh) / 2)` and `max-width: 100%`, so the address's pieces wrap at their `<wbr>`s and one line is still a 44 px target. 100-character address: no sideways scroll at 320, 375, 768, 1440, 1920, 200 % zoom (640 @2x) and with text spacing.
- **R2** (`src/screens.css`, `src/refunds.css`, `routes/payments/refund-parts.tsx`, `src/payments.css`): `.docno.break { white-space: normal; overflow-wrap: anywhere }` beside `.docno`; receipt numbers carry `break`, the receipt link may wrap (`max-width: 100%`), "Receipt being prepared" wraps in a phone card. Two more long-data faults found and fixed on the way: the payment record's "Put on" rows (a grid row kept a crore amount beside the number and pushed the dialog's facts 47 px past it at 320; now the amount drops to its own line, still at the end) and the Payments panel figures ("Balance" drawn over ₹1,37,15,401.00 with text spacing at 320; rows are flex rows whose label's longest word decides when the figure takes its own line).
- **R3** (`routes/dashboard-finance.{tsx,css}`): the Invoiced tile renders the side-by-side table and a stacked form (per currency: "This month" then "This financial year", label above figure, display size kept) from one pair of figure helpers; a container query on the tile (`fin-invoiced`, below 32rem) shows the stack and hides the table (`display: none`, so read once). The two phone-size shrink rules went (dead). Crore figures stay inside the tile at 320/375, with text spacing, and in forced colours.
- **R6** (`components/lazy.tsx`): `LazyBoundary` records the shape of its part (each child's component type and key, from `LazyPart`'s `watch`) and resets when the part changes, so another tab tries again and the failed one stays failed. Live: Statement's chunk blocked → its box shows the failure; Activity then renders; back to Statement → the failure again.
- **R8** (`routes/shell.tsx`): the sign-out failure notice is kept with the location key it was said on; another screen clears it. Live: notice focused on failure, gone after moving to Leads.
- **R9** (`lib/copy-zw.ts`, `routes/approvals.tsx`): 07-ZW S47 word for word, "No invoices waiting for your approval to be issued." (`APPROVALS_ISSUE_EMPTY`, passed as the tab's own line; the shared line still wins when every tab is empty); `admin10-tier-b.test.ts` updated.
- **R11** (`lib/approvals-nav.ts` new, `lib/doc-shared.ts`, `components/data-table.tsx`, `routes/{approvals,shell}.tsx`): `FilterBar` `atDefault` hides "Clear filters" while Approvals shows its default "Pending"; the navigation's Approvals item carries the waiting count for the roles that decide (Owner), with the tabs' own words ("1", read "1 pending"; no new copy). The three queue reads use the same addresses as the page's tab counts, from a small module (the shell chunk carries neither documents nor invoices API); they run once per section change (not per screen), on the bell's 2-minute poll while visible, and at once when the Approvals page decides (`APPROVALS_CHANGED`). `APPROVAL_LABELS` and `pendingBadge` moved there, re-exported from `doc-shared.ts`.
- **R12** (`src/care.css`, `routes/time.tsx`): below 22.5rem Previous and Next are 44 px chevron squares (named "Previous week"/"Next week" for screen readers) and "This week" takes the rest of the row.
- **R13** (`src/documents.css`): `.doc-strip .docno` gets `white-space: normal` (its `overflow-wrap` was inert under nowrap). Credit note "Against invoice" at 320/375 with text spacing: no overflow. No estimate in this sample, so the estimate cell is proved by the same rule only.
- **R14** (`components/chart/{segmented.tsx,chart.css}`): every segmented-bar part (thin and tall) gets a pointer target at least 24 px long via its `::before` (`hitSpans`: widened about its centre, pushed right past the previous target, pulled back inside the bar from its end; the painted spans only if the bar can't hold every part at 24 px), above the paint and never overlapping; the thin bar's 24 px height stays. The revenue and pipeline column charts keep their 19 px month bands at 375: each has its DataTable with every value directly under it on the same page, so WCAG 2.5.8's "equivalent" exception applies (recorded here; the bands can't widen without overlapping).
- **Lead's extra item (after b5's R5)** (`routes/invite.tsx`): the transient-failure card has "Try again" (the admin's existing label) in its notice; it re-runs the invite check without a reload; a second failure moves focus to the line. Checked at 320 and 1440, both themes, axe 0, Tab reaches it; `admin10-b5.test.ts`'s two pins updated to the new shape (same intent).
- **e2e** (`e2e/sample-data.ts`, `e2e/sweep.spec.ts`): the sample adds a crore tax invoice (₹1,24,70,678.50 taxable) with a confirmed ₹10,00,000.00 RTGS part payment under a 58-character reference with no break opportunity, and an email to a 100-character address; the sweep visits `/payments`, `/payments?tab=all`, `/emails` and the first payment's record, and a new test checks the long-data screens at 320 and 375 with and without text spacing for sideways scroll and for any figure, number or address past its card or tile (the R3 case that didn't scroll the page).

**Files:** `apps/admin/src/{emails.css,screens.css,documents.css,refunds.css,payments.css,care.css}`, `src/components/{lazy.tsx,lazy.test.ts,data-table.tsx}`, `src/components/chart/{segmented.tsx,chart.css}`, `src/lib/{approvals-nav.ts (new),doc-shared.ts,copy-zw.ts,admin10-tier-b.test.ts,admin10-b5.test.ts,admin10-d2.test.ts (new)}`, `src/routes/{approvals.tsx,shell.tsx,time.tsx,invite.tsx,dashboard-finance.tsx,dashboard-finance.css}`, `src/routes/payments/refund-parts.tsx`, `apps/admin/e2e/{sample-data.ts,sweep.spec.ts}`. Nothing under `packages/*`, `apps/{web,portal,jobs}`, `.github`, migrations, `invoice-send*.ts`, `offers.test.ts`, or b5's files.

**Commands and results:**
- `bash tools/heavy.sh --log d2-admin-test pnpm --filter @techaust/admin test`: 223 files, 5,712 tests passed.
- `bash tools/heavy.sh --log d2-typecheck2 pnpm --filter @techaust/admin typecheck` (after merging b5): exit 0.
- `bash tools/heavy.sh --log d2-admin-build pnpm --filter @techaust/admin build`: Vite build ok; the chained `check-spa-headers` stopped on the local `.dev.vars` copies as expected; after `rm dist/*/.dev.vars`: `check-spa-headers admin` ok; `worker-budget admin` ok: front 126,900 bytes (limit 150,000), startup 30.6 ms; **NFR-3:** entry 123,835 gz, shell +16,529, dashboard 221,801, heaviest route client 239,258, approvals 203,352, payments 219,226, emails 151,747, invite 149,891, every route under 250,000; `scripts/spa-budget-allow.json` still `[]`. `adminApi` 574,660 bytes / 80.8 ms, `adminFinance` 441,372 / 69.7 ms, `adminInvoices` 584,672 / 93.1 ms (no Worker code changed).
- `E2E_SAMPLE=1 bash tools/heavy.sh --log d2-e2e-sweep pnpm --filter @techaust/admin e2e e2e/sweep.spec.ts`: **14 passed (1.1 h)**, the new long-data test included.
- `node scripts/css-collisions.mjs`: ok. `pnpm exec biome check` on every changed file: clean. `pnpm lint` (whole repository, once): see the last line of this report.

**Screenshots** (`.logs/admin-10/shots-d2/`, 163 files; the in-app theme against the opposite OS theme, reduced motion):
- `main-*`: `/`, `/emails`, `/payments?tab=all`, the payment record and the crore invoice at 320, 375, 768, 1440, 1920, light and dark (axe 0 on every one; the 320 invoice run found the receipt wait line, fixed).
- `r2-*`: the same plus the credit note and the export invoice at 320 and 375, light, dark and with text spacing (0 sideways scroll, nothing past its card, axe 0).
- `r3-*`: Approvals (count in the nav, no "Clear filters" at Pending), Time (chevrons at 320), ageing and revenue reports at 320, 375, 1280, 1920, both themes (axe 0).
- `r4-*`: the main screens, Time and Approvals at 200 % zoom (640 @2x) and in forced colours at 375 and 1280.
- `invite-failed-*`, `invite-failed-again-*`: the setup card's failure with Try again, 320 and 1440, both themes (the second shows focus on the line).
- `r6-statement-failed-1440.png`, `r6-activity-after-failure-1440.png`; `r8-signout-failed-1280.png`, `r8-after-navigation-1280.png`; `kb-time-320-focus-next.png`.

**Keyboard and console:** Time at 320: Tab goes Export CSV → Previous week (Next and This week are disabled on the current week) → the entries, focus visible on each, no trap; invite: Tab reaches Try again, Enter retries; sign-out failure: the notice takes focus. Console: only 429s from the per-session limit during my fast scripted passes (the screens retry them, as designed) and the deliberately blocked chunk/logout requests.

**Not verified:**
- A receipt with a number on a phone card (jobs isn't running locally, so the sample's receipt stays "being prepared"); the number's wrap is proved by the shared `.docno.break` rule and `.rf-receipt__link`'s `max-width`, not live.
- A segmented bar with several narrow parts live (the sample's ageing has one bucket): `hitSpans` is unit-tested and the live part's 24 px target was hit-tested.
- The Approvals "Issue invoices" tab empty while another tab waits (S47 shown live): only by unit test; the live queue had an issue request, not a discount.
- Real screen readers, Windows High Contrast, real zoom, other browsers: Chromium emulation only. Context7 (proxy) unreachable.

**Placeholder text:** none.

**Open questions:**
1. The nav count costs three list reads per section change and per 2-minute poll for the Owner (the same reads the Approvals page makes). A count route on the API (one read) would be cheaper; that's builder work if the lead wants it.
2. One of my commits cites `ADM-RPT-01`, which isn't a PRD ID (the reports are `ADM-REP-*`); it is pushed, so it stays (no force-push).
- Final `bash tools/heavy.sh --log d2-lint pnpm lint`: exit 0 (2,074 files; 14 warnings and 1 info, all in files this step didn't touch: `apps/portal` CSS, `apps/web/src/lib/catalogue.ts`, `packages/pdf/test`). Dev servers and browsers stopped.

## Builder report b7 (builder claude-opus-5-5/high, 2026-12-13, on `fix/admin-10-b7` from `origin/design/admin-10`)

Progress:
- T5: `components/focus-rescue.ts` returns a focus lost outside the reading area (`#main`, the sign-in card's `<main>`, an open dialog) to the last control used there, with `preventScroll` and no `scrollIntoView`; else nothing moves. Tests on a stand-in document (keyboard and mouse dismiss, time-out, gone target, the earlier rules); committed.
- T6: `app.css` gives the card's lockup (`.logo-pair`) `forced-color-adjust: none`, clear space (`--space-2`) and its own ground under `@media (forced-colors: active)`: `--color-white` by default, `--color-ink-900` under the same two selectors that show the on-dark lockup (in-app dark; OS dark with no in-app light). Source test `src/forced-colors.test.ts` (the rail's L9/C5 rule had none; it covers both now); `vitest.config.ts` keeps `app.css` and `shell.css` as text for it (`css.include`). `node scripts/css-collisions.mjs`: ok. Committed.
- T7: `GET /api/v1/approvals/count` (invoices Worker, `I` row with the list's `approvals.readOwn`; `worker/approvals.ts` `APPROVALS_COUNT_SQL`): one statement, each queue `count(*)` over a `LIMIT 51` subquery with the list's own joins and filters (`approvals_status` / `approvals_kind_created` indexes, no new index or migration); Staff and Sales count their own; issue requests only for roles that read invoices, payments only for roles that read payments (else null); the Accountant 403. The nav reads it when the shell opens, on the bell's poll and on `APPROVALS_CHANGED` (now said by `paymentsApi.verify` and `invoicesApi.advance` through `lib/approvals-signal.ts`), never on a section change; `/approvals` reads the same route for its tabs and publishes the total (`APPROVALS_COUNTED`). Tests: `worker/approvals-count.test.ts` (each role, the cap at 51, parity with each list's first page of 50, D1 calls equal to ONE list page, the EXPLAIN sweep), `src/lib/approvals-count.test.ts`, `src/lib/admin10-d2.test.ts` updated. Committed.
- `worker/split.test.ts`: the invoices Worker's row count is 49 with the count route (changed on purpose); committed.

**Skills:** `frontend-design:frontend-design` loaded (T5 and T6 change visible behaviour; no new design: T6 follows the rail's L9/C5 rule and the brand rules, tokens only). No Cloudflare skill is present in this session. Context7 unreachable (proxy), not needed: no library API was used beyond what the code already uses.

**Files changed:**
- T5: `apps/admin/src/components/focus-rescue.ts`, `focus-rescue.test.ts`.
- T6: `apps/admin/src/app.css`, `apps/admin/src/forced-colors.test.ts` (new), `apps/admin/vitest.config.ts` (`test.css.include` keeps `app.css` and `shell.css` as text for that test; Vitest empties other stylesheets).
- T7: `apps/admin/worker/approvals.ts` (`GET /count`, `APPROVALS_COUNT_SQL`, `waitingOfCount`), `worker/guard.ts` (one `I` row), `worker/approvals-count.test.ts` (new), `worker/split.test.ts` (49 rows); `src/lib/approvals-signal.ts` (new, no imports), `src/lib/approvals-nav.ts` (`readApprovalCounts`, `totalWaiting`, `APPROVALS_COUNTED`, `publishApprovalsWaiting`, `publishedWaiting`; `readApprovalsWaiting` and `waitingOf` removed), `src/routes/shell.tsx` (`useApprovalsCount(enabled)`), `src/routes/approvals.tsx` (tabs from the count route, publishes, no `APPROVALS_CHANGED` after a decision), `src/api.ts` (`paymentsApi.verify` signals), `src/lib/invoices-api.ts` (`invoicesApi.advance` signals), `src/lib/approvals-count.test.ts` (new), `src/lib/admin10-d2.test.ts` (R11 assertions follow T7).

**Commands and results:**
- `pnpm exec vitest run` on each new or changed test file while working: green. Each fix's test was checked to fail without the fix (T5: the plan forced to "heading" fails 6 tests; T6: `app.css` at its old text fails 2).
- `bash tools/heavy.sh --log b7-typecheck pnpm --filter @techaust/admin typecheck`: exit 0.
- `bash tools/heavy.sh --log b7-admin-test pnpm --filter @techaust/admin test`: 1 failure (`split.test.ts` row count, expected; fixed), then `--log b7-admin-test2`: **227 files, 5,775 tests passed**, the budget hooks' EXPLAIN sweep included (no bare SCAN from the count statement).
- `rm apps/admin/dist/*/.dev.vars`, then `bash tools/heavy.sh --log b7-admin-build pnpm --filter @techaust/admin build`: exit 0. `check-spa-headers admin` ok. **NFR-3:** entry 124,111 gz, shell +16,547, dashboard 222,068, heaviest route client 239,905, approvals 203,631, payments 219,447; every route under 250,000; `scripts/spa-budget-allow.json` still `[]`. **Worker bytes:** front 126,958 (limit 150,000, 32.1 ms), adminApi 575,087 (66.3 ms), adminFinance 441,460 (61.2 ms), adminInvoices 586,755 (94.9 ms; +2,083 over d2's 584,672), limits 800,000 / 200 ms.
- `node scripts/css-collisions.mjs`: ok. `pnpm exec biome check` on every changed file: clean.
- `bash tools/heavy.sh --log b7-lint pnpm lint` (once, final): exit 0, 2,119 files, 1 info in `apps/web/src/lib/catalogue.ts` (not this step's).

**Not verified (no browser in this step; the reviewer's live check):**
- T5 live: the reviewer's toastf.mjs re-run (scrollY stays put, focus on the control used before the toast). Proved on a stand-in document only: keyboard dismiss, mouse dismiss in both browser behaviours (a clicked button that takes the focus, and one that doesn't), a time-out under the focus, a gone target, and the earlier rules.
- T6 live: forcedsign.mjs in both combinations (in-app light with OS dark, in-app dark with OS light), and the Loading card. Proved by the stylesheet source test only.
- T7 live: reqcount.mjs (a client-side section change should now send no approvals read; the nav reads `/approvals/count` once at shell open and every 2 minutes; `/approvals` sends one count read for the tabs and the nav follows it).
- The count route is not in the invoices Worker's start-up dry run (`warm-routes`): it is not a hot route by the list there; its first call pays its own schema-free handler only.

**Behaviour changes worth knowing:**
- The payments tab and the nav now count payments to 50 like the other queues ("50+"); the old read used the default page of 25 for payments, so it showed "25+" past 25.
- After a payment check on Payments or "Confirm by issuing" on an invoice, the nav reads the count at once (`APPROVALS_CHANGED`). Other changes made outside `/approvals` (a Staff member's new request or payment, an issue made by the Owner from the invoice screen) show at the next 2-minute poll, no longer at the next section change.

**Open questions:** none.
