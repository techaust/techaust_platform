# Run: security-10, stream S of project-10 (security)

Status: audit done (reviewer, 2026-12-12, on origin/main e4902fcb). Fixes are routed below; four items wait on the owner.

**Counts:** 0 critical, 0 high, 4 medium, 10 low.

**Ran:** `node scripts/dependency-audit.mjs` gave "ok": 0 critical, 11 high (all on the reviewed allow-list), 16 moderate, 3 low.

**Not run:**
- no live header scan;
- no hosted settings checked (Cloudflare zone, Access and WAF; GitHub; S3 and IAM; production secrets);
- no Workers tests;
- the ~250 admin `ROUTES` rows were not re-walked against the matrix (the review relied on M7.5 A1, the M6–M7 audit, `rbac.test.ts` and `split.test.ts`).

**Skills:** `security-review` (its method, applied by hand across main), `code-review`, `cloudflare:workers-best-practices`.

## Findings

| # | Sev | Area (owner of the fix) | Finding | Fix |
|---|---|---|---|---|
| M1 | medium | web (PC), admin (admin-10), portal (portal-10) | The page hosts send no `X-Frame-Options` (CSP `frame-ancestors 'none'` only), so securityheaders.com likely grades them A, not A+. Observatory looks A+, but the website loses 5 points for the Cloudflare beacon without SRI. Files: `apps/{web,admin,portal}/public/_headers`. | Add `X-Frame-Options: DENY` to the `/*` block of each. Require it in `scripts/check-spa-headers.mjs` and the web dist checks. Confirm on both scanners after the deploy. |
| M2 | medium | admin (Tier A, staff auth) | Staff can't change their own password. The only path is the Owner's reset, which also wipes 2FA; the Owner needs break-glass. ASVS 6.2.2 and 6.2.3; not recorded as a deviation. | `POST /auth/password` (`account.own`, step-up): Argon2id in the browser; the Worker checks the current password, stores the new one, ends other sessions and writes an audit row and alert in one batch. Or record a deviation. **Owner's decision.** |
| M3 | medium | repo (PC) | 11 high advisories pass on allow-list entries in build, dev and test tools: tmp, extract-zip ×2, basic-ftp, zod, body-parser, undici ×4, ws. Project-10's gate is "no high or critical". ASVS 15.2.1. | Update the parents (astro/unifont, lhci/puppeteer-core, miniflare/wrangler); otherwise pin pnpm `overrides` to fixed versions. Remove the entries. |
| M4 | medium | hosted (owner) | Production has no outside error alerting and no uptime monitor; docs/08 promised them for Phase 7 L7. A09:2025, ASVS V16. | A free uptime check on the four hosts' health paths, plus Sentry (with a `beforeSend` scrubber) or Workers Logs alerts on errors. **Owner's sign-up and yes.** |
| L1 | low | admin (admin-10) | A refund id typed by the Owner (`schemas/payments.ts:179`, `text(255)`) goes into gateway URLs unchecked and unencoded (`gateway/{razorpay,stripe,paypal}.ts`). GET only, Owner with step-up. ASVS 2.2.1. | Check the format per gateway in the route; `encodeURIComponent` it in the clients. |
| L2 | low | portal (portal-10) | `bound()` (`apps/portal/worker/offer-core.ts:66-71`) checks the SQL text for `client_id = ?1` but binds any value. Every current call passes the session's or link's client. ASVS 8.2.2. | `forClient(db, scope, …)` for session routes; a branded scope for link-token routes. |
| L3 | low | admin (admin-10) | `/auth/salt` (`auth.ts:464-474`) returns stored `pw_params` for real accounts and `DEFAULT_PARAMS` for unknown ones. Equal today; changing the defaults would reveal accounts. ASVS 6.3.8. | Derive the fake parameters like the fake salt, or pin a test that fails when they differ. |
| L4 | low | workflows (PC; owner's yes for workflow changes) | Checkouts without `persist-credentials: false`: `ci.yml:20`, `bench-auth.yml:44`, `deploy-prod.yml:145,229`, `deploy-staging.yml:70,122,176`, `publish-catalogue.yml:62`. | Add `persist-credentials: false` to each. |
| L5 | low | docs/08 (PC) | Not recorded as deviations: PayPal's CRC32 body binding with no time window and no chain check; Razorpay's unsigned event-id header; emailed-link tokens kept in `sessionStorage`. | Add them to V9 and V3 with their compensating controls. |
| L6 | low | docs/08 (PC) | Stale §3.6 rows: V12 TLS 1.2 (done), V14 backup encryption (done), A02 `workers_dev` (done), V3 Trusted Types (not done), V16 alerting (not done). | Update each row's state and target. |
| L7 | low | docs/08 (PC) | The secrets register (§4) still describes an "age identity" and lacks `ERASURE_HASH_KEY`, `UNSUBSCRIBE_KEY`, `CF_ANALYTICS_TOKEN`, `BACKUP_PUBLIC_KEY_PEM`, `CF_ACCESS_DEPLOY_CLIENT_ID`/`_SECRET`, `TOTP_ENC_KEY_PREVIOUS` and the `*_PREVIOUS` webhook secrets. | One row per secret: where it is stored, who reads it, when it rotates. |
| L8 | low | hosted (owner) | The backup envelope is AES-256-CBC with no MAC and an unsigned manifest; authenticity rests on IAM alone (`scripts/backup-encrypt.sh`). | S3 Object Lock or versioning on `daily/` and `monthly/`, recorded as the integrity control; optionally a signed manifest. **Owner's yes (AWS).** |
| L9 | low | hosted (owner) | The HSTS preload and DMARC `quarantine` review was due 2–4 weeks after the 2026-11-08 launch. | **Owner's decision** (zone and DNS changes). |
| L10 | low | jobs and headers | No CSP violation reporting. ASVS 3.4.7 (L3). | `Reporting-Endpoints` to a jobs `/csp` hook that only counts, or record the gap. |

## Deviations still justified
- Session lengths, with step-up as compensation.
- Single-factor magic links for the portal.
- Password rules and HIBP checked in the browser only.
- TOTP ±1 step, with the replay guard.
- Admin CSP `'wasm-unsafe-eval'`; no SRI for Turnstile.
- Limiter fail-open behind the D1 counters.
- Unsubscribe token with no expiry; Razorpay's unsigned timestamp; the static SES token.
- The lockfile as the SBOM.

## Checked with no finding
- Deny-by-default `ROUTES` and the portal guard.
- CSRF.
- Staff sign-in.
- Webhooks: raw-byte signatures, caps, idempotency, PayPal certificate hosts.
- Unsubscribe MAC.
- Downloads and upload sniffing.
- PDF render sandbox.
- The CSV defuser.
- Error and log hygiene.
- Outbound `redirect: "manual"`.
- SQL interpolation (sampled).
- `_redirects` (no open redirect).
- Workflows: no `pull_request_target`, SHA pins, `allowBuilds`, release age.

## Routing (main session)
- **admin-10:** M1 (admin `_headers` and `check-spa-headers.mjs` for admin), L1, L3. M2 waits for the owner.
- **portal-10:** M1 (portal `_headers`), L2.
- **PC:** M1 (web), M3, L4 (after the owner's yes for workflows), L5, L6, L7, L10.
- **Owner (answered 2026-12-12):** M2 build it (admin-10, Tier A); M4 a free uptime monitor plus Workers Logs error alerts (owner's sign-up, PC steps); L9 DMARC quarantine once reports show real mail passing, HSTS preload deferred; L8 (S3 Object Lock) still to ask.
