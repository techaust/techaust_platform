Status: open
Tier: C (settings, tools and docs; no product code)
Usage: lead only, no agents. The session started on claude-opus-5-5/high and moved to claude-opus-5-6/high by itself once `.claude/settings.json` changed (`node tools/model-audit.mjs`, 2026-12-22): 5-h 4 % during the work

# Opus 5.6 for every task

## Brief
Owner, 2026-12-22: Anthropic released Opus 5.6; from the next session everything runs on Opus 5.6 at high effort instead of Opus 5.5, and every document that names the model is updated. The plan was approved in the same conversation; history stays as written.

## What changed
The places to change for the next model:
1. **Enforcement:** `.claude/settings.json` (`env` aliases, `availableModels`), the seven `.claude/agents/*.md`, `tools/model-guard.mjs` (`MODELS`, `RULE`), `tools/model-audit.mjs` (`allowed`, `SWITCHED_AT`), `scripts/cloud-session-start.sh` (the model check).
2. **Tests:** `apps/web/test/model-guard.test.ts` and `cloud-setup.test.ts` (both now refuse Opus 5.5).
3. **Rules and docs:** CLAUDE.md, 14 (header, §1, §3, §4, §6, §9), 10 §9 to §11, 09, 06, 12 "Model menu", the runbooks `new-pc.md` and `cloud-sessions.md`, `new-pc-memory/` (`MEMORY.md`, `model-effort-rule.md`), the skills `start-session`, `end-session` and `orchestrate` with its templates.
4. **Record:** a row in 13, this file, CHANGELOG, a memory note.

**Left as history:** run files, earlier CHANGELOG lines and rows in 13, the cost report, the 08-C note on who drafted it, the M1–M5 audit's memory note.

**The audit's switch:** work before 2026-12-23 00:00 IST may be on Opus 5.5 or 5.6; from then on only 5.6 passes.

## Found on the way
- **CI was blocked for every PR** by a critical Vite advisory published on 2026-12-16 (GHSA-p4f5-76q4-ffq7, dev servers opened to the network; we open none). Fixed first in #241 on the owner's yes: Vite 8.3.7, plus a `packageExtensions` entry that keeps `astro check` on `@emnapi/runtime` 1.11.3. Renovate's #240 lacked the entry and failed. The entry went again in #243.
- **The usage reading now shows "Weekly · all models"** (62 % on 2026-12-22, resets 2026-12-24 12:30 IST), while 14 says the Team plan has no weekly limit for our models. The gate is unchanged until the owner decides (12 "Waits on the owner").

## Package updates (#243)
Owner, later the same day: "update everything". The ten open Renovate updates in one branch on top of #241:
- **Review:** release notes read for each. Hono 4.13.17 to 4.13.27 are mostly security fixes. Astro 7.5 adds options we don't use (server islands, collection metadata). The others are patches. `pnpm/action-setup` v6.1.1's commit was checked against its release tag.
- **Renovate's failures** (#213, #217, #227) came only from the Vite advisory.
- **Known leftover:** build tools still pull a second `@types/node` (24.19.1) and `sharp` (0.35.5) through other packages; Renovate's weekly lockfile maintenance settles those.
- **Local checks:** `pnpm check`, every build and the suites of core, ui, auth, email, pdf, web, jobs and portal passed. In db, 1,153 of 1,154 passed: the care-plan grid test in `billing-sql.test.ts` went over its 5-second limit while this PC was loaded. In admin, 5,807 of 5,808 passed, with one timeout of the same kind (`signature-udyam.test.ts`). Both pass on a rerun: the whole db suite (1,154) and that admin file (12). Free memory had fallen to about 440 MB.
- **CI on #243:** every suite passed, db and admin included, with the browser tests and Lighthouse (19 min 30 s).

## Integration notes
- Done by the lead on `chore/opus-5-6`, on top of #241.
- **`pnpm check`:** passed on this branch and on #241.
- **Web tests (1,279):** 1,276 passed and 1 skipped in the full run. The other two (`spa-headers`) read the admin and portal build output, where a local build had copied this PC's `.dev.vars`; they passed once those copies were deleted. The first run also failed three tests on a stale `apps/web/dist`; a rebuild fixed them.
- **#241:** admin and portal builds passed with every Worker inside its budget; `astro check` 0 errors.
- **Model audit:** both models of today's run pass; nothing flagged.
- **Not run:** the other packages' tests (none of their code changed; CI runs them).

## Handover
Done once the PR merges. #241 and #243 are on `main`; production still runs 4d2a180d. Next session: pick **Opus 5.6** in the model menu, then confirm with the first agent run that `node tools/model-audit.mjs` shows `claude-opus-5-6 / high` (agent files load only in a new conversation, so this wasn't run today; the command-line copy isn't signed in on this PC). A cloud session on Opus 5.6 hasn't been tried either.
