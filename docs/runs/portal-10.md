# Run: portal-10 (project-10 streams P and D: the client portal, then every PDF and email, at 10/10)

Status: audit running (stream P: code audit done, 23 findings, no critical or high; live sweep running)
Tier: B overall; A per item (money, payments, client scoping `forClient`, auth)
Usage: reviewer (code audit P) claude-opus-5-5/high, skills code-review, security-review (+ its general-purpose helper, opus-5-5/high), 5-h 23 → 33 %; reviewer (live audit P) claude-opus-5-5/high, skills frontend-design, 5-h 23 → (running)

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

## Audit D (findings)

## Messages from the main session
- 2026-12-12 15:40 IST: the portal's limits are a 200,000-byte ceiling and a 180,000 plan line (owner 2026-11-07, M7.5 L47, no split); the 150,000 in the prompt was out of date, so the follow-up is dropped. A fix that would pass 180,000 stops and asks. USAGE 31 at 2026-12-12T15:40+05:30.
- 2026-12-12 15:55 IST: two security-stream findings in the portal (S rows M1, L2), added as P-S1 and P-S2 under "Audit P". USAGE 33 at 2026-12-12T15:55+05:30.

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
