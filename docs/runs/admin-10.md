Status: builder b1 running (Tier A part); live sweep running; S-M2 queued for the analyst's brief
Tier: B (items touching money, tax, payments, client scoping, staff auth or deletion are Tier A: analyst early check first)
Usage: (filled from `node tools/model-audit.mjs` after each agent run). Readings: USAGE 72 at 2026-12-12T16:15+05:30; USAGE 61 at 2026-12-12T15:52+05:30 (received after the 16:00 reading; window resets 16:40 IST); USAGE 36 at 2026-12-12T16:00+05:30; USAGE 23 at 2026-12-12T15:17+05:30 (audit agents started); USAGE 33 at 2026-12-12T15:55+05:30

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

**Fence:** never edit `packages/*`, `apps/web`, `apps/portal`, `apps/jobs`, `.github`, migrations, CLAUDE.md, 12, 13, CHANGELOG. If a fix needs one, stop that item and report the exact change.

**Done for b1:** every item fixed or reported with a reason; `pnpm --filter @techaust/admin typecheck`, `pnpm --filter @techaust/admin test` and `pnpm lint` (once, at the end) green through `bash tools/heavy.sh --log …`; the four admin Worker byte counts from the build's `worker-budget.mjs` in the report (delete `dist/*/.dev.vars` before `check-spa-headers` locally); the report appended to this run file under "Builder report b1" with files, commands and results, what wasn't verified, open questions.

## Questions for the owner

- **Q-A1 (to the main session): who builds the password-change alert email?** **Answered 2026-12-12 16:15 IST by the main session:** portal-10 builds it (it owns `apps/jobs` and `packages/email`); admin writes the audit row and queues the existing `{kind: "staff.alert", auditId}` on `EMAIL_QUEUE` in the same batch as the password change, like the other staff alerts.
  - **The audit action (for portal-10): `alert.2fa_change` with `summary.change = "password_changed"`**, not a new action. Reason: the retention scrub of alert summaries after 13 months and its guard trigger (migration 0079, `ALERT_ACTIONS_0079` in `packages/db/src/dp-shared.ts`, used by `retention.ts`, `triggers-data-protection.ts` and `backup-scope.ts`) cover only `alert.new_device`, `alert.2fa_change` and `alert.lockout`; a new action would need a migration and a fenced change before its `ua`/`city`/`country` could be scrubbed. portal-10 adds `password_changed` to `CHANGES` in `apps/jobs/src/staff-alerts.ts` with its own 07-G-style body; the core message schema (`staffAlertMessage`) carries only `{kind, auditId}`, so core needs no change.
  - **Until portal-10's template is on main:** `processStaffAlert` reads the row, finds `alert.2fa_change` with an unknown `change`, logs `staff_alert.ignored {why: "change"}` and returns `"ignored"`; `apps/jobs/src/queue.ts:286-287` then acks the message. Nothing fails or retries; the email is simply not sent, and the audit row stays. No merge sequencing needed for safety; for the email to reach staff, portal-10's change must be on main before (or with) the production deploy.

**Answers:** 2026-12-12 16:00 IST, the main session's lead approved 07-ZW S1–S8 as written under the owner's delegation for staff-only lines: S5 dropped if an approved 07-ZI/07-ZM line already says it; S6's `{reason}` must end with a full stop; C20 reuses the approved optional-fields sentence.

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
| 2026-12-12 | Fix order for stream A: the builder takes the code read's logic and state findings and the security stream's admin items (Tier A first, analyst early check), then the designer takes the visual and accessibility findings with the live sweep's | Lead | [admin-10](runs/admin-10.md) |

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

## Builder report b1 (Tier A part)

Builder claude-opus-5-5/high, 2026-12-12, branch `fix/admin-10-b1` (from `origin/design/admin-10` dae2faf; `origin/design/admin-10` merged in before this report). **Early check:** stopped after steps 1–2 for the analyst (`git diff origin/design/admin-10...fix/admin-10-b1`); the Tier B items (step 4) are not started.

**Skills:** `cloudflare:workers-best-practices` and `cloudflare:wrangler` (docs/14 §9, Worker code) are not available in this cloud session (no plugins load here), so none was loaded; the Worker changes follow CLAUDE.md's Worker rules directly. No other listed skill fits a builder's step (no screen, CPU budget work, SES or review).

### What each item became
**Worker (step 1)**
- **S-L3:** the **test**, not the derivation: a derivation can't know which older parameters real accounts still hold without reading them (a D1 read on the unknown-email path, which would change the timing). `worker/auth.test.ts` enrols an account through the route and checks `/salt` gives it the same parameters as an unknown email, and pins `DEFAULT_PARAMS` to `{v:1, m:19456, t:2, p:1}`, so changing the defaults fails until a re-hash (or a fake mirroring the stored mix) is planned with it.
- **S-L1:** one shape per gateway in `worker/gateway/refund-ids.ts` (`REFUND_ID_SHAPES`, `refundIdFits`; Razorpay `rfnd_…`, Stripe `re_…`/`pyr_…` as the client already had, PayPal `[A-Z0-9]{1,64}`), read by the three clients (which now also `encodeURIComponent` the id in `/refunds/:id`) and by `POST /payments/:id/refunds`: a refund recorded as made in the gateway (`outside.origin = "outside"`) whose id can't be that gateway's is **400 `provider_refund_id_invalid`** (`details.provider`) before any gateway read or write. A lost dispute (`chargeback`) carries the dispute's id and is recorded as entered (unchanged). Its message reuses `outside_not_at_gateway`'s words (no new wording; see question 2). Tests per gateway in `worker/refunds-ec2.test.ts` (route refusals with no gateway call and nothing written; each client never fetches a bad id).
- **S-M1:** `X-Frame-Options: DENY` in `apps/admin/public/_headers` `/*`; `scripts/check-spa-headers.mjs` gains `APP_HEADERS` (admin `x-frame-options: DENY`; portal `{}` for portal-10 to extend; the PC can add web), checked like the shared set (only on `/*`). Tests in `worker/headers.test.ts` (`?raw` of the file, and the guard itself: admin refuses a missing or SAMEORIGIN value and a narrower path, the portal has no such rule). `apps/web/test/spa-headers.test.ts` (fenced, only run) still passes.

**SPA, Tier A (step 2)**
- **C3:** `signOutEnded` (api.ts): ok, 401 and 429 end the session; network, 5xx and 403 keep it, and the shell shows 07-ZW S2 in a `Notice` (focused) with Try again; one sign-out at a time.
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

## Handover

2026-12-12 15:20 IST: run file created; audit agents starting.
