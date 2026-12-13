# core-10: the shared-package follow-ups of portal-10 (project-10)

Status: brief ready (2026-12-13); builder next
Tier: A (sealed receipt data and a proforma's sealed statutory line; the analyst's early check before the review)
Branch: `fix/core-10` from `origin/main` (after #233 and #234). The builder works on `fix/core-10-builder`, made from `origin/fix/core-10` in its own worktree, and pushes only that.
Usage:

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

## Early check (analyst)

## Review

## Integration notes
