# core-10: the shared-package follow-ups of portal-10 (project-10)

Status: PR open (2026-12-13); review APPROVE, fixes in, main (#236) merged in
Tier: A (sealed receipt data and a proforma's sealed statutory line; the analyst's early check before the review)
Branch: `fix/core-10` from `origin/main` (after #233 and #234). The builder works on `fix/core-10-builder`, made from `origin/fix/core-10` in its own worktree, and pushes only that.
Usage: (2026-12-13, node tools/model-audit.mjs) builder claude-opus-5-5/high (skills cloudflare:workers-best-practices, cloudflare:wrangler); analyst early check claude-opus-5-5/high (same skills); reviewer claude-opus-5-5/high (code-review, security-review, frontend-design:frontend-design); builder fixes claude-opus-5-5/high (cloudflare:workers-best-practices, cloudflare:wrangler)

## Why
- portal-10 (stream P, portal; stream D, PDFs and emails) merged in #233.
- Its fixes needed changes in `packages/core` and `packages/db`, which were fenced to this PC. Its requests 1–3 are on main; requests 4–10 are not.
- Its run file is `docs/runs/portal-10.md` on main: "Requests to the main session" (line ~377) and the review lines R-D2, R-D6 and R-D9.
- Every client line named below is approved by the owner in `docs/07-content-appendix/ZX-portal-10.md` (X1–X56, all approved 2026-12-12).

## What to build (each with tests)
1. **X34, refund email button.**
   - `packages/core/src/copy-zq.ts` `REFUND_EMAIL_COPY` gains `buttonList: "View invoices"`, used when the refund email opens the invoices list.
   - "View invoice" is unchanged when the email opens one invoice.
   - `apps/jobs/src/refund-notify.ts` (about lines 150–160) picks `buttonList` when the link is the list.
2. **D-V13, receipt numbers on statement lines.**
   - In `packages/db/src/reports.ts` `statementSource`, receipt lines carry the receipt number (TH/RCT/…) beside the document or bank reference, so a client can match a line to the receipt PDF.
   - Map it in `packages/pdf/src/statement-view.ts`, in core `statement.ts` if the line type needs it, and in the admin and portal statement screens where they print the reference.
   - If the statement PDF's content changes, bump `STATEMENT_LAYOUT_ID` (statement-6 → statement-7). The 30-day cache key includes it, so a staging PDF made under statement-6 is not served stale.
   - Keep the union keyset `date|ord` and the rows-read pins unchanged, or justify any change.
3. **X43, the balance on a receipt.**
   - Core `ReceiptOf` (the receipt's sealed data) gains the remaining balance of each invoice the payment is allocated to, as of issue.
   - It is written at `issueReceipt` (`apps/admin/worker/receipt-issue.ts`, invoices Worker) inside the same batch, from the ledger the batch already reads.
   - This needs a new sealed data version (follow the existing naming: the request calls it `receipt-2`). A receipt sealed before it keeps its seal and prints no balance line.
   - Map it in `packages/pdf/src/receipt-view.ts`: the approved line is "Balance remaining on {invoice number}: {amount}", shown only when something is still due on that invoice.
   - Never change what an already-sealed receipt's hash covers.
4. **X36 = R-D2, the client "why you got this" line.**
   - Add `/** The client's display name (07-ZX X36: the "why you got this" line). */ "client_name"` to `packages/core/src/invoice-email.ts` and every other client email data list: receipts, refunds, deeds, offers, requests and the M5.4 document emails.
   - The jobs senders fill it from the client row they already read: `apps/jobs/src/invoice-mail.ts` `documentData`, `receipts.ts`, `refund-notify.ts`, `deed-pdf.ts`, `offers.ts` and the request emails. Add no extra D1 read where the row is already there; if one sender has no client row, add the column to its existing query.
   - `packages/email` already prints X36 when the key is set (`packages/email/src/index.ts:130`).
   - An anonymised client is named "Anonymised client" (core `ANONYMISED_CLIENT`), never its old name.
5. **Small core copy fixes.**
   - Remove the unused `closing` from `packages/core/src/copy-zr.ts`.
   - In `copy-zq.ts` and `copy-zt.ts` the greeting reads "Hi ," when the first name is empty. Use the rule the other emails use ("Hi," with no space and no name; find it with `firstNameOf` / the greeting helper in `@techaust/core/offers`).
6. **R-D6 = X31, the proforma's sealed notice.**
   - `packages/core/src/export-invoice.ts` `PROFORMA_NOTICE` becomes "This is not a tax invoice. A tax invoice will follow once payment is received or the work is delivered." for proformas issued from this change on.
   - Lead decision, 2026-12-13: the owner approved X31 (07-ZX, 2026-12-12). The register already holds the fact (08-C RA-28, with Rule 47: a tax invoice for a service is due within 30 days of the supply, paid or not), so the old line was the incomplete one.
   - Tag the comment `Researched 2026-10-28, s.31 CGST Act, Rules 46 and 47 (08-C RA-28)`. It does not need a professional opinion.
   - Already-issued proformas keep their sealed text. The check before rendering must therefore accept the old notice on a proforma sealed before the change and the new notice after it, never a third text. The check is jobs' statutory-line check (LD33) in `apps/jobs/src/pdf.ts` and `packages/pdf`; the switch is by a marker or version in `header_extras`, not by date guessing.
   - Update `packages/pdf`'s tests and the X31 email if it reads the same constant.

## Rules for this task
- CLAUDE.md applies in full. Note especially:
  - money in minor units, never floats;
  - no migration rebuilds a referenced table;
  - any migration numbers from 0091. Two branches may want that number: admin-10 is in flight and may take 0091 too. Tell the lead before adding one, so the lead can set the order.
  - `PAYMENTS_LIVE_ALLOWED` stays "false";
  - no `[Placeholder` added;
  - no new user-facing words beyond the approved X31, X34, X36 and X43 lines;
  - comments carry the register tags.
- **Files you must not touch:**
  - `apps/admin/src/**` (admin-10 owns the admin screens).
  - `apps/admin/worker/**`, except `receipt-issue.ts` and its tests, plus the statement routes only if item 2 needs them; report any other file you must touch first.
  - `apps/portal/**`, except the statement screen line for item 2.
- Heavy commands go through `bash tools/heavy.sh --log <name> …`, one package suite at a time.
- Commit at least every 20 minutes and at each finished item. Push `fix/core-10-builder`.
- **Tier A:** stop after items 3 and 6 (the sealed-data parts, with their tests) and report for the analyst's early check. Then do 1, 2, 4 and 5.
- **Checks before your final report:**
  - suites for core, db, pdf, email, jobs and admin (worker), plus portal if touched;
  - builds of admin, jobs and portal;
  - regenerate the warm fixtures if a hot route's SQL changed (`node scripts/cpu-probe.mjs --write-fixtures`);
  - `pnpm check`;
  - one `pnpm lint`;
  - report the Worker bytes against the ceilings.
- Append your report under "Builder report" below: what changed, the tests and their counts, anything kept and why.

## Builder report

### Interim note: items 3 and 6, for the early check (builder, 2026-12-13)
Skills loaded: `cloudflare:workers-best-practices` (no Worker config or binding changed; the issue keeps one read batch and one write batch), `cloudflare:wrangler` (no config change, so no `wrangler types` regeneration). Not loaded: `workers-profiling` (no new route or hot SQL; the receipt issue is an RPC, not in the warm fixtures), `frontend-design` (no screens).

**Item 3 (X43, `receipt-2`), done:**
- `packages/core/src/receipts.ts`: `ReceiptOf` is now `ReceiptOfV1 | ReceiptOfV2`; `RECEIPT_LAYOUT_ID` is `receipt-2` (`RECEIPT_LAYOUT_IDS` lists both). `receiptHeaderOf` takes `ReceiptAllocationRead` (the allocation plus `balanceMinor`) and seals `v: 2` with `remaining: {documentId, number, amountMinor}[]`: the printed `appliedTo` lines (the first 50) of a payable type (`PAYABLE_TYPES`: tax invoice, export invoice, debit note) whose balance is above zero, in `appliedTo` order. The balance never enters `appliedTo`. A negative, unsafe or inconsistent balance is `allocation_invalid`. `remainingOf(r)` gives a `receipt-1` (or damaged data) no lines. Older receipts are untouched: their stored object and seal never change.
- `packages/db/src/receipts.ts`: `RECEIPT_ALLOCATIONS_SQL` also selects `d.balance_minor` (the same join; no extra row read; no index change).
- `apps/admin/worker/receipt-issue.ts`: maps `balance_minor` into the header; the rest of the issue is unchanged (read batch, then the issue batch).
- `packages/pdf/src/receipt-view.ts`: `remaining` mapped through `fmt` to the existing X43 line in the layout (`receipt-page-2` already prints it; layout unchanged, no layout id bump). The pdf receipt fixtures pass balance 0, so the pinned page counts don't move (the line has its own layout test and audit case).
- Tests: core `receipts.test.ts` (+4), pdf `receipt-view.test.ts` (+2), new `apps/admin/worker/receipt-issue.test.ts` (3: the sealed balance from a real ledger, a later payment never moving a sealed receipt, credit only), db `refund-statements.test.ts` and core `refunds-early-check.test.ts` callers updated.
- **Kept, for the analyst:** like `appliedTo`, the balance comes from the issue's read batch and the issue INSERT doesn't re-check it, so a payment confirmed on the same invoice in the milliseconds between the read and the write leaves a slightly high sealed balance. A guard (for example a `group_concat` of `id:balance_minor` over the payment's allocations, compared in the INSERT's WHERE) would turn that into a counted `changed` refusal, and 3 refusals leave the payment out of the sweep. I left it unguarded; say if you want the guard.

**Item 6 (R-D6, X31), partly done; blocked on fenced files:**
- `packages/core/src/export-invoice.ts`: `PROFORMA_NOTICE_V1` (the words every proforma has sealed since M5.2; the text never changed, checked in git history), `PROFORMA_NOTICE_V2` (X31's words, tagged `Researched 2026-10-28, s.31 CGST Act, Rules 46 and 47 (08-C RA-28)`), `PROFORMA_NOTICE_VERSION = 2`, `proformaSealBlock()` → `{notice: V2, gstEstimate: true, noticeV: 2}`, and `sealedProformaNotice(block)`, the one rule: V1's words with no marker, V2's words with `noticeV: 2`, else null. `InvoiceSnapshotInput.proforma` gains `noticeV?: 2`.
- `packages/pdf/src/invoice-envelope.ts`: a present `noticeV` must be the literal 2, or the text is not an envelope. `invoice-integrity.ts` (LD33): a proforma passes only when `sealedProformaNotice` allows its sealed words **and** the page prints them as one text node. A third text is refused even when printed. The jobs `invoicePlan` gets this through `missingStatutoryLine` (`statutory_notice`).
- Tests: new `packages/pdf/test/proforma-notice.test.ts` (6), core `invoice-types.test.ts` (+1), jobs `pdf-invoice-types.test.ts` (+2: a V2 proforma renders; V2 without the marker, V1 with it and a third text are refused before Browser Run). The seeds gained an option (`proformaNotice`, `noticeV2`).
- **Blocked: `PROFORMA_NOTICE` still equals V1**, because new proformas are sealed by `apps/admin/worker/invoice-model.ts:949` (`out.proforma = { notice: PROFORMA_NOTICE, gstEstimate: true }`), which the brief fences. Flipping the constant without that file would seal V2's words with no marker, and LD33 would then refuse every new proforma. The switch needs the lead's yes for these files:
  1. `apps/admin/worker/invoice-model.ts:949` → `out.proforma = proformaSealBlock();` and `PROFORMA_NOTICE` → `PROFORMA_NOTICE_V2` in core (the draft view in `invoice-view.ts:504` then shows V2 with no edit);
  2. `apps/admin/worker/test-invoice-types.ts:43` and `invoice-types.test.ts` (the seal assertions of new proformas: V2 plus the marker; the "sealed before" cases keep V1);
  3. `apps/admin/worker/warm-fixtures/invoices-rpc.ts:93` (regenerated by `cpu-probe --write-fixtures`, since the hot route's sealed text changes);
  4. admin-10's `apps/admin/src/lib/invoice-types.ts:36` (a hard-coded `proformaNotice` with V1's words) and `invoice-types.test.ts:443` (asserts V1 in `PROFORMA_NOTICE`). That test fails as soon as the constant flips;
  5. the portal: `apps/portal/src/copy-invoices.ts:52` and `screens/invoices.tsx:298` print the **live** `PROFORMA_NOTICE` on every proforma, not the sealed one. After the flip, an old proforma would show V2 on screen while its PDF says V1. The fix is to read the sealed notice in `apps/portal/worker/invoice-summary.ts` (`sealedProformaNotice` over `header_extras`) and show that (a portal worker and screen change; fenced).
- No migration was needed for either item.

**Commands and results (interim):** `pnpm --filter @techaust/core test` 2,770 passed (coverage: statements 98.09 %, lines 98.47 %); `@techaust/pdf` 464 passed; `@techaust/db` 1,150 passed; `@techaust/jobs` 849 passed; `@techaust/admin` 5,488 passed (204 files); typecheck of core, db, pdf, jobs, admin and portal: no errors; `biome check` on every changed file: clean. Each ran through `tools/heavy.sh`, one at a time. Not run yet: the builds, `pnpm check`, the full `pnpm lint` and the Worker bytes. Those are for the final report.

### Final report (builder, 2026-12-13)
Skills: as in the interim note (`cloudflare:workers-best-practices`: one read batch and one write batch per send, no new binding; `cloudflare:wrangler`: no config change). `workers-profiling` not loaded (no new route; the changed SQL adds one join or one primary-key seek to existing reads), `frontend-design` not loaded (no screens).

**Early-check changes (lead decisions 2026-12-13), done:**
- **Item 3, option (b):** `receiptIssueStatements` binds `?14`, the JSON list `[documentId, balanceMinor, heldMinor]` of every document the read saw (balance 0 included; `receiptLedgerReadOf` in `packages/db/src/receipts.ts`). The INSERT's WHERE refuses unless the payment's count of distinct documents equals the list's length and every listed document still has that balance and that holding (`IS NOT`, a missing document refuses too). A refusal is the existing `changed` path: no row, no number burnt, one `receipt_failures` count. `apps/admin/worker/receipt-issue.ts` passes the list. Tests: db `refund-statements.test.ts` (a ledger moved between read and batch refuses; a fresh read issues), admin `receipt-issue.test.ts` (a second payment confirmed between the read and the write: `{result: "not_eligible", why: "changed"}`, no `rct_` row, the counter unchanged, `receipt_failures` 1; the next issue seals the new balance). The core free-money guard's allow-list for `packages/db/src/receipts.ts` goes from 1 to 2, with the reason given.
- **L1:** core `isReceiptOfVersion` (only `(1, receipt-1)`, or `(2, receipt-2)` with an array `remaining`). Jobs `receiptPlan` refuses anything else as `receipt_seal`. Tests: core (+1) and jobs (six bad shapes refused, a good `receipt-2` printed).
- **L2:** a literal `receipt-1` object and its seal `ddccc2cd…b7c8`, computed with main's `canonicalJson` + SHA-256, pinned in `apps/jobs/test/receipts-refunds.test.ts`. The seed renders, prints its Applied-to number and prints no balance line. The jobs seeds now use that object (the old minimal seed would now be refused).
- **Item 6, H1:** `PROFORMA_NOTICE` is `proformaSealBlock().notice` (V2). Admin SPA: `INVT_COPY.proformaNotice` (dead) deleted, and `invoice-types.test.ts:443` expects V2's sentence. Nothing else in `apps/admin/src` was touched.
- **L4:** `invoice-view.ts` shows `sealedProformaNotice(sealed.proforma) ?? sealed.proforma?.notice` on an issued proforma; a draft still shows `PROFORMA_NOTICE`.
- **M1:** the RA-28 row of 08-C gains the line, word for word.
- **M2:** the portal summary reads the notice from the `header_extras` it already selects (`proformaNoticeOfHeaderExtras` → `sealedProformaNotice`). The screen prints it only when non-null and hides it when withdrawn. The portal's warm routes (health, magic verify, me, home, invoices list) don't include the invoice detail, so its fixtures are unchanged.
- **M3:** core `sealedProformaNotice(proformaSealBlock()) === PROFORMA_NOTICE`. An admin worker test issues a proforma through the route: the stored `header_extras.proforma` passes `sealedProformaNotice` as V2, and `sealCheck` (`invoiceSealOf` over the stored parts) matches `snapshot_sha256`.
- **M4:** `PROFORMA_V2_SPECS` (INR and USD, V2 + markers) in `packages/pdf/test/fixtures/invoice-layout.ts`, pinned at 1 page each in `visual/page-count.spec.ts` and added to `layout-audit.spec.ts` (`proforma-inr-notice-v2`, `proforma-usd-notice-v2`, 1 page each). **Not run locally:** this PC has no Chromium for Playwright (`ms-playwright` holds only webkit), and installing a browser is the owner's call. CI runs the page-count spec after its browser setup. The two new pins are the base proforma's 1 page; V2's sentence is about 20 characters longer than V1's.
- **L3:** the email sentence equals the second sentence of `PROFORMA_NOTICE_V2` (email `m54.test.ts`, both a payment request with money owed and a settled one). In admin, `invoice-types.test.ts` reads `apps/admin/src/lib/invoice-send.ts` read-only (`?raw`) and finds the same sentence.

**Item 1 (X34), done:** `REFUND_EMAIL_COPY.buttonList: "View invoices"`. `refund-notify` sends `button`, which is "View invoices" when the link is the list and "View invoice" for one invoice. The template prints only those two. Tests: jobs `m72-jobs.test.ts` (+1), email `m72-templates.test.ts` (+1).

**Item 2 (D-V13), done:**
- `statementSource`'s page and entries forms add `receipt`: the receipt's number for a payment line, while the receipt is issued and not void. It is one primary-key seek from `payments.receipt_document_id`.
  - TDS lines, invoices, refunds and payments with no receipt yet read NULL.
  - The balance, totals and count forms are unchanged.
  - The keyset `(sk, id)` and `date|ord` are unchanged.
  - Rows read rise by at most one per receipt line on a page (≤ 50), only on the page and PDF reads. No admin warm fixture holds the statement SQL, and `reports-stress` pins no statement route.
- Core `StatementRow.receiptNumber`. Admin `statements.ts` returns `receiptNumber`, and jobs `statement-pdf.ts` maps it.
- `statement-view.ts` keeps it on receipt lines only, and `STATEMENT_LAYOUT_ID` is `statement-7`.
- The layout's Document column prints the receipt number, then the reference on its own line under it (`stm-doc-ref`, styled as `stm-in-credit`). No new words.
- Tests: db (+1, AU45 expectation gains `receipt: null`), pdf `statement.test.ts` (+1, layout id pin) and `statement-layout.test.ts` (+3), jobs `statement-b.test.ts` (+1, the rendered cell), admin `reports.test.ts` (the route returns it once the receipt exists).
- **Not done (fenced):** the admin statement screen (`apps/admin/src`, admin-10's) doesn't print `receiptNumber` yet; the API returns it. The portal has no statement screen. The layout audit's statement cases still have no receipt numbers. A designer pass with Chromium should add one and pin its page count.

**Item 4 (X36 = R-D2), done:**
- `client_name` is in core `DOCUMENT_KEYS` (all five document emails), with the brief's doc comment. It is also in `RECEIPT_SENT_KEYS`, `REFUND_SENT_KEYS`, `REFUND_REVERSED_KEYS`, `DEED_SIGNED_KEYS` and `REQUEST_RECEIVED_KEYS`.
- Offers fill it on `offer.sent` and on `offer.accepted.client` only; the staff copy of the acceptance carries none.
- Jobs: `clientNameText` (`apps/jobs/src/client-name.ts`) maps an anonymised client to `ANONYMISED_CLIENT`; no name gives "", so no line.
- Senders, with no extra D1 call:
  - `invoice-send.ts`, `receipts.ts`, `refund-notify.ts` and `portal-alerts.ts` read the client row they already join;
  - `reminders.ts`, `offers.ts` (send and acceptance) and `deed-pdf.ts` gain a `LEFT JOIN clients` in their existing statement (the deed's EXISTS became that join).
- Warm samples carry it.
- Tests: email `all-templates.test.ts` (+1: every list holds it and is a client template) and `deeds.test.ts`; jobs `client-name.test.ts` (new, 2), plus value assertions in `invoice-send`, `reminders`, `receipts-refunds`, `m72-jobs`, `audit-money-jobs`, `deed-pdf`, `offers` and `m74-dp`; core `billing-messages.test.ts` key pin.

**Item 5, done:** `greetingOf` in `copy-zq.ts` ("Hi {first}," or "Hi,"; the rule of `hi` in `@techaust/email`) is used by the refund, unfinished sign-in and refund-came-back bodies. `REQUEST_RECEIVED_COPY.closing` is removed (unused since 07-ZX X35). Test: core `copy-greeting.test.ts` (new, 3).

**Files changed since the interim note:**
- `packages/core/src/`: `receipts.ts`, `export-invoice.ts`, `statement.ts`, `invoice-email.ts`, `copy-zq.ts`, `copy-zr.ts`, `copy-zt.ts`.
- `packages/db/src/`: `receipts.ts`, `reports.ts`.
- `packages/pdf/src/`: `statement-view.ts`, `layout/statement.ts`.
- `packages/email/src/`: `deeds.ts`, `notifications.ts`, `receipts.ts`, `requests.ts`.
- `apps/jobs/src/`: `receipts.ts`, `client-name.ts` (new), `invoice-mail.ts`, `invoice-send.ts`, `reminders.ts`, `refund-notify.ts`, `deed-pdf.ts`, `offers.ts`, `portal-alerts.ts`, `statement-pdf.ts`, `warm.ts`.
- `apps/admin/worker/`: `receipt-issue.ts`, `invoice-view.ts`, `statements.ts`.
- `apps/admin/src/lib/`: `invoice-types.ts` (the dead key only), `invoice-types.test.ts` (line 443 only).
- `docs/08-research-appendix/C-research-register.md` (RA-28).
- Tests and fixtures as listed per item.
- No migration.

**Final commands and results** (each through `tools/heavy.sh`, one at a time):

| Check | Result |
|---|---|
| `pnpm --filter @techaust/core test` | 2,775 passed (138 files), coverage gate met |
| `@techaust/db` | 1,152 passed (66 files) |
| `@techaust/pdf` | 468 passed (29 files) |
| `@techaust/email` | 238 passed (18 files) |
| `@techaust/jobs` | 855 passed (56 files) |
| `@techaust/admin` (worker and SPA tests) | 5,491 passed (204 files), its warm-route tests included |
| `@techaust/portal` | 1,076 passed, 2 failed; see below |
| `pnpm --filter @techaust/admin build` | admin 123,612 / 150,000 bytes, 31.0 ms; adminApi 574,444 / 800,000, 74.7 ms; adminFinance 440,732 / 800,000, 70.8 ms; adminInvoices 584,474 / 800,000, 87.1 ms. The SPA first-visit note (339,884 gzipped) is admin-10's dated allowance. |
| `pnpm --filter @techaust/jobs build` | 921,477 / 1,000,000 bytes, 79.2 ms |
| `pnpm --filter @techaust/portal build` | 169,729 / 200,000 bytes, 25.2 ms |
| `pnpm check` | passes (lint over the whole repository, typecheck of every package, the binding, content, Worker-config, SPA-header, migration and CSS guards). The first two runs failed on a formatting miss in `apps/jobs/src/warm.ts` and on the email package's typecheck (the receipt and deed renders built their data by hand; they now `pick` the key lists, and a test fixture gained `client_name`); both are fixed and committed. The repository-wide lint ran inside `pnpm check`; the last run was clean, so it was not run a separate time. |
| Warm fixtures | Only `apps/admin/worker/warm-fixtures/invoices-rpc.ts` was regenerated, for the V2 proforma seal (`f884c287`). After the later SQL changes (the receipt freeze guard, the statement column, the jobs joins) the admin `warm-routes` tests still pass, so no fixture is stale. Jobs and portal have no SQL fixtures for the changed reads. |

**Portal failures:**
- `worker/doc-token.test.ts` was mine (the summary now returns `proformaNotice`). It is fixed in `297dfa31` and passes.
- `src/components/portal-styles.test.ts` ("a loaded stylesheet draws the screen at once") fails the same way on this branch's base `origin/fix/core-10`. I changed neither the test nor `portal-styles.tsx`, `ui.tsx` or React. `main` has since changed that test and `apps/portal/vitest.config.ts`, so it should pass once `main` is taken in. Not fixed here (fenced, not this task's).

**Not verified:**
- The V2 proforma page counts in `visual/page-count.spec.ts` and `layout-audit.spec.ts`: no Chromium on this PC; CI runs the page-count spec.
- The statement's two-line Document cell in a printed PDF: no Chromium. The HTML is pinned by unit tests.

**Open questions and follow-ups for the lead:**
1. The admin statement screen (admin-10's `apps/admin/src`) should print `receiptNumber`, which the route now returns. The admin SPA type `StatementEntry` in `apps/admin/src/api.ts` lacks the field.
2. A designer pass with Chromium should add a statement audit case with receipt numbers and pin its page count.
3. The portal preview (`apps/portal/src/preview/routes.tsx`, M5.4 email samples) doesn't carry `client_name`; it's a dev-only screen, so left alone.
4. No migration was added.

No dev server was started.

## Early check (analyst)

## Review

### Reviewer (2026-12-13, head c0d7f678; Opus 5.5, high)

**Verdict: APPROVE** (no critical or high finding; the visual part is below).

**Skills loaded:** `code-review` (its findings were checked by hand: the deploy window on receipts and the held-0 guard are kept below; the `refund.reversed` button and the staff "Hi ," are kept as pre-existing follow-ups), `security-review` (its run saw an empty diff because the reviewer's worktree was not yet on the branch, so the security pass was done by hand on `git diff origin/main...origin/fix/core-10`: no new route, no new input from a client, no change to auth, sessions or webhooks; the statement's receipt number and the portal's notice are read from rows already bound to the client; nothing found), `frontend-design` (for the visual pass: the notice band, the receipt's balance lines and the statement's Document column against docs/06).

**The early-check decisions (13, 2026-12-13), each checked:**
- **Balance-race guard, option (b):** `packages/db/src/receipts.ts:76-81`: the INSERT's WHERE compares the count of distinct documents, and per document the balance and the payment's net holding, with `?14` (`receiptLedgerReadOf`). A missing document refuses (`d.id IS NULL`). A refusal is the existing `changed` path (no row, no number). Tests: db `refund-statements.test.ts:757`, admin `receipt-issue.test.ts:86`. Done as decided.
- **H1 (the proforma switch in one PR):** `proformaSealBlock()` is sealed by `invoice-model.ts:949`; `PROFORMA_NOTICE` is V2; the dead admin key is gone and `invoice-types.test.ts:443` expects V2; the warm fixture was regenerated. Done.
- **M1:** the RA-28 row has the line (see L5 below for the source column). **M2:** the portal reads the sealed notice (`invoice-summary.ts:455`, `proformaNoticeOfHeaderExtras`) and the screen prints it only when non-null and not withdrawn. **M3:** core and an admin route test prove that the issued block passes `sealedProformaNotice` and that its seal matches `snapshot_sha256`. **M4:** the V2 page-count pins and audit cases are in; CI runs the page-count spec. Done.
- **L1** `isReceiptOfVersion` in `receiptPlan`; **L2** the `receipt-1` object and its seal pinned literally; **L3** the email sentence equals V2's second sentence; **L4** the admin view reads the sealed notice (see L4 below). Done.

**Checks on the brief's list:**
- **Sealed data:** a stored `receipt-1` is read as stored, its hash taken over the stored object; nothing rewrites it. No reader compares a stored receipt with `RECEIPT_LAYOUT_ID` (only `isReceiptOfVersion`). Proformas: every `headerExtrasOf` caller is an issue path; an issued proforma's header is never rebuilt. The layout prints the sealed notice, so both versions render as sealed.
- **Guards:** every new guard is in the freeze WHERE. No route was added or changed.
- **Money:** integers only; `remaining` amounts pass `isSafe`; the core free-money guard covers the new SQL.
- **Client scoping:** the statement's `receipt` is a primary-key seek from a `payments` row already bound to `?1`; the portal summary reads the `header_extras` of a row it already scoped.
- **Anonymised clients:** `clientNameText` gives `ANONYMISED_CLIENT`; every sender passes its anonymised flag (refunds read only clients that are not anonymised, so `false` there is right).
- **D1 budget:** no new statement in any batch; one extra seek per receipt line on the statement page and PDF (at most 50 on a page); the balance, totals and count forms are unchanged.
- **Worker bytes** (the builder's table, against the ceilings): admin front 123,612 / 150,000; API 574,444 / 800,000; finance 440,732 / 800,000; invoices 584,474 / 800,000; jobs 921,477 / 1,000,000; portal 169,729 / 200,000. All under.
- **Tags:** `Researched 2026-10-28, s.31 CGST Act, Rules 46 and 47 (08-C RA-28)` on the V2 notice, the integrity check and the snapshot type.
- **Copy:** only X31, X34, X36 and X43 words; no `[Placeholder` added (the only matches in the diff are the brief's own lines).
- **Limits:** no migration, no workflow, no wrangler config; `PAYMENTS_LIVE_ALLOWED` untouched.
- **Rollback:** an old jobs Worker renders a V2 proforma (it prints the sealed words and checks them), and a new jobs Worker renders V1 proformas and `receipt-1`. An older invoices Worker would seal V1 and `receipt-1` again, which the new jobs Worker accepts. An older portal would show the current constant (V1) on every proforma (on screen only). Safe in either direction, apart from M1.

**Findings**

- **M1 (medium), deploy window, `apps/jobs/src/receipts.ts:196` and the deploy order.** The invoices Worker deploys before jobs (staging and `deploy-prod.yml`). A payment confirmed between the two deploys is sealed as `receipt-2`, but the old jobs consumer renders it without the "Balance remaining on …" lines, stores the PDF write-once and emails it. The client's receipt then lacks the X43 line for good; its data is still sealed correctly. **Fix:** in the integration notes, check for receipts issued during the deploy window (`documents.type = 'receipt'` with `frozen_at` between the two deploy times) and re-render any that are affected. Or ship the jobs side first, which is safe because the new jobs Worker reads both versions. A workflow change isn't needed for so short a window.
- **L1 (low), `packages/db/src/receipts.ts:76-81`.** The guard also compares documents the payment now holds 0 on (released). Their balances move with other payments and notes that don't touch this receipt, so each such move is a counted `changed`, and 3 of them leave the payment out of the sweep with a bell. That needs the race three times, so it is unlikely. **Fix:** compare only documents with `held <> 0`, on both sides (`HAVING held <> 0` in the read, and the same filter in the count).
- **L2 (low, pre-existing, follow-up), `apps/jobs/src/refund-notify.ts:262` and `packages/email/src/notifications.ts`.** `refund.reversed` uses the same link rule (`/invoices` when there is no invoice), but its button still says "View invoice". **Fix:** apply the approved X34 label there too (send `button`, pick `buttonList`).
- **L3 (low, pre-existing, follow-up), `packages/email/src/templates.ts:682, 705, 767`.** The staff new-device, 2FA-change and lockout emails still build "Hi ${first_name}," by hand, so an empty first name gives "Hi ,". **Fix:** use `greetingOf` / `hi`.
- **L4 (low, one-line), `apps/admin/worker/invoice-view.ts:507`.** When `sealedProformaNotice` refuses the block, admin still shows the stored words through `?? sealed.proforma?.notice`. The portal hides the line in that case and jobs refuses the PDF, so staff could see a line the client never does. It only happens on damaged data. **Fix:** drop the fallback (show null), as the portal does.
- **L5 (low, one-line), `docs/08-research-appendix/C-research-register.md:44`.** The RA-28 row now cites Rule 47 in its text, but its Sources column still says "s.31, Rule 46". **Fix:** "s.31; Rules 46, 47".
- **L6 (low, one-line), `apps/admin/src/lib/invoice-types.ts:127-128`.** The doc comment of `proformaNoticeOf` still quotes V1 as the line. **Fix:** say "the notice as sealed (version 1 or 2, by `noticeV`)".
- **L7 (low, one-line), `packages/pdf/src/layout/statement.ts:277`.** `.stm-doc-ref` sits under the comment that describes `.stm-in-credit` (X38). **Fix:** move it above that comment, with its own comment (D-V13).
- **L8 (low, follow-up, already listed by the builder):** the admin statement screen (`apps/admin/src/api.ts` `StatementEntry`) doesn't print `receiptNumber` yet, so staff and client see different Document cells. This is admin-10's.

**Tests run (each through `tools/heavy.sh`, one at a time):** core 2,775 passed (138 files; coverage: statements 98.09 %, lines 98.47 %); db 1,152 (66); pdf 468 (29); email 238 (18); jobs 855 (56); admin 5,491 (204); portal 1,079 (60), with `portal-styles.test.ts` passing now that `main` is merged.
- **`pnpm check`:** passes. The first run failed only on the reviewer's own scratch spec, which was typechecked because it sat in `packages/pdf/visual/__snapshots__` (git-ignored, but inside the package's tsconfig). The second run, without that file, passed everything: lint, typecheck, binding, content, Worker-config, SPA-header, migration (91, none rebuilds a referenced table) and CSS guards.

**Visual review** (local Chrome 159 through playwright-core 1.64.1, `channel: "chrome"`; one browser at a time; every dev server was started and stopped by Playwright's `webServer`; screenshots in `.logs/shots/core-10-review/`, git-ignored):
- **PDF pins:** the repository's own `visual/page-count.spec.ts` and `visual/layout-audit.spec.ts` passed in Chrome, 150 passed and 16 skipped, none failed. That covers what the builder couldn't run: `proforma-v2-inr` and `proforma-v2-usd` at 1 page each in both specs, `receipt-balance-remaining` at 1, and every statement case unchanged (`statement-long-200-entries` at 8).
- **PDFs through the real view functions** (a scratch spec, not committed):
  - **Proformas:** the V1 and V2 proformas each print their own sealed sentence on one line in the notice band at A4. V2 is about 20 characters longer and fits, and the band and the page are unchanged otherwise.
  - **Receipt:** made by `receiptHeaderOf` with a part-paid invoice, a settled invoice and a debit note the payment holds 0 on, then `receiptView`. It is sealed `v: 2` / `receipt-2` and prints one line, "Balance remaining on TH/INV/2627/0007: ₹88,000.00", under "Applied to". The settled invoice and the held-0 note get no line.
  - **Statement (`statement-7`):** the receipt lines print TH/RCT/… with the invoice or bank reference beneath, small and muted. A receipt line without a receipt prints the reference alone, and a TDS line given a receipt number by mistake prints none (the view drops it). The long gateway reference wraps inside the column, and no figure runs into another.
- **Portal invoice page** (dev-only preview `/invoices/{pro-due,pro-old,pro-withdrawn}?sample=on`; the sample API stands in for the worker, whose sealed-notice path is covered by `apps/portal/worker/invoices.test.ts`), at 360, 768 and 1280 px, light and dark:
  - **Words:** the V2 request shows X31's words, the V1 request the old words, and the withdrawn one no notice.
  - **Checks:** text is 16 px; there is no sideways scroll; axe (WCAG 2.0–2.2 A/AA) finds nothing; there are no console errors.
  - **Themes:** the band keeps the docs/06 notice style in both (light ink on the sunk surface, dark ink on the dark surface).
  - **Keyboard** (1280, reduced motion on): Tab runs "All sample screens", skip link, Client portal, account menu, the six tabs, "Bank transfer", "Download PDF", "I've paid", the contact link, then cycles back. Focus is visible everywhere (2 px solid), and there is no trap. Targets are 44 px or more except the inline contact link, which WCAG 2.5.8 exempts and this change didn't touch.
- **Admin invoice view** (the admin e2e global setup on a fresh local D1 with `E2E_SAMPLE=1`; a proforma drafted and issued through the real API with step-up), at 360, 768 and 1280 px, light and dark (`data-theme` checked):
  - **V2, live:** the draft's API answer already carries V2, and the issued proforma seals and returns V2. The "Proforma invoice" panel shows it in its statutory band.
  - **V1:** an issued V1 proforma can no longer be made, so the same page was loaded with the API's answer rewritten to V1's words. The band shows them unchanged. The real V1 path (`invoice-view.ts` over a sealed V1 block) is covered by the admin worker tests.
  - **Checks:** axe finds nothing; there are no console errors and no sideways scroll; the band wraps cleanly at 360 px in both themes.
  - **Band size:** the band's text is 14 px bold. That size comes from the existing `StatutoryBand` (staff screen, docs/06), which this task didn't change.
- **Not seen:** the emails as rendered (X34's button, X36's "why" line, the "Hi," greeting). They are pinned by the email and jobs tests, not looked at in a mail client. A receipt PDF made by the jobs Worker in workerd and Browser Run: Chrome printed the same HTML instead.
- **Clean-up:** every scratch spec was deleted, and no dev server, node or workerd process of this worktree is left. The local D1 and the `.dev.vars` files in the reviewer's worktree are git-ignored and go with the worktree.

**Screenshots** (`.logs/shots/core-10-review/`):
- PDFs: `proforma-v1`, `proforma-v2-inr`, `proforma-v2-usd`, `receipt-v2-remaining` and `statement-7-receipts` (each as .png and .pdf);
- portal: `portal-pro-{due,old,withdrawn}-{light,dark}-{360,768,1280}.png`;
- admin: `admin-proforma-{v2,v1}-{light,dark}-{360,768,1280}.png`;
- reports: `portal-report.json`, `portal-keyboard.json` and `admin-report.json`.

## Fixes after review

Builder (2026-12-13; Opus 5.5, high), branch `fix/core-10-fixes` from `origin/fix/core-10` (5a30d459). The lead's triage: fix findings 2–8; finding 1 (the deploy window, M1) is kept with a reason in the integration notes; finding 9 (L8, the admin statement screen) is a follow-up after admin-10.

**Skills loaded:** `cloudflare:workers-best-practices` (Worker code in jobs and the admin invoices/API Workers: no new binding, no unawaited work, nothing buffered), `cloudflare:wrangler` (no config change; builds only). `frontend-design` and `dataviz` don't apply (no screen, the email change is a label and a greeting, the PDF change is a CSS comment); `code-review` / `security-review` are the reviewer's.

**Findings fixed**
- **Finding 2 (L1, Tier A), `packages/db/src/receipts.ts`.** The freeze-WHERE guard now compares only documents the payment holds a non-zero amount on, on both sides: the read list (`receiptLedgerReadOf` keeps rows with `held <> 0`) and the live count (`count(*)` over `payment_allocations` of `?9` grouped by document `HAVING` net `<> 0`, still through `payment_allocations_payment`). The balance and held comparison per listed document is unchanged. `RECEIPT_ALLOCATIONS_SQL` is unchanged (the header already drops lines held ≤ 0), so no warm fixture moved. Tests:
  - db `refund-statements.test.ts` "core-10 review finding 2": a document the payment released in full (q's withdraw moves its balance 0 → 117,000 between the read and the batch) and a third payment on a never-touched document: the receipt issues as TH/RCT/8612/0001 with one "applied to" line. Checked against the old guard: it fails there (`issue did not freeze`) and passes on the new one. The early-check race test (same invoice; this payment put on another document) still refuses.
  - admin `receipt-issue.test.ts` "review finding 2": a second payment recorded on an unrelated invoice inside the race window: `issued`, `receipt_failures` 0, the sealed balance line unchanged. The existing `changed` race test still passes.
- **Finding 3 (L2), `apps/jobs/src/refund-notify.ts`, `packages/email/src/notifications.ts`.** `refund.reversed` sends `button` (X34 `buttonList` "View invoices" when the link is the invoices list, else 07-ZT's "View invoice"); the template prints "View invoices" only for that exact value, any other or none is "View invoice" (as `refund.sent`). `REFUND_REVERSED_KEYS` gains `button`. Tests: email `m72-templates.test.ts` (label rule, text and HTML); jobs `audit-money-jobs.test.ts` (the invoice case now pins `button: "View invoice"`; a new case where the row names no invoice gives `url …/invoices` and "View invoices". A gateway refund always reaches a document through its checkout, so the test stands in for the SQL's last fallback by nulling `invoice_id` on the real row read; noted in the test).
- **Finding 4 (L3), `packages/email/src/templates.ts`.** `staffNewDevice`, `staffTwoFaChange` (all four bodies) and `staffLockout` use the shared `hi` from `pieces.ts`. Test: `m24b-templates.test.ts` (empty name gives "Hi, …" in all six bodies and never "Hi ,"; the named snapshots are unchanged).
- **Finding 5 (L4), `apps/admin/worker/invoice-view.ts`.** The `?? sealed.proforma?.notice` fallback is gone: a frozen proforma shows `sealedProformaNotice(...)` or null. Test: `invoice-types.test.ts` "review finding 5" (copies of an issued row: a third text, V2 words without the marker and V1 words under the V2 marker show null; V1 and V2 as sealed show their words).
- **Finding 6 (L5), `docs/08-research-appendix/C-research-register.md`.** RA-28's Sources column reads "s.31; Rules 46, 47".
- **Finding 7 (L6), `apps/admin/src/lib/invoice-types.ts`.** Comment only: the line is the notice as sealed (version 1 or 2, by `noticeV`). Nothing else in `apps/admin/src` touched.
- **Finding 8 (L7), `packages/pdf/src/layout/statement.ts`.** `.stm-doc-ref` sits above the X38 comment under its own D-V13 comment. The rules keep their order, so the layout is unchanged: the statement cases of `layout-audit.spec.ts` give the same page counts (short 1, long 200 entries 8, long names 1, refund returned 1, long references 1, in credit 1, ageing 1).

**Commits:** 0ca14b68 (finding 2), f50f9704 (findings 3, 4, 6, 8), d8a0616c (findings 5, 7), and this report.

**Checks (each through `tools/heavy.sh`, one at a time):**
- db 1,153 passed (66 files; was 1,152); email 240 (18; was 238); pdf 468 (29); jobs 856 (56; was 855); admin 5,493 (204; was 5,491). `warm-routes.test.ts` passed, so the warm fixtures were not regenerated.
- PDF specs in local Chrome (a temporary config with `channel: "chrome"`, deleted after; no Chromium is installed for Playwright on this PC): `page-count.spec.ts` 42 passed; `layout-audit.spec.ts -g statement` 15 passed, 1 skipped (the 200-entry sweep, skipped by the spec).
- Builds: admin (front 123,612 / 150,000; API 574,444 / 800,000; finance 440,732 / 800,000; invoices 584,607 / 800,000) and jobs (921,590 / 1,000,000). Startup within 200 ms everywhere.
- `pnpm check` passed (lint, typecheck, guards; migrations 91, none rebuilds). `pnpm lint` (once): 0 errors, 3 infos in files this task didn't touch (`apps/admin/worker/reports.test.ts`, `apps/web/src/lib/catalogue.ts`).

**Not verified:** the emails in a mail client (pinned by tests only); the jobs Worker's own render in Browser Run.
**Open questions:** none.

## Integration notes

## Integration (lead, 2026-12-13)
- Review triage: finding 1 (medium, the deploy window: a receipt confirmed between the invoices and jobs deploys gets a PDF without the balance lines) **kept**: the window is minutes, the sealed data is right, and payments stay on test keys until L9; at the production deploy the lead re-renders any receipt frozen inside the window. Findings 2–8 fixed (above). Finding 9 (the admin statement screen prints `receiptNumber`) is a follow-up for 12.
- `origin/main` (#236, admin-10) merged in with no conflicts (ce420a22). `pnpm check` ok. Admin suite: 5,780 passed, 3 failed: two 5-second timeouts under load (`documents.test.ts` instalments, `invoice-advance.test.ts` ended session; both pass on a re-run) and core-10's L3 check, which read the old shape of the payment request preview: #236 builds the how-to-pay sentence apart (07-ZX X30), and the preview still ends with V2's second sentence. The check now matches that shape (15005a9b, 83c80f6b); the three files pass (121).
