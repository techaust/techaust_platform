# Run: portal-10 (project-10 streams P and D: the client portal, then every PDF and email, at 10/10)

Status: analyst drafting P's builder brief, code audit of stream D running (every question answered)
Tier: B overall; A per item (money, payments, client scoping `forClient`, auth)
Usage: reviewer (code audit P) claude-opus-5-5/high, skills code-review, security-review (+ its general-purpose helper, opus-5-5/high), 5-h 23 → 33 %; reviewer (live audit P) claude-opus-5-5/high, skills frontend-design listed by the audit but reported as not loaded (plugin load error in the cloud), 5-h 23 → 61 %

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

### From the security stream (S, main session's message 2026-12-12 15:55 IST; [security-10](security-10.md) on `design/site-10`, rows M1 and L2)
- **P-S1 (medium, Tier B; S row M1):** `apps/portal/public/_headers` sends no `X-Frame-Options` (only CSP `frame-ancestors 'none'`), so securityheaders.com likely grades the portal A, not A+. Fix: add `X-Frame-Options: DENY` to the `/*` block; make `scripts/check-spa-headers.mjs` require it for the portal only (admin-10 adds admin, the PC adds web). Confirm on both scanners after the deploy (main session).
- **P-S2 (low, Tier A, client scoping; S row L2, ASVS 8.2.2):** `bound()` in `apps/portal/worker/offer-core.ts:66-71` checks the SQL text for `client_id = ?1` but binds whatever value it is given; every current call passes the session's or the link's client. Fix: `forClient(db, scope, …)` for session routes and a branded scope type for link-token routes. Analyst early check before the review.

### Code audit (reviewer, no browser, 2026-12-12; origin/main e4902fc)
Baseline: `pnpm --filter @techaust/portal test` 46 files, 966 tests passed. Skills: `code-review` (forked; 9 candidates, all verified and kept), `security-review` (its `git diff origin/HEAD` step failed: no `origin/HEAD` in the clone; its checklist applied by hand); `cloudflare:workers-best-practices` not available in the cloud; `frontend-design`, `dataviz` n/a. Overall: the security and scoping core is sound (every route a row, every query bound to the session's client, finance in the row and SQL, tokens only in bodies or the fragment, CSRF and limiters before D1, no personal data in errors or logs). **No critical or high.**

- **P-C1 (medium, Tier A, payments UI):** `routes/invoices.tsx:434-436` (also 88, 94, 105-111, 226-235): `<DocumentScreen>` has no `key`, so `noticeSent`, `payState`, `returned` (`useState(() => takePayReturn(id))`) and `askPayPal` survive a move to another `/invoices/:id`; the shared `alive` ref lets a slow old answer overwrite the new page (PLAUSIBLE race). Scenario: back from Razorpay on debit note Y, open "Against invoice X": X shows "Checking your payment…", polls 60 s, then 07-ZI 13 and hides Pay; a PayPal return sends `GET /invoices/X?c=<Y's checkout>` and spends the `p:pay:` quota. Fix: `key={id}`, read `takePayReturn` in the keyed child, per-effect `alive` (as `components/document/signed-deed.tsx:18-28`).
- **P-C2 (medium, Tier A):** `components/pay/pay-now.tsx:186-194` shows any server `e.message` word for word: "Not found", "Too many requests. Please try again later.", "Check the form and try again" (`worker/context.ts:57-62`), "Request refused" (`worker/csrf.ts:8`), "Something went wrong" (`worker/index.ts:207`). Fix: show the server's words only for the codes `payAnswer` words (`worker/pay.ts:159-179`); map 404 on a link → `INV.linkEnded`, 429 → `PENDING.linkRateLimited(waitText(retryAfterS))`, else `PAY_ZI.unavailable`/`PAY_ZN.unavailable`.
- **P-C3 (medium):** a failed "Show more" on Invoices (`routes/invoices.tsx:452-454, 477-484`) and Proposals (`routes/portal.tsx:108, 121-131`) says nothing (error shown only when no rows). Fix: keep the later page's failure apart (as `usePaged`, `screens/m71/projects.tsx:38-63`) and show the `role="status"` line; better one paging hook (P-C21).
- **P-C4 (medium):** server faults and 429 read "Couldn't reach the portal… Check your connection" on the offer page (`routes/offer.tsx:104-111`) and from `/me` (`session.tsx:24-27` → `Unreachable`, `routes/not-found.tsx:29-38`). Fix: `LoadProblemScreen`/`problemText` on the offer page; in `SessionProvider` "unreachable" only for `code === "network"`, a server answer gets its own state.
- **P-C5 (medium):** Overdue drawn in the warning tone (`screens/invoices.tsx:44`; no `.spill--danger` in `portal.css:2066`); docs/06 §5.5 says Danger and admin uses danger. Fix: `.spill--danger { --tone: var(--color-danger); }`, `overdue: { tone: "danger", Icon: Alert }`.
- **P-C6 (medium):** line units print the stored code ("1 fixed") where the PDF prints words ("1 lump sum"): `screens/invoices.tsx:479`, `components/document/document-paper.tsx:228-229`. Fix: `unitWord` from `@techaust/pdf/copy` (already imported by `copy-invoices.ts:9`); test.
- **P-C7 (medium):** docs/06 §5.4 (2026-10-24): no "All fields are needed unless marked optional." intro on "I've paid" (`components/pay/paid-notice.tsx:116-121`), Profile › Your details (`screens/m71/profile.tsx:133-140`) and New request (`profile.tsx:391, 416-417`); Details is optional for four kinds but never marked. Fix: intro line through the copy files; label by kind (P-CC3).
- **P-C8 (low):** `routes/portal.tsx:61-71` (stale comment), `api.ts:65`, `worker/auth.ts:277-284`: a sign-out answered 429 or 500 after the clear-cookie header shows an error and keeps the shell. Fix: any server answer (not `network`) → `signedOut(COPY.signedOut)`.
- **P-C9 (low):** a 429 reads as `COPY.server` on the invoice link page and the M7.1 screens (`components/load-problem.tsx:10-11`, `lib/m71.ts:31-32, 126-138`, `shared.tsx:35-40`), with no wait time. Fix: 429 → `PENDING.linkRateLimited(waitText(e.retryAfterS))`.
- **P-C10 (low):** `lib/pay.ts:143` `decodeURIComponent` without try/catch, run at module top level (`main.tsx:31`): `/invoices/%E0?pay=return` gives a blank page. Fix: try/catch, ignore; test.
- **P-C11 (low):** signed-in invoice page: a PDF or receipt 404 says "This link no longer works" (`lib/invoices.ts:156`, `routes/invoices.tsx:329, 344`). Fix: pass `link` to `pdfFailure` (P-CC5).
- **P-C12 (low):** every 400 on a new request reads "details missing" (`lib/m71.ts:130`; `worker/requests.ts:88` uses `json`, not `jsonFields`), so `details_invalid` (control characters) is mis-worded. Fix: `jsonFields(clientRequest)` and word a refused `details` apart, else `COPY.server`.
- **P-C13 (low, Tier A, RA-10):** a PDF view is written before R2 is read (`worker/doc-token.ts:275-302`, `worker/invoices.ts:199-216`, `worker/invoice-summary.ts:98`), so a missing object still sets `viewed_at` and blocks a void the client never received. Fix: `head` the object (or `servedObject`) before the view batch; write the view only when it exists.
- **P-C14 (low, Tier A, PLAUSIBLE):** opening `/i#t=…` posts `/t/document` at once (`routes/invoices.tsx:226-235` → `worker/doc-token.ts:198-200`), so a mail scanner that runs links records a view (RA-10 void block) and a `doc_token.use` audit row as the contact. Fails safe for tax. **Decision for the lead or owner:** keep (record in 13) or ask for one "Open invoice" press first, as the sign-in callback does.
- **P-C15 (low):** Escape closes the Pay, "I've paid" and New request dialogs while their request is in flight (`pay-now.tsx:80`, `paid-notice.tsx:36`, `profile.tsx:303`; `Modal`'s `busy`, `components/dialog.tsx:44-47`, never passed). Fix: pass `busy`.
- **P-C16 (low, PLAUSIBLE):** after a successful dialog, focus returns to the opener, not the success line (`dialog.tsx:33-36`; `profile.tsx:307-312`; `screens/invoices.tsx:444-447`). Fix: skip `opener.focus()` when focus was moved outside the dialog on purpose.
- **P-C17 (low):** stale answers can overwrite a newer page: `screens/m71/projects.tsx:157-168` (no guard), `routes/offer.tsx:66-100` (the P-C1 ref pattern). Fix: per-effect flag or `AbortController` (`send()` in `api.ts:52-60` has no `signal`).
- **P-C18 (low):** `api.ts:66-67` reads a 200 that isn't JSON as `{}` (captive portal → Home throws). Fix: as admin's `answerError`: throw `RequestError(status, "server", "")`.
- **P-C19 (low):** a malformed new `#t=` in the same tab opens the tab's stored token instead of "link ended" (`lib/invoices.ts:121-136`, `lib/offers.ts:103-122`). Fix: a present but malformed fragment clears the stored token and returns null.
- **P-C20 (low, design):** a session that ends mid-task always lands on Home after the new sign-in (`session.tsx:31-39`, `routes/callback.tsx:32`). Fix: remember the same-origin path (never a token) in `sessionStorage` and return to it.
- **P-C21 (low):** duplicates: `problemText` = `plainProblem` (`components/load-problem.tsx:10`, `lib/m71.ts:31`); `offerHref` twice (`routes/portal.tsx:31`, `screens/m71/home.tsx:34`); three money formatters (`lib/invoices.ts:11`, `lib/pay.ts:38`, `lib/m71.ts:153`); five paging implementations; `DETAILS_REQUIRED`, `KINDS` and labels repeat core's `DETAILS_REQUIRED_KINDS`, `DSR_REQUEST_KINDS`, `REQUEST_KIND_LABELS` (`lib/m71.ts:141-146`, `screens/m71/profile.tsx:31-40`). Dead: `inr` (`lib/pay.ts:36`), `isRazorpayUrl` (`lib/pay.ts:88`, test only), type `InvoiceSource` (`screens/invoices.tsx:151`), copy `COPY.home.later`, `laterTitle`, `sessionTitle` (`copy.ts:67-70`), `WORDS.comingSoon` (`copy-documents.ts:21`), `N.soon.invoices`, `N.soon.profile` (`copy-documents.ts:88, 90`), `INV.showMore`, `INV.back`, `INV.pdf.validUntil`, `INV.pdf.summary`, `INV.pdf.noteTitles`.
- **P-C22 (low):** stale "marked until approved" and old-behaviour comments (`screens/m71/shared.tsx:2, 115`; `profile.tsx:5, 30, 333`; `home.tsx:4-5`; `projects.tsx:4`; `receipts.tsx:4`; `copy-invoices.ts:66-68`; `screens/invoices.tsx:3`; `routes/portal.tsx:64`).
- **P-C23 (low):** `aria-label="Portal"` hard-coded on both navs (`components/shell/portal-shell.tsx:54`, `account-menu.tsx:208`) (P-CC7).

**Copy for the owner (to 07-ZX):** P-CC1 Home "Invoices to pay" button "Pay now" also on USD and bank-transfer-only rows (`screens/m71/home.tsx:210`) → "View and pay"; P-CC2 the request-sent notice promises "within 30 days" while 07-ZR C1/RB-47 can be earlier (`copy-zp.ts:121`) → "Request sent. We'll reply by email by {date}."; P-CC3 intro "All fields are needed unless marked optional." and "Details (optional)"; P-CC4 the Pay dialog's server texts → existing approved lines (no new line); P-CC5 signed-in missing PDF → "This PDF isn't available right now. Reload the page, or ask us at contact@techaust.com."; P-CC6 pay-return h1 "Invoices" (`routes/pay-return.tsx:124`) → "Your payment"; P-CC7 nav name "Portal" → "Portal sections"; P-CC8 an offer PDF/certificate 404 "There's nothing at this address." (`lib/offers.ts:66`) → "This document is no longer available. Ask us at contact@techaust.com if you need it."; P-CC9, P-CC10 existing lines (no new line). No US spelling, "&" or banned phrase found.

**Missing tests:** (1) `DocumentScreen` starts clean per document, old answers never win (P-C1, P-C17); (2) the Pay dialog's error mapping (P-C2); (3) a failed "Show more" message (P-C3); (4) a 5xx says "our side" (P-C4); (5) unit words match `unitWord` (P-C6); (6) sign-out on 429/500 (P-C8); (7) 429 wording with wait time (P-C9); (8) malformed percent-escape (P-C10); (9) `pdfFailure` signed in (P-C11); (10) control characters in request details (P-C12); (11) a missing R2 object leaves `viewed_at` NULL (P-C13); (12) `Modal busy` blocks Escape (P-C15); (13) non-JSON 200 (P-C18); (14) malformed `#t=` (P-C19).

### From the code and content stream (Q, main session's message 2026-12-12 16:05 IST)
- **P-Q1 (low):** Biome `noDescendingSpecificity` × 4: `apps/portal/src/portal.css:2800`, `screens/m71/m71.css:319, 369, 620`.
- **P-Q2 (low):** a dead export `_setReturned` in `apps/portal/src/lib/pay.ts:178`.
- **P-Q3 (low, optional):** the copy-gate boilerplate in `apps/portal/src/copy-*.ts` (every switch is on).
- **P-Q4 (low, held):** hand-written IST "today" helpers in `apps/portal/src/lib/invoices.ts:30` and `src/lib/pay.ts:417` (and `apps/jobs/src/signin-unfinished.ts:23`): left until the PC's `istIsoDay` in `@techaust/core/dates` is on main (the main session says when).
- **D-Q1 (low):** Biome `noNonNullAssertion` × 10 in `packages/pdf/test/{envelope,render,variants}.test.ts`.
- **D-Q2 (low):** a dead export `shortIstDate` in `packages/pdf/src/format.ts:14`.
- **D-Q3 (low):** hand-written capped body readers in `apps/jobs/src/hooks/shared.ts:49` and `apps/jobs/src/usage.ts:49`: use `@techaust/core/body`.

### New item for stream D (owner's decision 2026-12-12, main session's message 16:15 IST)
- **D-N1 (Tier B, staff auth email):** the "password changed" staff alert. Admin-10's run file proposes `alert.2fa_change` with `summary.change = "password_changed"` (no new audit action). That needs no core change: the change list lives only in `apps/jobs/src/staff-alerts.ts` (`CHANGES`), `packages/email/src/templates.ts` (`TwoFaChange`, `staffTwoFaChange`, subject "Security change on your account") and admin's own `worker/alerts.ts`. Portal-10 adds the jobs `CHANGES` value, the template branch (ZX-S1, ZX-S2, then the member's existing "Not you?" line or, for an owner, ZX-S3), the fixture and tests. Change name confirmed (main session, 2026-12-12 16:25 IST); ZX-S1–S3 approved.

### Live sweep (reviewer with browser, 2026-12-12; verdict SEND BACK: 3 high)
Ran: 79 routes × 1440/768/375 × light/dark (474 runs: axe, overflow, text < 12 px, targets < 44 px, clipping, h1, title, console), 320 px on every route with axe, text spacing 1.4.12 at 375/1440 and a spill detector at 320/640/375/768/1440, forced colours on 15 screens, 1920 on 10, a Tab pass on 13, Escape/focus return on 6 menus and dialogs, 20 interactive states, 13 form refusal/success paths, the real local path (`portal:sample` → `portal:link` → callback → every section empty → 404 → account → sign out), offline/500/expired/slow by interception, sign-in sent/429/500 by stubbing. Scripts and JSON results: `.logs/portal-10-audit/`; 907 screenshots: `.logs/shots/portal-10-audit/` (crops in `crops/`). **Skills:** `frontend-design` did not load in the cloud session ("plugin did not load: load error"; docs/06 applied by hand); the Playwright MCP browser can't run here (its `chrome-for-testing` build isn't installed), so every check ran as scripts on Playwright 1.64.1 + `@axe-core/playwright`.

**Passed:** axe 0 violations on every screen, width and theme (incl. 320 and 20 open states); no horizontal scroll 320–1920; no text < 12 px, no non-inline target < 44 px; one h1 per screen; no console errors except the expected `/me` 401 and the blocked Turnstile host; skip link first, visible focus, logical order; dialogs: no traps, Escape returns focus; reduced motion honoured.

- **P-V1 (high, WCAG 2.4.3):** focus drops to `<body>` after any button that becomes `disabled` while busy: Download PDF (`screens/invoices.tsx:354, 418`; `/receipts`), file download (`screens/m71/shared.tsx:70`), the acceptance certificate (`components/document/document-paper.tsx:430`), `components/document/signed-deed.tsx`, profile Save (`screens/m71/profile.tsx:199`), sign-in submit after 429/500 (`routes/sign-in.tsx`). All widths and themes. Shots `state-pdf-pending-1440-light.png`, `state-file-gone-1440-light.png`, `form-profile-ok-375.png`, `signin-429-375-dark.png`. Fix: `aria-disabled="true"` + a busy guard (one shared busy-button helper), styled like `.btn:disabled` (`app.css:426`); after Save keep focus or move it to "Saved.".
- **P-V2 (high, 1.4.10 and 1.4.12):** offer cards (Home "Awaiting your decision", `/proposals`): at 320 px the number overlaps the version (+33–36 px) and the total spills +19 px into "Valid until"; with text spacing the same at 375 and 768 (`.dcard__facts` `repeat(2, minmax(0,1fr))`, `portal.css:734-741`; `dd.nowrap`, `screens/home.tsx:36-50`). Offer paper (`/proposals/*`, `/o`): with text spacing at 375 the number overlaps the version and "Valid until … (IS" is cut at the edge; +4 px even at 1440 (`.facts`, `portal.css:1172`; `document-paper.tsx:155-171`). Crops `w320-home-offer-overlap.png`, `w320-proposals-total.png`, `ts375-prop-valid.png`, `ts768-home-card.png`. Fix: numbers break after "/" (`<wbr>` or `overflow-wrap: anywhere`), fact grids one column under ~22 rem, money `min-width: 0`; 320 px and text-spacing assertions in `e2e/portal.spec.ts`.
- **P-V3 (high, brand and a11y):** forced colours in a light theme: the ink band becomes white but the lockup is always the on-dark file (`components/shell/portal-shell.tsx:33-38`, `TokenShell` `:139`), so the wordmark nearly vanishes. Shot `fc-inv-overdue-1440-light.png`. Fix: `<picture><source media="(forced-colors: active) and (prefers-color-scheme: light)">` with the colour lockup, or `forced-color-adjust: none` on `.pbar` with system colours.
- **P-V4 (medium, POR-05/07-U):** units print the stored code (`document-paper.tsx:228-229`, `screens/invoices.tsx:479`) = P-C6.
- **P-V5 (medium, docs/06 §5.5):** Overdue warning tone with a circle icon = P-C5 (use alert-triangle).
- **P-V6 (medium, 2.4.2/2.4.6):** every `/pay/return` outcome and the ended `/i`, `/o` pages are titled "Invoices" or "Proposals and estimates" (h1 and `<title>`). Fix: one per outcome (`routes/pay-return.tsx`, ended branches in `routes/invoices.tsx`, `routes/offer-link.tsx`); words X-lines.
- **P-V7 (medium):** `/pay/return` 503 says "You can pay another way shown on this page." and expired says "Start again to pay." with no such action on the page (`copy-zn.ts:27, 37`).
- **P-V8 (medium):** a planned project starting in 10 days reads "Started 22 Dec 2026" (`copy-zp.ts:42`; `screens/m71/projects.tsx:134, 228`; `home.tsx:114`). Fix: "Starts {date}" when after today (IST).
- **P-V9 (medium):** Turnstile can't load (blocker, network): the box stays an empty grey block (`app.css:342-357`) and only the submit reveals "Please try it again". Fix: a message and Reload on `data-state="error"`.
- **P-V10 (medium):** `/proposals` "Decided" rows wrap "24 Nov 2026, / 09:54 UTC" even at 1440 and are indented 16 px from their heading (`.drow`, `.drow__status`, `portal.css:838-910`).
- **P-V11 (medium, VERIFY WITH CA/LEGAL which lines belong on screen):** the export invoice screen leaves out the INR equivalent (`totalInrMinor` is in the answer) and the LUT/zero-rated line the PDF prints (`screens/invoices.tsx`). Owner question Q3.
- **P-V12 (medium):** money on the way still reads "Due" with a display-size balance: a PayPal-paid proforma (`/invoices/pp-pro`, beside "Paid by PayPal …; invoice to follow") and a held PayPal payment (`pp-held`); a client may pay twice. Owner question Q4.
- **P-V13 (medium, docs/06 §5.4):** Home's empty states mix ~640 px cards and full-width ones (`real-home-1440-light.png`).
- **P-V14 (medium):** = P-C7 (the intro line missing on the profile form and "I've paid").
- **P-V15 (medium):** "I've paid": the Amount input starts ~18 px right of the others behind a detached "₹"; Amount and Date narrower than Reference and Note (`state-paid-notice-375-light.png`; `components/pay/paid-notice.tsx`).
- **P-V16 (medium, owner question Q2):** the portal has no in-app theme choice (admin has `lib/theme.ts`, `data-theme`); six bare `prefers-color-scheme: dark` rules (`app.css:19`, `portal.css:33, 318`, …) and the footer `<picture media>` (`portal-shell.tsx:111`) would ignore one.
- **P-V17 (medium, Tier A, ADM-PROP-07 "opens the proposal after magic-link sign-in"):** a deep link is lost at sign-in; the callback always goes to `/` (`routes/callback.tsx:33`). Same as P-C20. Fix: remember the validated same-origin path (no token) in `sessionStorage`.
- **P-V18 (medium, polish):** mobile line cards' labels sit 2–3 px above their values; the two link notices centre their icon (others align to the first line); project files: name top-aligned, Download centred; at 375 the supplier line ends with a dangling "·"; the withdrawn notice leaves "it." alone (`text-wrap: pretty`); "Pay by card" and "Pay with PayPal" have no icons; a paid invoice shows "Balance due $0.00" at display size.
- **P-V19 (low):** load-error screens show no request reference (sign-in and callback do): `<Reference id>` in `components/load-problem.tsx`.
- **P-V20 (low):** the pay dialog's legend repeats its title (`copy-zi.ts:9` twice); New request's legend repeats "New request".
- **P-V21 (low):** the invoice lines table's caption is "Description" (`screens/invoices.tsx:458`).
- **P-V22 (low, docs/06 §5.3):** request status pills have no icon (`screens/m71/profile.tsx`).
- **P-V23 (low, docs/06 §5.1):** profile Save stays disabled until something changes, with no reason shown.
- **P-V24 (low):** stale copy lines (= P-C21's dead copy); `soon.projects` is still the Projects empty state (X-lines).

**Not exercised (and how to cover):** (1) Razorpay INR pay dialog and return: no INR sample with `payOnline: true` → add one to `preview/sample-invoices.ts`; (2) many rows, "Show more" and a failed page 2: the sample always answers `next: null` → a `?sample=many` mode; (3) offers expired by date: sample dates are absolute (10 Nov 2026, past) and the list isn't sorted like the server's (`worker/invoices.ts:46`) → relative dates; (4) accept refused and the post-accept confirmation (covered by `e2e/accept.spec.ts`); (5) the real Turnstile widget (network blocks it); (6) hosted gateway pages (by design); (7) in-app theme (none, P-V16); (8) 200 % zoom as a 640 px viewport, not real zoom; (9) a real cookie expiry (simulated 401); (10) `notice_open_limit` and the link-page notice; (11) deed states beyond one signed deed, and an anonymised client.

**Shared packages:** none needed (P-V3 uses existing brand files; `unitWord` is in `packages/pdf`, not fenced). A shared busy-button for admin too would be a `packages/ui` follow-up.

## Audit D (findings)

## Messages from the main session
- 2026-12-12 15:40 IST: the portal's limits are a 200,000-byte ceiling and a 180,000 plan line (owner 2026-11-07, M7.5 L47, no split); the 150,000 in the prompt was out of date, so the follow-up is dropped. A fix that would pass 180,000 stops and asks. USAGE 31 at 2026-12-12T15:40+05:30.
- 2026-12-12 15:55 IST: two security-stream findings in the portal (S rows M1, L2), added as P-S1 and P-S2 under "Audit P". USAGE 33 at 2026-12-12T15:55+05:30.
- 2026-12-12: USAGE 61 at 2026-12-12T15:52+05:30 (the window resets at 16:40 IST).
- 2026-12-12 16:25 IST: Q5 and Q6 answered (see Questions). USAGE about 74 at 2026-12-12T16:25+05:30.
- 2026-12-12 16:15 IST: the owner approved X23 as "Open document" and X24 as written. New stream D item **D-N1**: the staff email for the owner's 2026-12-12 "Change my password" (admin-10 builds the route and writes the audit row and the `staff.alert` message); portal-10 adds it to `apps/jobs/src/staff-alerts.ts` and `packages/email`; staff lines ZX-S1–S3 in 07-ZX.
- 2026-12-12 16:05 IST: the owner's answers (Q1–Q4 all A; X1–X22 approved); stream Q's items in the area (P-Q1–P-Q4, D-Q1–D-Q3). USAGE about 70 at 2026-12-12T16:05+05:30.

## Questions for the owner
Asked 2026-12-12. The copy lines are on one page in [07-ZX](../07-content-appendix/ZX-portal-10.md) (X1–X22).

- **Q1 (P-C14): opening an emailed "View & pay" link.** Today the invoice counts as "opened by the client" the moment the link is opened, with no click. Some company email systems open links by themselves to scan them. When that happens, we can no longer void the invoice (only a credit note fixes it), and our audit trail says the client opened it. The sign-in link already avoids this with one "Continue" press.
  - A **(Recommended):** ask for one press of "Open invoice" before the invoice shows (the same as sign-in). One extra click for the client; the record stays true.
  - B: keep it as it is (no extra click; a scanner can mark an invoice opened).
- **Q2 (P-V16): a light/dark switch in the portal.** Admin has one; the portal follows the phone or computer setting only. The project-10 bar tests "the in-app theme over the OS theme".
  - A **(Recommended):** add the same switch as admin (in the account menu: "System", "Light", "Dark"; new words in 07-ZX if you say yes, taken from admin's approved ones).
  - B: no switch; the portal keeps following the device setting.
- **Q3 (P-V11): the export invoice screen.** The PDF of an export invoice prints the amount in rupees and the LUT or zero-rated line; the portal screen shows neither.
  - A **(Recommended):** show both on the screen too, word for word as on the PDF (no new words).
  - B: keep the screen short; they stay on the PDF only.
- **Q4 (P-V12): money on the way.** While an online payment is being checked, or after a proforma is paid online and its tax invoice is still to come, the invoice says "Due" with the full balance in large type.
  - A **(Recommended):** show "Processing" and a quieter "Balance due after we confirm: {amount}" (07-ZX X13).
  - B: keep "Due" (the line beside it already says the payment arrived).

- **Q5 (to the main session, for admin-10; asked 2026-12-12 16:20 IST): the password-change alert's change name.** Admin-10's run file (Q-A1 option 1) proposes `alert.2fa_change` with `summary.change = "password_changed"`. Please confirm it is final. If it is, **no core change is needed**: the change list lives only in admin's `worker/alerts.ts` (`TwoFaChange`), jobs' `staff-alerts.ts` (`CHANGES`) and `packages/email` (`TwoFaChange`, `staffTwoFaChange`). Core's `staffAlertMessage` is only `{kind, auditId}`. Portal-10 adds the jobs and email side. Until both merge, jobs acks an unknown change as "ignored", so the email is dropped but nothing breaks.
- **Q6 (to the main session, under the owner's delegation): staff lines ZX-S1–S3** in 07-ZX. ZX-S3 is a separate owner "Not you?" line for this one email, because the current owner line ("Sign in now…") can't work if someone else changed the owner's password.

**Main session's answers (2026-12-12, 16:25 IST):** Q5: `alert.2fa_change` with `summary.change = "password_changed"` (not a new action: the 0079 retention scrub and its trigger cover only the three existing alert actions; admin-10's run file). Q6: ZX-S1–S3 approved as written by the lead under the owner's delegation for staff-only lines; a member keeps "Not you? Contact the owner immediately."

**Owner's answers (2026-12-12, 16:05 IST, relayed by the main session): every question takes option A, the recommended one.**
- Q1 A: the emailed "View & pay" link needs one press of "Open invoice" before the invoice shows (as sign-in); the label is the new line X23 in 07-ZX ("[Placeholder]" until approved).
- Q2 A: the theme switch as admin (System, Light, Dark; legend "Theme") in the portal's account menu, with admin's words.
- Q3 A: the export invoice screen shows the INR amount and the LUT or zero-rated line, word for word as on the PDF.
- Q4 A: "Processing" and "Balance due after we confirm: {amount}" (X13).
- 07-ZX X1–X22: all approved as recommended, word for word (X21 and X22 included).
- 2026-12-12, 16:15 IST: X23 "Open document" (owner chose the alternative); X24 approved as written.

## Builder report

## Designer report

## Review

## Integration notes

## Lead decisions (for 13)

## Proposed CLAUDE.md text

## Follow-ups (for 12)
- **Cloud browser tools:** in this cloud session the Playwright MCP server can't start a browser (its `chrome-for-testing` build isn't installed under `/opt/pw-browsers`), and the `frontend-design` plugin fails to load. Browser agents work through Playwright scripts on the repo's 1.64.1 instead. The setup script (`scripts/cloud-setup.sh`) may need the MCP's browser build.
- **A plain local build copies `.dev.vars` into `dist/`** (`check-spa-headers.mjs` catches it and fails the build, so it can't ship); measuring locally needs the file moved aside. Known since AU45; a build-side fix (exclude it from the Vite plugin's output) is still open.

## Handover
