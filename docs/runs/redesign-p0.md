# Run: redesign, Phase 0 (ready and safe)

Status: open
Tier: B (Workers, queues, deploy guards); the sample data and the staging reset are Tier A and get their own run files
Usage: every run claude-opus-5-6/high. P0-A: builder (cloudflare:workers-best-practices, wrangler; first run and the fixes), analyst early check (the same two), reviewer 1 and re-check (code-review at high, workers-best-practices). 5-hour window 7 % before the build

Approved by the owner on 2027-01-01 (chat): **Phases 0 and 1** of the redesign plan, with the simple booking form. Phases 2 to 7 wait for a second approval after the direction is chosen. The plan itself stays on the owner's PC (`.logs/redesign-2027/PLAN.md`).

## Steps

| # | Step | Who | State |
|---|---|---|---|
| 1 | Tag the live version (`v2026.12.25-1` on e641a125) | Lead | done 2027-01-01 |
| 2 | **P0-A** (brief below): CPU caps, Workers Paid alerts, the PDF wait, the llms.txt line | builder → analyst → reviewer | done: #268, on staging 2027-01-01 20:55 IST (run 53158243317); the caps read back from Cloudflare |
| 3 | **P0-B**: a manual start with a tag for `deploy-staging.yml`; rehearse both ways back on staging | lead → analyst → reviewer; lead rehearses | done 2027-01-01: #271, both rehearsed |
| 4 | Staging speed reading, then one production deploy | Owner's yes for each | |
| 5 | Queue retention 14 days; spending alerts at $2, $10 and $25 | Owner's yes for each | |
| 6 | The owner's first production sign-in, recovery test and Settings; whether Amazon SES has left its sandbox | Owner, with the lead's steps | |
| 7 | Search Console: the property, the sitemap, an export as a baseline | Owner, with the lead's steps | |
| 8 | Baseline scores and timed jobs | Owner | |
| 9 | Messages to clients; photo shot list | Lead drafts, owner sends | |
| 10 | **P0-C**: realistic sample data for the local database (Tier A) | analyst → builder → analyst → reviewer | done 2027-01-02: [p0c-sample-data](p0c-sample-data.md) |
| 11 | The 26 open code-scanning alerts, each fixed or dismissed with a reason | reviewer, then builder | |
| 12 | The design tools' rules in one table; the product brief for Phase 1 | Lead | the table is [10 §13](../10-tooling.md); the product brief is open |

## Brief: P0-A, Workers Paid safety

**Goal.** Production can be deployed again with the Workers Paid limit and a cap per Worker, false Free-plan alerts stop, and PDFs no longer wait 10 seconds. Nothing else changes.

**Facts** (Cloudflare docs, read 2027-01-01): the CPU limit is set per Worker version at upload, so a version from before the upgrade keeps 10 ms ([limits](https://developers.cloudflare.com/workers/platform/limits/)). `limits.cpu_ms` covers HTTP requests, queue consumers and crons more often than hourly; our two crons are hourly or slower, so their limit is 15 minutes whatever we set. Included a month: 10 M requests, 25 B D1 rows read, 50 M rows written, 1 M queue operations, 10 browser hours. Browser Run allows 30 requests a second.

**Do:**
1. **CPU cap.** `"limits": { "cpu_ms": N }` in every `wrangler*.jsonc`: 250 for web, admin front and portal; 1000 for admin API, invoices, finance and jobs. Top level; check in the built output that staging and production carry it (the flattened Vite configs and wrangler's own).
2. **Guards.** Add `limits` to `FLATTENED_KEYS` (`scripts/deploy-worker.mjs`), accepted only as `{ cpu_ms: <positive integer ≤ 1000> }`. `scripts/check-worker-config.mjs` fails a config in any scope without exactly the value above. Update both guards' tests and `apps/web/test/fixtures/flattened-staging.json`.
3. **PDF wait.** `PDF_MIN_SPACING_MS` "0" in all three scopes; `max_concurrency` 3 on the PDF queue only (retention relies on the leads queue staying at 1). Keep the pacer and the 429 handling as the safety net. Prove that two messages for one document at once still give one stored PDF (write-once), and that a redelivery is harmless.
4. **False PDF alerts.** Remove the half-allowance bell (`HALF_BELL_SQL`, `BROWSER_ALERT_MS`, `BELL_COPY.half`) from `pdf.ts`, `deed-pdf.ts`, `pdf-rebuild.ts`, `receipts.ts`, `statement-pdf.ts`; keep the `pdf.browser_ms` statistic. Keep the quota path, with this line: "Cloudflare refused to make more PDFs for now. Waiting PDFs are tried again automatically."
5. **Usage alerts.** In `packages/core/src/usage.ts` replace the daily Free limits with a thirtieth of each monthly included amount, as whole numbers: 333,333 requests; 833,333,333 rows read; 1,666,666 rows written; 33,333 queue operations. Rename the constant to say so. Bells and the dashboard tile keep working as they do, with these words: "Free plan" becomes "Cloudflare"; "the daily limit" becomes "a day's share of the month's allowance"; "Requests stopped at a Free-plan limit" becomes "Requests stopped at a processing limit"; the tile's title is "Cloudflare usage". Add `shortcut: a daily share, not month to date; replace when the tile moves to Settings (redesign Phase 5)`. No layout change.
6. **llms.txt.** In `apps/web/src/lib/site-pages.ts` the Work entry uses `workPage.metaEmpty.description` while no case study is published, as the page itself does. Test both cases.
7. **Comments** that state the old limits in the files you touch are corrected; no wider sweep.

**Not in this task:** the start-up warm-ups, page sizes, the 45-statement budget, bundle ceilings, any screen layout, any workflow file, any hosted setting, any migration.

**Done:** `pnpm check`, the web, jobs, core and admin suites, and the staging and production builds pass through `tools/heavy.sh`, one package at a time; a report below with the commands, results and anything not verified. Never deploy. Staff wording is approved by the lead under the owner's delegation.

**Skills:** `cloudflare:workers-best-practices`, `cloudflare:wrangler`.

## Builder report: P0-A

Builder, 2027-01-01, branch `fix/p0a-builder` (from `feat/p0a-workers-paid`). All seven items are done. Nothing was deployed and no hosted service was touched.

**Skills:** `cloudflare:workers-best-practices` (the checks on shared state at concurrency 3; streaming and storage left as they are) and `cloudflare:wrangler` (inheritance checked against the docs and the installed version, then proved in the built output). Not loaded: `cloudflare:workers-profiling` (no CPU measurement in this task) and the design skills (no layout change).

### What changed
| Item | Files |
|---|---|
| 1. CPU cap | The seven `wrangler*.jsonc`: top-level `limits.cpu_ms`, 250 for web, admin front and portal, 1000 for admin API, invoices, finance and jobs |
| 2. Guards | `scripts/deploy-worker.mjs` (`limits` in `FLATTENED_KEYS`, `MAX_CPU_MS`), `scripts/check-worker-config.mjs` (`CPU_LIMITS`, `cpuLimitProblems`), the fixture, `apps/web/test/{deploy-workflow,worker-config}.test.ts` |
| 3. PDF wait | `apps/jobs/wrangler.jsonc` (`PDF_MIN_SPACING_MS` "0" and the PDF queue at 3, in all three scopes; the leads queue stays at 1), comments in `pacer.ts` and `pdf.ts`, one guard in `statement-pdf.ts` (below), a shared test helper `apps/jobs/test/at-once.ts` and overlap tests in seven test files |
| 4. False PDF alerts | `pdf.ts`, `deed-pdf.ts`, `pdf-rebuild.ts`, `receipts.ts`, `statement-pdf.ts`: the half-allowance bell is gone, `pdf.browser_ms` is still counted, the refusal line is the brief's |
| 5. Usage alerts | `packages/core/src/usage.ts` (`FREE_DAILY_LIMITS` is now `DAILY_ALLOWANCE_SHARE`), `apps/admin/src/lib/usage.ts`, `apps/admin/worker/dashboard-usage.ts`, a comment in `apps/jobs/src/alerts.ts`, their tests, `apps/admin/e2e/m75-usage.spec.ts` |
| 6. llms.txt | `apps/web/src/lib/site-pages.ts`, `apps/web/test/search-files.test.ts` (both cases) |
| 7. Comments and copy records | Old limits corrected in the touched files; 07-P and 07-ZS now hold the new lines |

### The built `limits` values
For the five Vite Workers: read from `dist/<worker>/wrangler.json` in both builds, and from the upload body wrangler prepares (`wrangler deploy --dry-run --outfile`) for the production build. For jobs and web: read from the upload body, both scopes.

| Worker | Staging | Production |
|---|---|---|
| web | `{"cpu_ms":250}` | `{"cpu_ms":250}` |
| admin front | `{"cpu_ms":250}` | `{"cpu_ms":250}` |
| portal | `{"cpu_ms":250}` | `{"cpu_ms":250}` |
| admin API | `{"cpu_ms":1000}` | `{"cpu_ms":1000}` |
| admin invoices | `{"cpu_ms":1000}` | `{"cpu_ms":1000}` |
| admin finance | `{"cpu_ms":1000}` | `{"cpu_ms":1000}` |
| jobs | `{"cpu_ms":1000}` | `{"cpu_ms":1000}` |

### Concurrency: safe at 3, after one small fix
Every path on the PDF queue was read for two copies of one message, and for different messages, running together.

- **Document, supplier copy, certificate, receipt, statement, deed, rebuild:** each stores through `putPdfOnce` (the second put is refused and that run takes the stored file and its hash), and each row write is set-once. Tests hold both renders open with different bytes, then check one stored file, one hash on the row, and that a redelivery changes nothing.
- **Order snapshot, render, certificate:** each message is sent only after the step before it has committed, so the order never came from the queue. The certificate reads the acceptance's own row.
- **Counters:** `stats_daily` and `pdf_failures` are single atomic upserts. Two overlapping renders count as two, which is right: the browser was used twice.
- **Receipt numbers:** taken inside one D1 batch in the invoices Worker. The same payment twice stops at the primary key and answers `already_issued`.
- **Emails after a PDF:** a copy can queue the same email again; the `email_log` claim sends it once. The email queue already ran two at a time.
- **429:** each message sends its own delayed copy and its own `hop`, tested with two at once.
- **Sweeps:** they only enqueue and note the attempt, so a repeat is harmless.
- **Fixed:** the "statement couldn't be made" bell did not check the row. A copy that refused just after another copy stored the PDF would have rung it wrongly. It now rings only for a row that did fail (test added, and it fails without the guard).
- **Shared memory:** the PDF path keeps no changing module-level state apart from the log counters.

### Commands and results (each through `tools/heavy.sh`)
| Command | Result |
|---|---|
| `build:staging` and `build:production` steps for admin, portal and web, under bash with `CLOUDFLARE_ENV` exported; jobs and web `wrangler deploy --dry-run --env staging` and `--env production` | pass; `configProblems` and the build guards answer no problem for all seven production targets and for staging's admin (four), portal and web |
| `pnpm --filter @techaust/core test` | 140 files, 2,779 tests pass |
| `pnpm --filter @techaust/jobs test` | 55 files, 862 tests pass |
| `pnpm --filter @techaust/web test` | 54 files, 1,300 pass, 1 skipped |
| `pnpm --filter @techaust/admin test` | 231 files, 5,809 tests pass (third run) |
| `pnpm --filter @techaust/portal test` | 61 files, 1,082 tests pass |
| `playwright test e2e/m75-usage.spec.ts` (local database, made-up figures) | 8 pass: 390 and 1280 px, both themes, axe, no sideways scroll |
| `pnpm check` | exit 0: lint (2,142 files, no fixes), type checks and every guard |

**Runs that failed first, and why:**
- **core:** one scan test read my own `apps/jobs/dist-staging` and `dist-production` dry-run folders. Passed once I deleted them.
- **web:** the robots.txt test found the production build in `dist`. Passed after a plain `pnpm --filter @techaust/web build`.
- **admin:** two runs each had one different test over its 5-second limit (`offer-erasure.test.ts`, then `payments.test.ts`, 6.0 and 8.5 s) while this PC was busy. Both files pass alone, and the full suite passes with nothing else running. Neither file is touched here.

### Choices to check
- `deploy-worker.mjs` also refuses a flattened config with **no** `limits`, because it would deploy with the plan's 30-second default.
- The tile's second line had "each daily limit"; by the brief's rule it now reads "Use on {date} (UTC) against a day's share of the month's allowance, with the last 30 days."
- "Limit reached" and "% of the limit" stay on the tile, since the brief doesn't name them. Under Workers Paid, use above a day's share is normal or billed, not refused.

### Not verified
- Nothing ran on Cloudflare: that the cap is active on a deployed version, real renders at 3 at once, and R2's answer to two writes of one key in the same second. An R2 error there is thrown, and the queue's retry adopts the stored file.
- The included monthly amounts are the brief's. I read the Browser Run rate (30 a second), the `limits` key and the logs and traces allowance in Cloudflare's docs myself.

### Follow-ups, outside this brief
- `docs/runbooks/budget-audit.md` and the Browser Run row of `docs/runbooks/environments.md` still describe the Free plan and the removed bell.
- A time-limit refusal still waits for the next UTC midnight, as the brief keeps that path. Workers Paid has no daily browser limit, so it should never fire.
- Comments saying "Free-plan usage" remain in files this task didn't need to touch.

**Open questions:** none.

## Fixes after the early check and review 1: P0-A

Builder, 2027-01-01, branch `fix/p0a-builder`. `main` was merged in first (#265); its copy of this file equals this branch's starting point, so nothing was lost. Skills: the two of the first report, still loaded.

### What changed per finding
| # | Fix | Where | Test |
|---|---|---|---|
| 1 | A dead letter for a PDF that exists now is logged as `done`: no bell, no failed night. Document by `pdf_sha256`, certificate by its `acceptance_certificates` row, receipt by `pdf_sha256`. Supplier copy checked: its dead letter never rang a bell or wrote `pdf_failures`, so nothing changed there | `pdf.ts`, `receipts.ts` | `pdf`, `offers-wiring`, `receipts-refunds` |
| 2 | A statement file that no row names gets its own failed row, so the purge deletes it (below). The comment at the top of `pdf.ts` is corrected | `statement-pdf.ts` | `statement-b` (three new) |
| 3 | A redacted offer's retry deletes its envelope and PDF, by keys built from its own type, year, number and version; never an invoice's. **Also in the snapshot step**, which had the same gap: a failed delete there was never tried again. Its redaction check now comes before the anonymised-client check, which would have hidden it | `pdf.ts` | `pdf-redacted` (two new: the delete fails once; a neighbour's files and version 2 stay) |
| 4 | "the Cloudflare usage lines" | `alerts.ts` | none (a comment) |
| 5 | PDF queue 3, leads queue 1 and no wait, in all three scopes, with the reason for the leads queue | `apps/web/test/worker-config.test.ts` | itself |
| 6 | "Day's share used", "{share} of the day's share", the warning tone instead of danger, the comment re-wrapped. The care plans' "Limit reached" is untouched | admin `lib/usage.ts`, `dashboard-usage.tsx`, 07-ZS | `usage.test.ts`, `m75-usage.spec.ts` |
| 7, 8 | The named lines only, and the rollback sentence in its three places | 04, 05, `budget-audit`, `environments`, `restore`, `incident` | none |

The nine jobs tests that cover findings 1 to 3 fail on the code before the fixes (run once to check) and pass after.

### Finding 2: why a row, not a delete
When two copies of one message store two files, the batch that settles the request also inserts a row for the file this copy stored, only if no row names it. That row is marked failed (`superseded`). Its id is given to nobody, so it is never served.

- **The race:** another message with the same data can take that file for its own row at any moment. A check followed by a delete can always lose to it. The `r2_deletions` outbox doesn't help: its drain deletes what is queued without looking again.
- **Here nothing is deleted at that point.** The purge's existing rule does it: a file goes only when no row outside the page names it.
- **The purge can't lose that race either.** The file's key includes the IST day, so 30 days later no new message can arrive at it. For an anonymised client the next daily purge takes the row and the file, and that client's statements are never served.
- It also covers two older gaps: a request that failed, or whose row was deleted, while its page was being made.
- **Cost:** one more statement in that batch (11 in all, 5 in the largest batch), and a spare file is kept up to 30 days like any cached statement. No migration.

### Commands and results (each through `tools/heavy.sh`, one at a time)
| Command | Result |
|---|---|
| `pnpm --filter @techaust/jobs test` | 55 files, 870 tests pass |
| `pnpm --filter @techaust/core test` | 140 files, 2,779 tests pass |
| `pnpm --filter @techaust/web test` | 54 files, 1,303 pass, 1 skipped |
| `pnpm --filter @techaust/admin test` | 231 files, 5,809 tests pass, first run |
| `playwright test e2e/m75-usage.spec.ts` | 8 pass |
| `pnpm check` | exit 0 (2,142 files, no lint fixes) |

### Not verified
- Nothing ran on Cloudflare; the races are proved with local fakes that hold two renders open.
- One narrow gap is older than this task and stays: a statement file is stored, D1 then fails, and the retry finds a changed ledger or a request another copy has settled. That first file is named by no row. Closing it would mean naming the key before the file is stored.
- The "Day's share used" pill was not seen in a browser: the spec's sample figures stop at 82 %. Its words and tone are unit-tested.
- `docs/05-architecture.md` line 636 still says "free limits" for the usage tile; it wasn't in the list.

## Review: P0-A

- **Early check (analyst, 5f6baaae): GO.** Two medium (a false dead-letter bell; rollback steps that would bring back 10 ms), four low. Fixed, except two lows accepted: a render's browser time lost when R2 refuses the write, and a theoretical second usage bell on the day of the change.
- **Review 1 (reviewer, 5f6baaae): APPROVE.** Two medium (an orphan statement PDF; "Limit reached" isn't true on Workers Paid), four low. All fixed.
- **Re-check (fresh reviewer, 29445969): APPROVE.** One medium, three low, fixed by the lead: the certificate's dead letter queues the acceptance emails again; the redaction clean-up runs before the "done" return; a file adopted while another copy settles is named too; the staging rollback line. Each code fix has a test that fails without it.

## Integration notes: P0-A

- Follow-ups:
  - **A stored statement file with no row** (older than this task): the file is stored, D1 then fails, and the retry finds other data. It would outlive an anonymise. Close it by deleting the `statements/<clientId>/` prefix when a client is anonymised (Tier A, its own task).
  - **P0-B:** an old tag deploys with its own checked-out scripts (`deploy-worker.mjs` now refuses a build without `limits`). A manual start does **not** run `check-worker-config.mjs`: main's copy would refuse the only tag there is, and the tag's commit passed its own CI.
  - "Free plan" in comments of files this task didn't touch; `docs/runbooks/budget-audit.md` as a whole.
- **To watch on staging:** the first real PDFs at three at a time.

## Brief: P0-B, a start by tag for staging, and the rehearsals

Built by the lead (one workflow, its tests, runbook lines). `deploy-staging.yml` gets a `workflow_dispatch` with a release tag, and a first job `start` with no secret that picks the one commit every other job checks out: the commit CI passed, or the tag's. By hand: only `techaust` (starter and re-runner), only from `main`, only `vYYYY.MM.DD-N`, only a commit on `main`. The automatic path keeps its conditions. Back to the newest `main`: re-run the latest automatic run.

**Rehearsals, on staging only, after the merge:**
1. **Cloudflare rollback** of one Worker (the website, which nothing binds) to its previous version **uploaded after the upgrade**, health check, and back.
2. **Deploy by tag** of `v2026.12.25-1`, health checks, seven new versions, **no cap** (the tag has none), PDF queue at 1, the old Work line in `/llms.txt`; then the latest automatic run again: caps back, PDF queue at 3, the new line.

Only between 12:00 and 03:00 IST (the old version would ring false Free plan bells in the morning alerts), with nothing merging and no catalogue published. Always name the staging Worker and the version: `apps/web/wrangler.jsonc`'s own name is production's.

## Early check and review: P0-B

- **Analyst (dfde6bbb): GO.** Five medium (runbook wording, the dropped config check, the catalogue publisher, the time of day, the rollback command), two low. All taken into the workflow, runbook or rehearsal.
- **Reviewer (dfde6bbb): APPROVE.** Two medium (no caps on an old tag; the catalogue publisher), four low (tests that didn't pin the wiring, a waiting run replaced, the way back after 30 days, a part-way stop). All fixed.
- **Follow-ups:** the catalogue publisher skips while a tag is on staging; `CF_API_TOKEN_STAGING` moves into a GitHub environment limited to `main` (part of the deploy lock, if the owner agrees to it).

## Rehearsals: P0-B (staging, 2027-01-01, 22:15 to 22:24 IST)

| | What | Result |
|---|---|---|
| 1 | Cloudflare rollback of `techaust-platform-web-staging` from e0d8cd90 to 5003e6e1 (uploaded after the upgrade) | Done in **6 seconds**; 100 % of traffic read back. The return to e0d8cd90 took 54 seconds |
| 2 | Start by tag, `v2026.12.25-1` (run 53168384394) | **2 min 41 s**; every job checked out e641a125; "No migrations to apply"; seven new versions, no cap, PDF queue at 1; all four health checks passed |
| 3 | Return to `main` (run 53167643697 re-run, attempt 2) | All four health checks passed; caps 250 and 1,000 back; PDF queue at 3, leads at 1; every queue and dead-letter queue empty |

- **Also proved:** a full re-run uploads the same artifact names again without trouble (the analyst's open point).
- **Not proved:** no page was opened by a person (staging is behind Access; the health checks sign in with their own token). Only the website was rolled back one Worker at a time; Cloudflare leaves queue settings and timers alone, so a jobs rollback would keep them. Production's rollback was not touched.
- **Production** kept its versions of 2026-12-25 throughout.
