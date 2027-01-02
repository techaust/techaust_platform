# Run: P0-C, realistic sample data for the local database

Status: open
Tier: A (money, tax, ledgers, client scoping)
Usage: every run claude-opus-5-6/high. Analyst (brief draft; early check), builder (Layer 1; Layers 2 and 3; the review's fixes; resumed three times after Wi-Fi drops): cloudflare:workers-best-practices, cloudflare:wrangler. Reviewer: code-review at high, security-review, cloudflare:workers-best-practices. Weekly 9 → 18 % over the whole task (other work on the account included). The model audit flags the builder's resumed run as "no skill loaded": it loaded both on its first run

Step 10 of [redesign-p0](redesign-p0.md), approved by the owner with Phases 0 and 1 on 2027-01-01. Drafted by the analyst, checked and finished by the lead.

## Brief

**Goal.** One command, `pnpm sample:data`, fills the local database and file stores with about 18 months of believable business that follows our own rules: 12 invented clients, 60 leads, 25 projects, 80 documents, their payments and everything around them. Designers, reviewers and the owner judge the redesigned admin, portal and PDFs against it. PRD areas exercised, none changed: ADM-DASH-01, ADM-INV-01/03/08, ADM-PROP-06, JOB-PDF-01.

**Owner questions:** none. The visible "Staging" mark comes in Phase 4, when this data first reaches staging.

### 1. How it works

```
vitest in workerd (fake Date, empty D1 and R2)
  → real routes, queue consumers and RPC functions, step by step through 18 months
  → export.sql + R2 objects in .wrangler/sample-build
  → scripts/drill-verify.mjs loads them into a fresh local D1 (schema, rows, triggers) and checks them
  → R2 objects written beside it
  → folders swapped
```

| Option for moving the clock | Verdict |
|---|---|
| **Worker code in the Vitest pool with `Date` faked** | **Chosen.** Already the house way: `TA_TEST_CLOCK` (`apps/admin/worker/test-setup.ts:12`) and `pinClock` (`apps/admin/worker/test-helpers.ts`). Real routes, so seals, numbers, ledgers and audit rows are the product's own, and no production file gains a clock |
| `packages/db` statement builders with an explicit `now` | Rejected: skips the routes that compute totals, seals and refusals |
| Dev servers over HTTP, as `apps/admin/e2e/sample-data.ts` | Rejected: needs a production hook for the clock |
| Plain SQL | Rejected: not what the product could have produced |

**The trap: two clocks.** Faking `Date` doesn't move SQLite's clock. Column defaults use `unixepoch('subsec')` (`packages/db/src/schema/common.ts:10`), and many real inserts rely on them: `audit_log.at`, `clients`, `contacts`, web leads, draft `documents`, nearly every `notifications` row, `care_invoices`, `acceptance_certificates`. Untreated, all history would be dated today.

**The fix is at export, in one place:**
- Before each clock move, read the database clock (`SELECT CAST(unixepoch('subsec')*1000 AS INTEGER)`) and keep `{real, delta}`.
- The simulated timeline ends at **18:00 IST on the day before the run**, so any time at or after the run's real start is a database-clock value. At export it becomes `value + delta`, using the last entry at or before it.
- Nothing is updated in the live database, so no append-only trigger is fought.
- The run **fails** if any exported integer, any JSON number in a text column or any R2 JSON file still holds a time at or after the real start. That also catches a database-clock value inside a seal.
- The clock only moves forward; a step back throws.
- **During the run** a rule that compares such a column with the Worker's "now" sees a row from the future: an age-based sweep won't pick it up, and a "newest first" list mixes the two clocks. Don't build a step that depends on one. If a step needs a sweep, say so in the report.

**Dates are relative to the run day.** Dashboard tiles, ageing, "this month", care periods and export deadlines are all computed from today, so fixed dates would be stale within weeks. Two helpers: `at(monthsBack, day, "11:00")` for history, so month and FY rules hold, and `ago(days, "11:00")` for the last 30 days. The content is a fixed list with no random choice: two runs on one day give the same clients, numbers and amounts, and only ids differ. Known limit: in a month's first days the "this month" tiles are thin; run it again later.

### 2. Files

| File | What |
|---|---|
| `apps/admin/vitest.sample.config.ts` (new) | `cloudflareTest` on `./wrangler.jsonc`, `include: ["sample/generate.ts"]`. Made-up keys and high rate limits as in `vitest.config.ts`. A second D1 binding `CHECK_DB`. Two Node-side service bindings: `SINK` (writes files into the build folder only) and `RENDER` (HTML to PDF). Long timeouts. No `budgetHooks` |
| `apps/admin/sample/plan.ts` (new) | The data: clients, people, leads, projects, the document schedule, expected counts. Pure |
| `apps/admin/sample/clock.ts` (new) | `goTo`, the journal, and the mapping as a pure function |
| `apps/admin/sample/generate.ts` (new) | Runs the plan, checks it, exports it. Split by area if it passes about 800 lines |
| `scripts/sample-data.mjs` (new) | The command: guard, generate, load, swap, `--back` |
| `apps/web/test/sample-data.test.ts` (new) | Guard and swap tests, beside `staff-cli.test.ts` |
| `apps/admin/worker/sample-plan.test.ts` (new) | Identity, count and clock-mapping tests, in the normal suite |
| `package.json`, `apps/admin/tsconfig.worker.json`, `apps/admin/worker/test-env.d.ts` | The script entry; `sample` in the type check; the new test bindings |
| `docs/runbooks/environments.md` | A short "Sample data" section with click-by-click steps |

**Reuse, don't copy:**
- from `apps/admin/worker/`: `call`, `sendTo`, `withEnv`, `inProcessAdvance` (`test-helpers.ts`), `farSession` (`test-invoices.ts:221`), and the gateway stubs in `test-gateway.ts`, `test-stripe.ts`, `test-paypal.ts`;
- `drawSampleSignature` (`e2e/sample-signature.ts`), `seedStatements` (`@techaust/db`), and `splitStatements`, `loadOrder` and the checks in `scripts/drill-verify.mjs`.

**Leave alone:** `apps/admin/e2e/sample-data.ts` and `scripts/portal-sample.mjs`. Specs depend on their exact rows (`X0001`, `PRJ-X0001`), and `sampleData()` returns early when any invoice exists. Those specs run on the developer's own state (`--back`), not on this set.

### 3. The harness

- **One env for all Workers:** `withEnv(env, {…})` over the admin pool's `DB`, `DOCS` and `FILES`, plus the jobs and portal vars at their **local** values, read from their `wrangler.jsonc`. `ENVIRONMENT` "local", `EMAIL_TRANSPORT` "log", `GATEWAY_TRANSPORT` "stub", `PAYMENTS_LIVE_ALLOWED` "false".
- **Portal and jobs code:** import `apps/portal/worker/index.ts` and `apps/jobs/src/queue.ts` with the `await import("…" as string)` form of `packages/testing/src/budget.ts:19`, typed by hand at the call, so their `Env` stays out of the admin type check. Don't import the portal's `test-helpers.ts`: it also mocks `fetch`. Insert a `client_sessions` row as its `sessionFor` does.
- **Queues:** each producer is an in-memory list. After every step, drain it through `handleQueue(batch, env)` until empty. **A `retry()` fails the run.**
- **RPC in process**, like `inProcessAdvance`: `ADMIN_JOBS` → `draftCarePlan`, `issueCareDraft`, `issueReceipt`; `ADMIN_ADVANCE`, `ADMIN_GATEWAY` and `ADMIN_PAY` likewise.
- **Crons:** call the jobs Worker's `scheduled` handler at the simulated 03:30, 06:00 and 09:00 IST ticks. Start with every day. If the whole run passes 15 minutes, keep only the days that matter: care billing days, the day after an offer lapses, reminder days and the last 45 days.
- **PDFs are real.** Locally the product gives only a page saying "Local stub: not a rendered document" (`apps/jobs/src/browser.ts:14`), which nobody can judge. Leave `PDF_RENDERER` unset and pass `BROWSER: { quickAction }`. It sends the HTML and options to `RENDER`, where `chromium` from the installed `@playwright/test` prints it (pattern: `packages/pdf/scripts/proof.ts`). One browser, one page at a time, closed at the end, also after a failure. Abort every network request the page makes.

### 4. What comes through real code, and what by SQL

| Through real code | By SQL |
|---|---|
| Settings, bank accounts, signature, LUTs, clients, contacts, projects, milestones, notes, files, care plans, time | Staff rows and sessions (`farSession`) |
| Web leads (`processLead` messages), manual leads, stages, conversion | Portal sessions |
| Every proposal, estimate, invoice, note, approval, send, view, accept, decline, void, withdraw, conversion | `stats_daily` `cf.*` usage figures, 30 days |
| Payments, TDS, credit, allocations, receipts, refunds, notices, requests, deeds, advices, extensions, reductions | `read_at` on old bells, if not through the route |
| Gateway payments: a checkout, the stored webhook event, then the finance Worker's own processing of the stub's answer | The webhook event row itself (`eventRow`, as the tests do) |
| Settlements: `fetchSettlements`, the stub's settlement answer replaced through `stub(over)` | |
| Emails: the real consumer with the log transport | One bounced and one failed email, if the SES event code can't be driven simply |

Direct SQL into `documents`, `document_lines`, `payments`, `payment_allocations`, `payment_refunds`, `doc_counters`, `deeds` or `audit_log` is **forbidden**.

**R2.** Envelopes, PDFs, certificates, the signature, proofs and vault files are written by the product code into the pool's R2. The export lists both buckets, writes each object as `r2/<n>.bin`, and records bucket, key and content type in `manifest.json`. The script puts them into the new state with wrangler's `getPlatformProxy` (`remoteBindings: false`, `persist.path` = `<state>/v3`) and a temporary config holding only the two local bucket names.

**Emptied in the export:** `staff_sessions`, `staff_invites`, `staff_recovery_codes`, `staff_known_devices`, `staff_signin_pending`, `client_sessions`, `magic_link_tokens`, `auth_attempts`.

### 5. The data

**Issuer:** the trading name and `POSTAL_ADDRESS` (both already public), the made-up GSTIN `19TESXT0000T1ZT`, "SAMPLE BANK" accounts, a LUT for every FY in the window. Every invoice PDF therefore says SAMPLE BANK.
**Staff:** Owner, Staff, Accountant and Sales, one each, invented names.

**Clients** (the route gives the codes C0001 to C0012)

| # | Name | Who | What it exists to show |
|---|---|---|---|
| 1 | Kolmira Handlooms Private Limited | West Bengal, registered | The full happy path: proposal, project, milestones, invoices (CGST and SGST), receipts, signed deed, Growth care plan |
| 2 | Vastrelle Home Furnishings LLP | Rajasthan, registered | IGST; TDS with and without certificate; a credit note accepted in IMS; credit held; a paused care plan |
| 3 | Shri Jagdambika Ornavella Precision Engineering and Allied Fabrication Works Private Limited | Maharashtra, registered | A long name; a ₹1,24,70,678.50 invoice, part paid, with a long bank reference; the oldest overdue |
| 4 | Dr Ishanvi Tarkapore | Individual, West Bengal, unregistered | Small Razorpay payments, a refund, "I've paid" |
| 5 | Nodirpaar Sweets and Catering, shown as নদীরপাড় মিষ্টান্ন | West Bengal, unregistered | Bengali display and contact names; estimates; a certificate signed in Bengali |
| 6 | Quenlora Logistics Private Limited | Karnataka, registered | Automatic care invoices; hours near and over the limit; reminders |
| 7 | Tervanta Clinics Private Limited | Delhi, registered | Offers only: expired, declined, revised twice; a project on hold and one cancelled |
| 8 | Bramholt and Fenwicke Ltd | United Kingdom, USD | Export under LUT, paid by Stripe; a remittance advice |
| 9 | Larkspindle Robotics Inc. | United States, USD | Large dollars ($148,750.00), SWIFT, part paid, realisation overdue with an extension; a dollar care draft waiting for its rate |
| 10 | Osterwyn Maritime Pty Ltd | Australia, USD | Proforma to tax invoice; a withdrawn proforma; a PayPal "Needs review" item |
| 11 | Zahrivane Trading FZE | United Arab Emirates, USD | The IGST export route; an export credit note, its refund and the bank reduction |
| 12 | Pellucine Studio | Goa, unregistered | New this month from a lead: one draft proposal, otherwise empty screens |

No "(sample)" in client names: it would spoil the lengths being judged. The marks are `example.test` emails, SAMPLE BANK, and `localhost` in the address bar.

**60 leads:** new 12, qualified 14, proposal_sent 8, won 11, lost 15 (every `LOST_REASONS` value at least twice). 45 web, 15 manual. Spread over 18 months, 14 in the last 30 days, a few duplicates, both currencies, some unassigned.

**25 projects:** planned 4, active 10, on_hold 3, completed 6, cancelled 2. Milestones in all four states, some due within 14 days, some late. About 120 time entries over six months, shared and internal notes, 10 vault files.

**80 documents** (receipts come on top, one per confirmed payment)

| Type | Draft | Live states | Ended states | Total |
|---|---|---|---|---|
| Proposal | 2 (1 waiting for discount approval) | sent 2, viewed 3 | accepted 7, rejected 1, expired 1, revised 2 | 18 |
| Estimate | 1 | sent 1, viewed 1 | accepted 2, rejected 1, expired 1, revised 1 | 8 |
| Proforma | 1 | issued 2 (1 with a payment waiting) | converted 4, void 1 (withdrawn) | 8 |
| Tax invoice | 2 (1 waiting for issue approval) | issued 7 (3 not due, 4 overdue, one per ageing bucket), partially_paid 3 | paid 10, partially_credited 1, credited 1, void 1 | 25 |
| Export invoice | 1 | issued 4, partially_paid 1 | paid 5, partially_credited 1 | 12 |
| Credit note | 1 | issued 4 | – | 5 |
| Debit note | 1 | issued 1, partially_paid 1 | paid 1 | 4 |

- 12 of the 25 tax invoices are care invoices (client 1: 7 months, client 6: 3, client 2: 2), so keep care plans short. A fourth rupee plan is cancelled before its first bill.
- **Not made, because the product can't make them:** a stored `pending_approval` status (it is an approvals row, `packages/core/src/documents.ts:208`), a part-paid proforma, and the types `receipt_voucher` and `refund_voucher`.

**Money and the rest**

| Kind | Spread |
|---|---|
| Payments, about 45 | confirmed about 35 (NEFT, RTGS, IMPS, UPI, SWIFT, Razorpay, Stripe, PayPal), pending 3, rejected 1, withdrawn 1, TDS 3; one overpayment held as credit and one used |
| Refunds 3 | succeeded by bank transfer, succeeded through Razorpay, failed |
| Checkouts | paid, expired and cancelled only. **None open, and no refund in flight** |
| Needs review | 3 open of different kinds, 1 resolved |
| Approvals | discount 1, issue 1 and payment 3 pending; several approved; 1 rejected |
| Payment notices 3, client requests 5 | both open and closed |
| Deeds 4 | draft, final, signed, cancelled (one open per project) |
| Reconciliation | 2 settlements, 2 unmatched lines, 2 bank ticks |
| Emails, bells | as the product writes them; older bells read, about 8 unread |

### 6. Identities (the repository is public)

| Item | Rule |
|---|---|
| PAN inside the GSTIN | `TESX` + a letter + `0000` + a letter. The department's FAQ says the digits run from 0001, so `0000` is never issued |
| GSTIN | State code + that PAN + `1Z` + `gstinCheckChar(…)`, so it passes our validator: `19TESXK0000A1Z5`, `08TESXV0000B1ZV`, `27TESXJ0000C1Z5` |
| Emails, websites | `@example.test`, `https://….example` |
| Phones | India `+91 00000 000NN`; USA `+1 … 555-01NN` (reserved for fiction); UK `+44 1632 960NNN` (reserved for drama); other countries blank |
| Bank | Account `SAMPLE…`, IFSC `SAMP0000001`, SWIFT `SAMPINBBXXX`, "SAMPLE BANK" |
| Bank references | Start with `SAMPLE` |
| LUT reference | `AD190000…`: month and year 0000 |
| Gateway ids | Only what the local stub makes |
| Exchange rates | Dated the supply day, source "Other", note "made-up sample rate". Never "FBIL" or "RBI" |
| IP addresses | `203.0.113.x` (documentation range) |

Web searches on 2027-01-01 found no business with any of these names; no company register was checked. **The builder uses these names and adds none.** People are a first name plus a coined surname, listed in the report for the lead. Streets are "… Sample Road" with a real city and PIN area. Proposal text is written for the invented client and claims nothing about TecHaust beyond docs/07.

### 7. The command and its guard

1. **Arguments:** none, or `--back`. `refuseProductionArgs` runs first, then `--staging` is refused with its reason; anything else exits 1 before doing anything. The file contains no remote mode at all.
2. **Dev servers must be stopped:** if 5173, 5174 or 8787 is taken (`isPortFree`), stop with one plain line.
3. Delete `.wrangler/sample-build`, then generate into it.
4. Load with `node scripts/drill-verify.mjs --import … --persist-to .wrangler/sample-build/state`. A failure stops here and **the current state is untouched**.
5. Put the R2 objects, then write a marker file `SAMPLE.json` (run day, counts) in the new state.
6. **Swap by rename:**
   - No marker in the current state: it is the developer's own. Rename it to `.wrangler/state-own`. If `state-own` already exists, **refuse**; never delete either.
   - Marker present: it is an earlier sample. Replace it.
   - No current state at all (a fresh worktree): just move the sample in.
   - A failed rename (Windows keeps open files) puts the old folder back and says so.
7. `--back`: needs the marker and `state-own`. Moves the sample to `.wrangler/state-sample` (replacing an older one) and the own state back.
8. Ends by printing how to sign in: `pnpm invite --email … --role owner`, and `pnpm portal:link --email <contact> --client C0001` for three useful contacts.

A second run rebuilds from nothing, so there is never a half-made state. Each worktree has its own `.wrangler`, so agents don't disturb the owner's copy.

### 8. Legal and tax rules

No new rule. The routes enforce them (08-C RA-02, RA-03, RA-08 to RA-10, RA-17 to RA-22, RA-30, RA-36 to RA-41, RB-01, RB-43), and the schedule must fit them:
- the void happens in the invoice's own month, before any send or view;
- "Discount after sale" only when `reasonInForce` allows that day, otherwise `price_correction`;
- a LUT exists for each FY before its first export, and a dollar document has its own day's rate;
- **if a route refuses a step, change the schedule, never the rule.** Report anything that looks like a product bug; don't fix it here.

### 9. Order of work

**Layer 1, then stop for the early check.** One thin thread through everything: client 1's proposal sent, viewed and accepted in the portal in FY 2025-26, its project, an invoice issued, emailed, paid and receipted, all with real PDFs; one gateway payment; then export, load, swap, `--back`, and both test files for the guard and the clock. **Prove first that the portal and jobs code run in the admin pool; no test does this today. If they don't, stop and report.**
**Layer 2.** The whole plan and every check in section 10, with a commit after each client.
**Layer 3.** The runbook section, the final run, the report.

### 10. Tests and checks

**In the normal suites (CI):**
- Guard: `--staging`, `--production`, `--env staging`, `--remote` and an unknown word each exit 1 with nothing written. The source has no `"--remote"` or `"--env"`.
- Swap, on temporary folders: own state kept; a second run keeps it; own state plus an existing `state-own` refuses; a failing load or rename leaves the current state byte for byte; `--back` with no marker refuses; a fresh worktree works.
- Clock mapping: a value before the run is unchanged; one in each step maps to that step; one exactly on a boundary; a backward move throws.
- Plan: counts are 12, 60, 25 and 80; every GSTIN passes `validateGstin` and has the impossible PAN; every email, phone and website follows section 6; no "&" in client-facing text.

**Inside every generation (any failure writes no usable build):**
- Document counts per type and status equal the plan.
- The export is loaded into `CHECK_DB` in load order, and everything below is checked **there**, on the time-corrected copy:
  - every frozen document's envelope is rebuilt (`envelopeOfBundle`, `invoiceEnvelopeOfBundle`) and matches `snapshot_sha256` and the stored file; receipts and deeds through their own seal checks;
  - every `pdf_sha256` matches its R2 object, and every R2 key a row names exists;
  - no time at or after the real start; no `created_at` later than the same row's `updated_at`; no email address outside `example.test` except the company's own.
- **Every screen has something to show:** the real list and detail routes, on `CHECK_DB` at the end time: each dashboard tile, each report, approvals, payments, notices, review, reconciliation, requests and emails; for clients 1, 3, 8 and 12 each portal page (12 is expected to be mostly empty). Client 1's session can't read client 2's invoice (404).

**By `drill-verify` on the loaded database:** gap-free numbers, ledger equals recompute, triggers, migrations, audit dates.

**Once, by the builder:** generate with the end day set to 2 April 2026, through an environment variable the script never passes on, to prove the schedule survives a year change.

### 11. Commands

```bash
bash tools/heavy.sh --log p0c-sample pnpm sample:data
bash tools/heavy.sh --log p0c-admin pnpm --filter @techaust/admin test
bash tools/heavy.sh --log p0c-web pnpm --filter @techaust/web test
bash tools/heavy.sh --log p0c-check pnpm check
```

Report the run time, peak memory, size on disk and the largest SQL statement.

### 12. Done when

- `pnpm sample:data` succeeds twice in a row in the builder's worktree, and `--back` restores the earlier state.
- `git diff` touches no shipped source of any app or package, no migration and no lockfile.
- The admin and portal open on it, and the builder has read one proposal, one tax invoice, one export invoice, one credit note and one receipt PDF.
- Every command in section 11 passes. Never deploy; touch no hosted service.
- The reviewer opens Today, the invoice editor, a list, a proposal and the portal pay screen on the data.

**Not in this task:** staging; the "Staging" mark; an anonymised client or erased contact (their hash needs the real environment's key); open checkouts; a generator option for other sizes; generation in CI (so a rule change can break it, and the next run fails loudly); moving the older e2e specs to this data.

**Skills:** `cloudflare:workers-best-practices`, `cloudflare:wrangler`.

## For Phase 4 (staging), so it isn't lost

- `export.sql` plus `manifest.json` is the transfer form, and `scripts/drill-split.mjs` makes the remote load order. It needs an **empty** database: the file carries its own structure and price list, and rows can't go in after the triggers, so the reset plan's step 3 changes.
- PDFs embed the portal's address from `PORTAL_URL`, `localhost` here: generate again with staging's value.
- Staging's `EMAIL_ALLOWED_RECIPIENTS` must stay set, or reminders to `example.test` would be tried.
- The sample Owner counts as an active owner in the "last owner" rules.
- The visible "Staging" mark: nothing in the admin or portal names the environment today, only `/api/v1/health`.

## Builder report: Layer 1 (early check)

2027-01-01, branch `fix/p0c-builder`. Skills: `cloudflare:workers-best-practices` (RPC through the real `WorkerEntrypoint` classes, bodies cloned as a queue would) and `cloudflare:wrangler` (the installed 4.177.0's `getPlatformProxy` with `remoteBindings: false`, and no remote mode anywhere).

### What works
- **The proof.** The portal app, the jobs `handleQueue` and the four RPC classes run inside the admin pool on one `env`, with `Date` faked. `new BillingJobs(ctx, e)` and its three siblings work as they are, so no RPC is wired by hand.
- **Client 1's thread, all through routes and consumers:** proposal drafted, sent, viewed and accepted in the portal (January 2026, FY 2025-26), project, proforma paid by bank transfer and turned into its tax invoice, midpoint invoice recorded by Staff and confirmed by the Owner, delivery invoice (May 2026, FY 2026-27) paid by the client through the portal's "Pay now" and the Razorpay stub. 8 documents, 3 receipts among them, 15 emails, 18 stored files.
- **Real PDFs**, one Chromium, no network. I read the proposal, a tax invoice (supplier copy) and a receipt.
- **Export, time correction, load, files, swap, `--back`.** `drill-verify` reports no gap, no ledger difference, 308 of 308 triggers and 91 of 91 migrations.

### Figures
| | |
|---|---|
| Whole command | 43 to 46 s (measured twice with the sampler) |
| Peak memory | 1,267 MB (node 720, workerd 329, Chromium 218); lowest free memory 1,969 MB |
| On disk | state 5.5 MB, build folder 2.6 MB, `export.sql` about 0.44 MB |
| Largest SQL statement | 4,538 bytes |
| Cron probe (temporary code, not committed) | 223 days of three ticks a day after client 1's thread: about 44 s, no retry and no delayed message. 18 months would be about 2 minutes at this size and more with more data |

### Files
New: `apps/admin/vitest.sample.config.ts`, `apps/admin/sample/{clock,plan,generate}.ts`, `apps/admin/worker/sample-plan.test.ts`, `apps/web/test/sample-data.test.ts`, `scripts/sample-data.mjs`. Changed: `package.json` (the script entry), `apps/admin/tsconfig.worker.json`, `apps/admin/worker/test-env.d.ts`. No shipped source, migration, lockfile or workflow.

### Commands
| Command | Result |
|---|---|
| `pnpm sample:data`, over an own state | passed; the parked own state is byte for byte the same |
| `pnpm sample:data` again, then `--back` | passed; the own state is back byte for byte |
| `--back` a second time, `--staging`, `--production`, `--env staging`, `--remote`, `fill` | each exits 1 with one line |
| A database-clock time put into a settings JSON on purpose (temporary) | the run failed naming the column; the current state was unchanged |
| Portal and admin dev servers (port offset 100) on the sample | 6 portal and 8 admin reads answer 200; all 8 PDFs download in both, and each matches `pdf_sha256` |
| `pnpm --filter @techaust/admin typecheck` | passed |
| `pnpm --filter @techaust/web test` | 1,308 passed, 21 skipped |
| `pnpm --filter @techaust/admin test` | **1 failed**, 5,818 passed, in 14.5 minutes. `invoice-notes.test.ts` ("nothing chosen, an amount too small to credit…") passed its 5 s limit while this PC was busy; the file alone passes, 42 of 42. I did not run the whole suite again |

### Where the brief was wrong, and what I did
1. **Not every time after the real start is a database-clock value.** Expiries and reminder days can rightly be later. Columns named `expires_at` and `due_at` are exported as they are; in any other column a time after the export began fails the run. Layer 2 will have to add a few columns by name (`leads.delete_after` is one).
2. **The new state is built in `.wrangler/state-new`, not `.wrangler/sample-build/state`.** In an agent's worktree the longer path passes Windows' 260 characters, and workerd fails with only "internal error".
3. **The crons tick on the IST hour:** 03:30, 06:00 and 09:00 IST, not 06:30 and 09:30.
4. **Draft documents do not use the database clock.** `insertDocument` writes its own times, which is what makes the design work: issue and send take `max(now, updated_at + 1)` as the document's date.
5. **`farSession` does not survive a day:** each request pulls the session's idle end back to 12 hours. Every clock move now sets it far ahead again.
6. **The brief gives the issuer no GSTIN.** I made one by the section 6 rule: `19TESXT0000T1ZT`.

### For the analyst and the lead to decide before Layer 2
- **Leads.** Their `created_at` and `updated_at` come from the database clock, so during a run:
  - `duplicate_of` is never set, because the rule wants `created_at` at or before the submission time. The plan asks for a few duplicates.
  - editing a lead (`PATCH /leads/:id`) on a later day takes `updated_at + 1`, so the edit is exported with the lead's creation time, and nothing fails. Stage moves use the Worker's clock and are not affected.
  - Options: leave both out of the plan, or allow one SQL update that moves a new lead's two times at once (`leads` is not on the forbidden list, but section 1 says nothing is updated in the live database).
  - The same quiet error applies to a later edit of a client, contact, catalogue item or bank account, where it only touches `updated_at`.
- **Daily crons ring a bell every night** ("The clean-up trial report is ready to review."): 222 unread Owner bells in the probe. The plan wants about 8 unread.

### Not verified
- The seals were not rebuilt on the corrected copy, and `CHECK_DB` does not exist yet (both are section 10, Layer 2). What holds today: no JSON in the database or in R2 contains a time after the start, and every PDF matches its hash.
- The screens were not opened in a browser; the API was read through the dev servers.
- The export's own refusals have no committed test; I proved one by hand (above).
- `pnpm check` was not run; it is the task's final check.

### Possible product findings (not touched)
- The nightly "trial report is ready" bell repeats every night while the clean-up runs as a trial. From the code (`RUN_BELL_SQL`, one bell per Owner per run) production does the same; I did not check there.
- Proposal PDF, "Assumptions and exclusions": a wider gap under the first line when the section's title takes two lines.

### People invented, for the lead
Nayan Ostrevar (Owner), Meera Talviken (Staff), Anindita Barovelle and Subhankar Tironde (client 1).

## Early check: Layer 1 (analyst, 8c7432ea): CHANGE

The approach works, the developer's own data is never deleted or overwritten, and the documents are ones the product could have produced. Findings, all accepted by the lead; 1 to 4 come before any new client, 5 to 9 in the same commit or during Layer 2:

| # | Severity | Finding | Fix |
|---|---|---|---|
| 1 | High | One function per client moves the single forward-only clock through its whole history, so a second client can't overlap the first, and crons can't run between steps | Each story is an `async function*` that yields its next time; a small runner always resumes the earliest. The crons are one more story. Every story yields first; ties keep list order; a time not later than now doesn't move the clock. Assert codes C0001 to C0012 |
| 2 | High | A row written in the same millisecond `goTo` reads the clock is dated to the next step. It happened: a certificate download of 9 January 2026 was stored as 10 January | In `goTo`, wait for the database clock to pass the last value read. At export, compare each UUIDv7 id's own time with `at` or `created_at` and fail beyond about a minute |
| 3 | High | The queue stand-in throws on a delayed message, which automatic care invoices and refund emails use | Keep the message with its due time; the runner delivers it then |
| 4 | Medium | `CLOUDFLARE_ENV=staging` in the shell gives staging's settings: SES would be called with a made-up key, and PDFs would carry staging links. Staging's database can't be reached | Remove the variable from what the script passes on and from its own process; set the four safety values after the spreads; block all outbound network in the pool |
| 5 | Medium | After a crash between the two renames, `--back` refuses although the data is in `state-own`; a failed undo says "Your data is as it was" | `--back` works with `state` missing and `state-own` present, and leaves `state-sample` alone then; a failed undo says where the data is; an unclear pair of folders is named, with which one to move |
| 6 | Medium | `expires_at` and `due_at` aren't checked at all; ISO date-times aren't checked; `application/json; charset` is skipped | Fail on a value between the run's start and the export; check ISO date-times in text and JSON, except `d1_migrations.applied_at`; `startsWith` |
| 7 | Medium | Failures the queue accepts and logs pass unseen | At the end: no `pdf_failures`, every `webhook_events` row processed, email statuses and review items equal to the plan |
| 8 | Low | Two runs at once can mix files | Hold a local TCP port while running |
| 9 | Low | R2 checksums are lost, so the PDF repair check can't see damage | Pass `sha256` in `put` |

Also: check every allowed port offset for a running dev server; the clean-up of the old sample is best effort; name the future-dated columns (`leads.delete_after`, `leads.next_action_at`, `client_requests.ack_due_at`, `documents.realisation_due_at` if it applies); give the Razorpay stub believable fees; copy the made-up Stripe and PayPal keys from `vitest.config.ts`; drop `newClock`'s unused parameter.

**Decisions (Lead, both confirmed by the analyst from the code):**
- **Times from the database clock in tables the app edits later:** before each clock move the generator corrects `created_at` and `updated_at` in its own throwaway database, for exactly four tables: `leads`, `clients`, `contacts`, `catalogue_items`. This replaces "Nothing is updated in the live database" in section 1 for those four; every other table is still corrected only at export.
- **The nightly "clean-up trial report" bell:** each member reads their bells through `POST /notifications/read-all`, weekly and about two days before the end, so about 8 stay unread.

**Proof before Layer 2 goes on:** a run with two overlapping clients and daily crons in which the id check finds nothing; a run with `CLOUDFLARE_ENV=staging` set that gives the same result as without it.

**Product follow-up, not this task:** from the code, the nightly bell rings every active Owner each night while the clean-up is on trial, even with an earlier one unread (`RUN_BELL_SQL`, `apps/jobs/src/retention.ts`). Skip it while one is unread.

## Builder report: Layers 2 and 3

2027-01-02, branch `fix/p0c-builder`. Skills: `cloudflare:workers-best-practices`, `cloudflare:wrangler` (loaded for Layer 1, same session).

### The early check's findings
All nine are fixed, and the "Also" list with them. Each has a test where it can regress: story order, the millisecond boundary, the id's own time, the four corrected tables, `CLOUDFLARE_` variables, the lock, both crash cases and a failed undo.
- `outboundService` works in this version of the plugin. Before its first step the run fetches an outside address and stops unless that is refused.
- Finding 6, one change: a JSON time **after** the export is allowed, because lead follow-ups are planned ahead. A time between the run's start and the export still fails.
- **`.dev.vars`:** the pool did read `apps/admin/.dev.vars`. I never opened the file. The config now has no `wrangler.configPath`, so the file is not read at all; the log line is gone.

### The two proofs
1. Two overlapping clients (1 and 8) with daily crons: passed, and the id check found nothing. The run that counts has all 12 clients, every other story and three ticks a day for 18 months together.
2. `CLOUDFLARE_ENV=staging` in the shell, on that two-client run: the same documents, payments, emails, settings, bells, audit actions and reminders as without it, and no staging address in any row.

### Counts against the plan
Every line below is checked by the run itself, and a difference fails it.

| | Plan | Made |
|---|---|---|
| Clients, leads, projects, documents | 12, 60, 25, 80 | the same, with every type and status of section 5 |
| Lead stages; web and manual | 12, 14, 8, 11, 15; 45 and 15 | the same |
| Deeds, refunds, vault files | 4, 3, 10 | the same |
| Payment notices, requests, review items | 3, 5, 3 open and 1 resolved | 3, 5, 3 open and **2** resolved |
| Payments | about 45, about 35 confirmed | **40**, 35 confirmed (3 of them TDS), 3 pending, 1 rejected, 1 withdrawn |
| Receipts | one per confirmed payment | the same |

**Differences, each with its reason**
- **Milestones show three states, not four.** Nothing in the product marks a milestone "paid" (see the product findings).
- The second resolved review item is the refund that failed; the Owner closes it once the second try works.
- One PayPal checkout ends `failed`, which the plan did not list. It is the "Needs review" item of client 10.
- Client 3's large invoice reads ₹1,24,70,678.81, not .50: an invoice from a milestone is split back from a total in whole rupees.
- Client 3's fourth credit note became the draft one. Its first invoice is past the credit-note deadline, so the draft is on a later invoice.
- The unread Owner bells were 10 when I last counted, not about 8.
- The failed email and the usage figures are rows written by SQL, as section 4 allows. The bounce goes through the real `/ses` hook.

### Figures

| | |
|---|---|
| Whole command | 472, 632, 535 and 504 s |
| Peak memory | 1,845 MB. The lowest free memory on the PC was 156 MB, in the third run |
| On disk | state 46 MB, build folder 36 MB, `export.sql` 5.1 MB, 242 stored files |
| Largest SQL statement | 5,269 bytes |

### Commands

| Command | Result |
|---|---|
| `pnpm sample:data`, three times; the second and third in a row on the same code | passed |
| `--back`, then a last run | passed; the own state came back byte for byte, and the last sample is **left in place** in this worktree |
| The run ending on 2 April 2026 (`SAMPLE_RUN_DAY=2026-04-03`), then `drill-verify` | passed; numbers run without a gap in both financial years |
| Portal and admin dev servers on the sample | all reads 200; 12 PDFs match their hash in the admin; client 1's portal session gets a 404 for the 9 that are not its own |
| `pnpm --filter @techaust/admin typecheck` | passed |
| `pnpm --filter @techaust/web test` | 1,312 passed, 21 skipped |
| `pnpm check` | passed |
| `pnpm --filter @techaust/admin test` | 5,827 passed, none failed, in 14 minutes |

### PDFs I read
One or more of each kind: proposal, estimate, acceptance certificate (also in Bengali), proforma, tax invoice, export invoice under the LUT and with IGST, credit note, debit note, receipt, deed. Names, Bengali text, long names, large amounts and page breaks are in order. Reading them led to three corrections in the sample: each proposal now has its own scope in place of the client's enquiry, and its schedule and validity sentences match what it offers.

### Not verified
- No screen was opened in a browser; I read the APIs and the PDFs.
- I did not read all 242 files, only the ones above.
- The April database was not opened in the apps.

### Possible product findings (not touched)
1. **An offer can contradict itself.** The validity sentence and the "Payment schedule" line are filled once, when the draft is made. Change the validity or the schedule and the old sentence stays: I saw a PDF with "Valid until" 30 days away and the text "valid for 15 days", and one saying "Paid in full upfront" above a 60/40 table. Nothing warns.
2. **A converted enquiry puts the client's own message into the proposal's Scope,** word for word. It is easy to send by mistake.
3. **A paid milestone stays "Invoiced".** I found no code that sets `paid`.
4. **The deed always names the owner,** whatever Settings › Company says, so a sample deed carries his real name beside "Sample Proprietor" elsewhere. It is the approved text of 07-ZE; the lead may want to know before the sample is shown to others.
5. **A credit note on a paid invoice** says it "reduces the amount due", though nothing was due.
6. The nightly "trial report" bell, already listed as a follow-up.

### Invented people, for the lead
- **Staff:** Nayan Ostrevar, Meera Talviken, Farhan Quindale, Leena Morvick.
- **Clients:** Anindita Barovelle, Subhankar Tironde, Hemlata Rajvanor, Kishan Bhorelli, Bhalchandra Wadrekkar, Sunita Kolvarane, Ishanvi Tarkapore, মৌসুমী পালধিয়া (Mousumi Paldhiya), Vinay Hosmerra, Deepthi Kalmadura, Nikhil Sabrandal, Harriet Fenwolde, Oliver Brambeck, Marcus Ellindorf, Priscilla Vanterhoof, Bronwyn Osterlane, Khalid Zahrimane, Fatima Dersouqan, Pallavi Naikodern.
- **Enquiries:** the other names and their businesses are one table in `apps/admin/sample/leads.ts`. I made them up and did not search for them; the brief's rule was "adds none" for client names, and these are leads.

### Files
New: `apps/admin/sample/{clock,world,steps,plan,office,leads,work,clients-india,clients-india-small,clients-abroad,checks,export,generate}.ts`, `apps/admin/vitest.sample.config.ts`, `apps/admin/worker/sample-plan.test.ts`, `apps/web/test/sample-data.test.ts`, `scripts/sample-data.mjs`. Changed: `package.json` (one script), `apps/admin/tsconfig.worker.json`, `apps/admin/worker/test-env.d.ts`, `docs/runbooks/environments.md`. No shipped source, migration, lockfile or workflow.

## Fixes after the review

2027-01-02, branch `fix/p0c-builder`. All five findings are fixed.

| # | Fix |
|---|---|
| 1 | Client 3's planning-board invoice is now drafted and approved seven months back, so its draft credit note stays inside the deadline on a November run day. `clock.ts` names the run days proved: 2 January, 3 April and 15 November. |
| 2 | Each admin read is now compared with the same read in an empty office: a third database with the tables, the seed and one Owner. A client, project or export page is compared with a bare one's, and a portal page with the new client's. A page passes only if it shows more, so a fixed list of months or groups proves nothing. Every screen check changed, not only the three named. |
| 3 | Client 9's extension ends 20 days before the run and was recorded in the month its first date fell due. Today now shows one export past its last day, under "Past GST" (an export under the LUT shows its GST stage first). That tile is one of the checks. |
| 4 | Projects 2, 3 and 4 end once their last delivery is billed. Client 3's platform is billed nearly four months after acceptance, and client 9's first fleet on its milestone day. Three small projects are active now in place of completed; the spice desk link has a next milestone that explains why it is open. The counts are as planned. |
| 5 | Two enquirers are renamed: Sekhar Pondrivalu and Yasmin Qaribelle. The 51 enquiries moved to `plan.ts`, where the identity test reads them (address, ampersand, links, phone numbers) and a second test checks their stages against the plan. |

**Proof**

| Run | Result |
|---|---|
| Generation with `SAMPLE_RUN_DAY=2026-11-15` | passed |
| Generation with `SAMPLE_RUN_DAY=2026-04-03`, again on the corrected schedule | passed |
| A generation whose "full" screens were read from the empty office (temporary edit) | failed on all 77 screen checks, and on nothing else |
| `pnpm sample:data` | passed in 363 s, peak 1,559 MB; left in place, without the reviewer's extra member |
| Today on the running admin | 1 past GST, client 9's invoice, $53,750 outstanding |
| `sample-plan.test.ts`, `sample-data.test.ts` | 21 and 19 passed |
| `pnpm check` | passed |

Client 3 still has the oldest overdue rupee invoice; client 9's dollar invoice is about a week older.

**Not run again:** the full suites and `--back`; nothing they cover changed.

## Review (reviewer, bc2412b8): APPROVE

No critical or high finding. One medium (no sample could be made from 3 to 30 November), four low (screen checks that couldn't fail; client 9's export not overdue; stories that didn't hold together; two enquirers with real-sounding surnames). All fixed above, so no re-check was needed.

- **Recomputed by hand with separate SQL:** an intra-state tax invoice, a dollar export invoice and a credit note; every frozen document's lines, tax and total; every balance; 32 receipts for 32 confirmed payments; no gap in any number series.
- **Own data and reach:** safe at every stop in the swap; no path to staging, production, a gateway or the internet.
- **Screens:** admin and portal at 1440 and 390 px, both themes, no console error or sideways scroll; the data is believable and varied. For the dollar pay step use client 9's newest open invoice (client 8's shows "Processing").

**The product findings, checked in the code** (none belongs to this task; listed in [12](../12-status.md)):

| Finding | Verdict |
|---|---|
| An offer's validity and schedule sentences are filled once (`document-draft.ts:168,170`) and go stale when the field changes (`document-save.ts:208`) | Fault, medium |
| Nothing ever sets a milestone to "Paid", though the portal has the word (`projects.ts:697`, `packages/db/src/issue.ts:562,950`) | Fault, medium |
| A dollar payment confirmed through "tax invoice for a payment received" has no field for its rupee amount (`invoice-advance.ts:105`), and the column is frozen afterwards; one such payment hides the year's "Total in INR" in Revenue | Fault, medium |
| A credit note on a fully paid invoice says it "reduces the amount due" (`packages/pdf/src/layout/copy.ts:182`) | Approved wording (07-T §1), wrong in this case; needs a second line |
| The portal says "We haven't had confirmation from Stripe yet" while we check a payment Stripe has confirmed (`apps/portal/src/copy-zm.ts:21`) | Wording, low |
| The nightly "clean-up trial report" bell repeats while an earlier one is unread (`RUN_BELL_SQL`) | Fault, low |
| The enquiry's words copied into Scope; the deed's fixed owner name | Decided behaviour (m4.3 run file item 6; 07-ZE line 17) |

## Integration notes

- Searches by the lead on 2027-01-01 and 02 found no business with the client names or five of the enquiry names; the other enquiry names weren't searched, and no company register was checked.
- **Not run on the final commit:** the full admin and web suites and `--back`; CI runs the suites. The sample tests and `pnpm check` passed on it.
- **Memory:** free memory on this 8 GB PC fell to 135 MB during a run. Close the browser first.

## Handover

P0-C is done once its PR has merged. Next in [redesign-p0](redesign-p0.md): step 4, the staging speed reading, then one production deploy, each on the owner's yes that day.
