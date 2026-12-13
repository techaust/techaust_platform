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

## Early check (analyst)

## Review

## Integration notes
