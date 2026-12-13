# 08: Security and compliance

| | |
|---|---|
| **Phase** | 4, Project documentation (**APPROVED** 2026-10-06) |
| **Date** | 2026-10-06 · **Last updated 2026-10-07** (see the [change log](#change-log)) |
| **Research** | [08-A GST & invoicing](08-research-appendix/A-gst-invoicing.md) (≈ 690 lines, CBIC/RBI/NPCI primary sources) · [08-B DPDP & legal](08-research-appendix/B-dpdp-legal.md) (≈ 700 lines, DPDP Rules Gazette, CERT-In, CCPA) · [05-A stack](05-research-appendix/A-stack-verification.md) |
| **Implements** | [04 PRD](04-prd.md) NFR-5/6/7/9, ADM-AUTH, ADM-AUD, JOB-BKP · [05 Architecture](05-architecture.md) §1.1, §6, §12 |

> **Professional-advice disclaimer.** You asked me to act as CA and lawyer. Everything marked **VERIFY WITH CA/LEGAL** is my best-effort reading of current official sources (checked 2026-10-06), with citations in the appendices. **It is not professional advice and I can't sign it off.** §7 is written so that an optional one-hour review with a CA and a lawyer can confirm it quickly. Whether to get that review is your decision before launch.

---

## 0. Urgent items for you (outside the software)

| # | Item | Why now | Action (yours) | Raised · status (2026-10-07) |
|---|---|---|---|---|
| U-1 | **LUT for FY 2026-27** (Form GST RFD-11) | If you have invoiced any foreign client since 1 April 2026 without a filed LUT, those invoices may attract IGST at 18 %. A late LUT can sometimes be condoned, but don't rely on it. (VERIFY WITH CA) | Check the GST portal: Services → User Services → **Furnish Letter of Undertaking** → view filed LUTs. If none is filed for 2026-27, file it now (free, online, with DSC/EVC) and note the ARN for Settings. | 2026-10-06 · Open (owner). Also in [12-status](12-status.md), *Waits on the owner*. |
| U-2 | **FEMA 2026: export realisation is 9 months, plus a new monthly EDF** (from 1 Oct 2026) | Invoices raised from 1 Oct 2026: 9 months from the invoice date (12 if invoiced or settled in Indian Rupees); extensions and write-offs come from your bank (AD bank). Older invoices: the period was 15 months only between the 13 Nov 2025 and 5 Jun 2026 amendments; ask your bank or CA for each such invoice. One EDF may cover all exports of a month, due within 30 days of the month's end. Researched 2026-10-28, FEMA 23(R)/2026-RB Reg. 3(2), 5(1), 6 ([08-C](08-research-appendix/C-research-register.md) RB-01 to RB-04; OPEN: RB-02) | Ask your bank (AD bank) how they want the EDF filed for services, and whether our work counts as "software". Our admin produces the monthly list (ADM-REP-07). | 2026-10-06 · Open (owner). Also in [12-status](12-status.md), *Waits on the owner*. |
| U-3 | **UPI merchant fee from 15 Oct 2026** (0.4 % above ₹2,000, capped at ₹300 from ₹75,000; none up to ₹2,000; AutoPay mandates carry no prescribed MDR; merchants may not pass it on. Researched 2026-10-28, NPCI FAQ dated 15 Sep 2026, [08-C](08-research-appendix/C-research-register.md) RA-29) | Affects Razorpay costs on B2B invoices. You absorb fees, so prices may need a small buffer. OPEN: whether the gateway charges GST on the fee and invoices it to our GSTIN (ask Razorpay). | Ask Razorpay for its restated pricing; for large INR invoices, nudge clients to netbanking or NEFT. | 2026-10-06 · Open (owner); applies from 15 Oct 2026. Also in [12-status](12-status.md), *Waits on the owner*. |
| U-4 | **Razorpay website checklist** | Live keys need About, Contact, Pricing, Terms, Privacy and Refund/Cancellation pages live on the domain (Razorpay docs, checked 2026-10-28; Delivery is no longer listed, our page stays as good practice) | Covered by the new site (Phase 7 order: site live → apply for live keys) | 2026-10-06 · Planned (Phase 7 order: site live, then apply for live keys). |
| U-5 | **Zoho aliases** `hello@`, `billing@`, `privacy@`, `grievance@`, `security@`, plus the `no-reply@` sender (sent through SES) | Needed for email sending (SES identities), legal pages and security.txt | Create them in Zoho before the email milestone | 2026-10-06 · Open (before the email milestone). |
| U-6 | **Public GitHub repo** (since 2026-10-06, owner decision) | `docs/` publicly describes unfixed weaknesses of the live site (audit H-5, M-1, M-2: form rate-limit bypass, debug leak, no Origin check) (exact reproduction payloads redacted 2026-10-07, [01-A](01-audit-appendix/A-code-build-security.md); the findings and severity stay) and business-confidential plans; the commit email is public | Make the repo private when convenient (Settings → General → Change visibility). Already-copied content can't be recalled. Until then nothing sensitive is committed (CLAUDE.md rule 6). | 2026-10-06 · Open (the owner's call; the repo has been public since 2026-10-06, [ADR 0012](adr/0012-public-repository.md)). |
| U-7 | **GitHub billing block** | GitHub refused to run Actions on the private repo ("recent account payments have failed or your spending limit…"). Public repos aren't affected, but it returns if the repo goes private. | Check GitHub → Settings → Billing and licensing for a failed payment | 2026-10-06 · Open, not blocking while the repo is public. |
| U-8 | **Trademark clearance for the new identity** (VERIFY WITH LEGAL) | The new name treatment and TH mark (ADR 0013) have not been searched. A clash found after printing or launch means redoing everything. | Ask a trademark agent to search IP India for "TecHaust" (word) and the TH device mark in classes 9, 35 and 42, then consider filing both ([11 §4](11-brand-audit.md)) | 2026-10-06 · Open, not blocking. |
| U-9 | **57th GST Council (8 Oct 2026)** | Nothing it recommended changes a rate, invoice field, numbering, credit-note deadline or place-of-supply rule we use. Researched 2026-10-28, PIB PRID 2320934 ([08-C](08-research-appendix/C-research-register.md) RA-01). Watch items when notified: the IMS pending period for credit notes and the liability-correction mechanism (from the April 2027 return); omitting s.2(6)(v) IGST and a circular on export receipts in INR. | None now; the lead re-checks when the rules are notified. | 2026-10-28 · Closed (watch items in 08-C). |

---

## 1. Security goals and assets

| Asset | Why it matters | Where it lives |
|---|---|---|
| Client personal data (contacts, documents, acceptance records) | DPDP/GDPR duties; client trust | D1, R2 (private), SES logs |
| Financial records (invoices, credit/debit notes, payments) | GST/tax law (8+ years), money | D1, R2 (frozen PDFs + snapshots), S3 backups |
| Staff accounts (Owner especially) | Full control of money and data | D1 (`staff_*`), the owner's authenticator app |
| Secrets (pepper, gateway keys, SES keys, Cloudflare tokens) | Compromise = account takeover or fraud | Wrangler secrets, GitHub repo secrets, the owner's password manager |
| Backup decryption key (age identity) | Restores everything | **Offline with the owner only** (two copies) |
| Domain and DNS (techaust.com) | Phishing, email spoofing, takeover | Cloudflare account (owner) |
| Payment gateway accounts | Funds | Razorpay/Stripe/PayPal dashboards (owner, with 2FA) |

**Security targets:** OWASP ASVS Level 2 for authentication, sessions, access control, validation, cryptography, error handling and logging; the ASVS 5.0.0 L2 table and the OWASP Top 10:2025 re-map are in §3.6 (M7.5).

---

## 2. Threat model (STRIDE per surface)

| Surface | Threat | Example | Mitigations |
|---|---|---|---|
| **Website forms** | Spoofing / DoS | Bots flood `/api/forms`, burn the 100k/day request budget or the email quota | Turnstile; honeypot + minimum fill time; Rate Limiting binding keyed on `CF-Connecting-IP + route`; a free WAF rate-limit rule (with your approval); body ≤ 16 KB; Origin check; the queue decouples the email send; alert at 50 % of daily requests |
| | Tampering / injection | Header injection into emails; stored XSS shown in the admin | A shared zod schema; CR/LF stripping; output encoding; React escaping; a strict CSP in the admin; no `dangerouslySetInnerHTML` on user data |
| | Information disclosure | Error responses leak internals (old audit M-1) | Generic errors with a request ID only |
| **Public Worker** | Elevation | A compromised public code path reads client data | **No D1/R2 bindings at all** (CI guard) |
| **Admin login** | Spoofing | Credential stuffing, phishing, stolen client hash | Mandatory TOTP; browser Argon2id + server HMAC with pepper; uniform responses (no enumeration); lockout; Turnstile after 3 failures; login alerts; optional Cloudflare Access in front |
| | Repudiation | "I didn't issue that invoice" | Audit log with actor, IP, user agent and request ID; append-only triggers |
| | Session theft | XSS steals the cookie; CSRF | `HttpOnly`, `Secure`, `SameSite=Strict`, `__Host-` cookies; CSP `script-src 'self'`; JSON-only + Origin-check CSRF middleware; session rotation; step-up TOTP for sensitive actions |
| **Admin authorisation** | Elevation | Sales reads invoices; Staff issues an invoice or refunds | A server-side permission matrix on every route; a route-coverage test; per-role tests; Owner-only issue/refund with step-up; approval workflows |
| **Portal** | Spoofing | Magic-link interception or replay; email scanners pre-fetching links | Single-use tokens stored as hashes; 15-min expiry; the token sits in the URL **fragment** and is consumed by a POST; rate limits; uniform responses |
| | Elevation (IDOR) | Client A fetches client B's invoice by guessing the ID | Client ID comes from the session only; every query is scoped; UUIDv7 IDs (not guessable sequences); cross-tenant tests on every route → 404 |
| | Information disclosure | A "View & pay" token is forwarded | The token grants **one document** only, expires (paid + 30 days), is revocable and is audit-logged |
| **Webhooks** | Spoofing / tampering | Forged "payment succeeded" event | Signature verified on the **raw body** (Razorpay HMAC, Stripe `constructEventAsync`, PayPal verify API, SES shared secret); constant-time compares; a server-side status re-fetch before marking paid; amount and reference checks |
| | Replay | The same event processed twice → double receipt | `UNIQUE(provider, event_id)`; idempotent consumers; Stripe timestamp tolerance |
| **Payments UX** | Tampering | Client edits the amount in the browser | The amount comes from the server balance; partial amount bounds checked server-side; nothing is marked paid on a redirect |
| **Documents** | Tampering | An issued invoice silently edited | DB triggers freeze content; the PDF and snapshot are stored with SHA-256; corrections only via credit/debit notes |
| **Files** | Malicious upload | HTML or SVG with script; zip bombs; huge files | Allow-list by magic bytes; ≤ 25 MB; served as `attachment` with `X-Content-Type-Options: nosniff`; private R2, downloads streamed through the session-checked Worker (`no-store`, sandbox CSP); no server-side unzip |
| **Supply chain** | Tampering | A malicious npm release | Exact pins; pnpm `minimumReleaseAge` 1 day (install fails on newer packages, as seen in P5.2) + Renovate's 7-day delay on updates; `allowBuilds` allow-list (only esbuild and workerd run install scripts; dev-only design tooling in `packages/ui` such as sharp, HarfBuzz and pdf-lib ships no install scripts and never reaches a Worker bundle); Renovate PRs with CI; `--frozen-lockfile` in CI; actions pinned by SHA; gitleaks secret scan |
| **CI/CD (public repo)** | Elevation | A fork PR's code runs with our secrets ("pwn request"); a malicious workflow change | `deploy-staging` runs only for `push` events on this repo's `main` (never fork PRs); CI has no secrets; first-time fork contributors need approval to run Actions; branch protection requires CI on every PR |
| **CI/CD** | Elevation | A collaborator adds a workflow that exfiltrates the prod token | Write access limited to the Owner; the prod token is used only in `deploy-prod.yml` (actor guard + typed confirmation); separate least-privilege tokens per environment; branch protection; review of `.github/` changes |
| **Outbound calls** | SSRF | User-supplied URL fetched server-side | No user-supplied URLs are fetched; outbound hosts are allow-listed (gateways, SES, Turnstile, FBIL/RBI rates, PayPal certs) |
| **Email** | Spoofing of our domain | Phishing "invoices" from techaust.com | SPF, DKIM (SES Easy DKIM) and DMARC (`p=none` → `quarantine` after monitoring); a custom MAIL FROM; BIMI later (optional) |
| **Staging Workers** | Information disclosure / elevation | Test logins and test data sit on public `*.workers.dev` URLs; a bypass left open | Cloudflare Access on all four staging Workers: only `admin@techaust.com` (one-time PIN); Version and Preview URLs off; the jobs Worker gets a bypass for provider webhook paths only, added in M6; the CPU benchmark uses an Access service token scoped to the admin staging application (`docs/runbooks/access-staging.md`, PR #7). Never on `techaust-web`. |
| **Availability** | DoS / free-plan exhaustion | D1 daily limits hit; request cap hit | Static-first design; budgets and alerts ([05 §1.2](05-architecture.md)); the upgrade trigger proposal |

---

## 3. Security controls (build checklist)

### 3.1 Transport and headers
- [ ] HTTPS only; HSTS `max-age=31536000; includeSubDomains` (no `preload` until every subdomain is confirmed HTTPS-only: old audit Q-H6)
- [ ] **Headers on every response** (static via `_headers`, dynamic via Hono `secureHeaders`):
  - CSP (per surface)
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy` (camera, microphone, geolocation, payment off)
  - `Cross-Origin-Opener-Policy: same-origin`
  - `Cross-Origin-Resource-Policy: same-site`
  - `frame-ancestors 'none'`
- [ ] CSP baselines:
  - **web:** `default-src 'self'; script-src 'self' 'sha256-…' https://challenges.cloudflare.com https://static.cloudflareinsights.com [+ https://www.googletagmanager.com after consent]; frame-src https://challenges.cloudflare.com; connect-src 'self' https://cloudflareinsights.com [+ GA endpoints]; img-src 'self' data:; style-src 'self'; font-src 'self'; form-action 'self'; base-uri 'none'; object-src 'none'`
  - **admin/portal:** `script-src 'self'`; `connect-src 'self'` (+ `api.pwnedpasswords.com` on password screens; + gateway checkout hosts for redirects only); `frame-src https://challenges.cloudflare.com`
- [x] Cloudflare zone settings (**each approved by the owner at the time**; done 2026-11-08, [runs/p7-launch](runs/p7-launch.md)): minimum TLS 1.2, Always Use HTTPS, the free WAF managed ruleset (on by default), a rate-limit rule on `/api/` of the website, admin and portal (wider than `/api/forms/*`; hooks excluded), CAA records (old audit L-5); also SSL Full (strict) and DNSSEC. DMARC `quarantine` and the HSTS preload review follow after 2–4 weeks of clean reports

### 3.2 Authentication and sessions
See [05 §6](05-architecture.md). Key controls:
- [ ] Argon2id in the browser (m=19 MiB, t=2, p=1; per-user params)
- [ ] HMAC-SHA-256 with `PASSWORD_PEPPER`
- [ ] Fake salts via `SALT_PEPPER`
- [ ] Mandatory TOTP with replay guard; hashed recovery codes
- [ ] Sessions: hashed tokens, idle/absolute expiry, a new session (new token) at every sign-in, the person's sessions ended when their role changes or they are deactivated or reset, remote sign-out (step-up doesn't issue a new token; M1.5 LD5)
- [ ] Step-up for sensitive actions
- [ ] Exact lockout counters + rate limits + Turnstile
- [ ] Login and 2FA-change alerts
- [ ] A member's own password change (project-10 S-M2; [05 §6.1](05-architecture.md) "Password change (signed in)"): `GET`/`POST /api/v1/auth/password` under `account.own`, audit `auth.password_change`; it needs the current password and a step-up; it counts on the sign-in's own `acct:` counter and lockout and on the `RL_SIGNIN` address limit; "same as the current password" is decided on the server (the new password hashed under the stored salt); one guarded batch writes the new hash, the audit row and the `password_changed` alert, and ends the member's other sessions. Residual risk: a sign-in challenge issued with the old password before the change can still be finished within its 5 minutes
- [ ] Owner break-glass: recovery codes printed and stored offline. If they are all lost and the Owner is the **only** active owner, the database's last-owner trigger (which stays strict, with no bypass) forbids resetting that account. Instead the documented **`pnpm admin:reset-2fa --email <lost owner> --new-email <a second address the Owner controls>`** script, run locally by the Owner with their own local `wrangler login` (OAuth), not with the prod token, issues a one-time **owner invite** for the second address and prints its link (audit-logged: `user.invite`, actor "system", reason break-glass, with the lost owner's user id and no personal data). The Owner enrols the new account, then resets or deactivates the lost one from Staff and invites (allowed once two owners exist). The lost owner's row, sessions and recovery codes are not touched by the script. For any other member (or an owner when two or more owners are active), the same script without `--new-email` clears that member's password, authenticator and recovery codes, ends their sessions and issues a one-time enrolment link. The script sends no email (it has no queue): it prints a reminder, and whoever runs it tells the member by hand (from M2.4b the reset from the admin's Users screen emails them). **Advice: keep a sealed second owner account** (its own address, password and authenticator, stored offline) so that this is rarely needed. Rotating `PASSWORD_PEPPER` is **not** a recovery method, because it would lock out every user.

### 3.3 Authorisation
- [x] The permission matrix ([04 §9](04-prd.md)) is implemented in `packages/core` (M1.2)
- [ ] Deny by default: permission declared on every route, with a route-coverage test (route enforcement is pending)
- [ ] Portal: client ID from the session only; cross-tenant tests
- [ ] Field-level stripping for Sales (no finance fields)
- [ ] Approvals bound to a content hash (any edit invalidates them)

### 3.4 Data protection in the app
- [ ] Money as integers; tax maths in pure, tested functions
- [x] Immutable issued documents: DB triggers on the frozen document columns and child rows (M1.3, `packages/db/src/triggers.ts`)
- [ ] SHA-256 of snapshots and PDFs (at issue, M4)
- [x] Append-only audit log and acceptance records (triggers, M1.3); keeping the audit log ≥ 10 years is a setting (ADM-SET-09), enforced later
- [ ] Bank account numbers masked in the UI and never logged
- [ ] TOTP secrets encrypted (AES-GCM, `TOTP_ENC_KEY`)
- [ ] No personal data in logs or Sentry (`beforeSend` scrubber; auth/payment bodies never logged)
- [ ] Security `access_log` in D1, retained 13 months
- [ ] Clocks: Workers time is NTP-synced by Cloudflare; timestamps stored in UTC (CERT-In clock-sync direction)

### 3.5 Secure development
- [ ] TypeScript strict; Biome's recommended rules (including `noDangerouslySetInnerHtml`) and a float-scan test for money code (`packages/core/test/no-floats.test.ts`)
- [x] Unit tests and the ≥ 90 % coverage gate in `packages/core` for money, numbering and permissions (M1.2)
- [ ] Unit tests for tax, schedules and the ledger (M4)
- [ ] Integration tests in the Workers runtime (auth, portal scoping, webhooks, numbering concurrency)
- [ ] E2E tests (Playwright) + axe
- [ ] A security review (the `/security-review` command or a manual checklist) before each milestone sign-off
- [x] gitleaks (full git history) in CI; exact pins + `minimumReleaseAge` + `allowBuilds` (Phase 5)
- [x] Dependency audit in CI (full audit A1 3, owner's yes 2026-10-30): `scripts/dependency-audit.mjs` in the `checks` job, right after the install, runs the pinned pnpm's `pnpm audit --json` and fails on any **high or critical** advisory in the lockfile (dev tools included). The only way through is a reviewed entry in `scripts/dependency-audit-allow.json`: the advisory (GHSA id) and package, the reason (a false positive, no fix yet, or a fix waiting for its parent package), who added it and when, and an expiry at most 90 days later. Expired, stale (no longer reported) and malformed entries fail the job, and an unreadable registry answer fails closed (re-run the job). The step is never turned off
- [x] Renovate app with a 7-day delay (installed 2026-12-12 for `techaust_platform` only, owner's yes); devDependency updates are not automerged (full audit A1 5); `.nvmrc` left at the Node major (Renovate's `nvm` manager off, #216)
- [x] Repository security (2026-12-12, owner's yes): GitHub private vulnerability reporting ([SECURITY.md](../.github/SECURITY.md), based on the `/security` policy), Dependabot alerts (no automatic PRs), CodeQL code scanning (default setup: JavaScript/TypeScript, Actions, Python), the OpenSSF Scorecard workflow (`.github/workflows/scorecard.yml`, weekly and on push to `main`, results in code scanning), and `main`'s ruleset (squash only; GitHub signs its squash merges)

### 3.6 ASVS 5.0.0 Level 2 and OWASP Top 10:2025 (M7.5)
Audited 2026-11-07 (analyst A1, read-only, over all Worker and SPA code; chapter names checked against the v5.0.0 files; [runs/m7.5-hardening](runs/m7.5-hardening.md)). No critical or high finding. The table shows the evidence after M7.5.

| Chapter | Evidence (test, guard or code) | Recorded deviations |
|---|---|---|
| V1 Encoding and Sanitization | React escaping; no `innerHTML`/`dangerouslySetInnerHTML`/`eval` in the SPAs; bound SQL parameters only (sort columns from enums); one CSV cell defuser (`@techaust/core` `csv-cell.ts`, property tests); `contentDisposition()` on every download | — |
| V2 Validation and Business Logic | zod at every route; body kinds and caps; every rule in the SQL `WHERE` plus triggers; Turnstile; exact D1 counters; Rate Limiting bindings on sign-in, invites, links and per session (M7.5) | The limiters are per location and not exact; a limiter error lets the request through (`RL_FORMS`, admin `RL_SESSION`/`RL_SIGNIN`/`RL_INVITE`, portal `RL_SESSION`/`RL_SIGNIN`/`RL_LINKS`), because the exact D1 counters and Turnstile still apply behind them |
| V3 Web Frontend Security | `__Host-` cookies (admin Strict, portal Lax); Origin/JSON CSRF; GET/HEAD under `/api/` refused when `Sec-Fetch-Site` isn't `same-origin` (M7.5); strict `_headers` CSPs with no `'unsafe-inline'` or `'unsafe-eval'`; COOP, CORP, `frame-ancestors 'none'` | Admin keeps `'wasm-unsafe-eval'` (WebAssembly compilation only, for the Argon2id worker; moving it to the worker's own response isn't supported cleanly). Trusted Types is **not adopted** (the Turnstile loader and the Argon2id worker are sinks); it was planned for Phase 7 and did not ship, so it is an open follow-up with no target date yet (security-10 L6, 2026-12-12; the lead sets the target). SRI is impossible for Turnstile's script. A pasted or bookmarked `/api/…/pdf` address is refused (open the document from the app). **Emailed-link tokens in `sessionStorage`** (security-10 L5): the portal keeps an offer's or invoice's link token from the URL fragment in the tab's `sessionStorage` (`apps/portal/src/lib/offers.ts`, `invoices.ts`) so a reload still works; compensating controls: the token is only ever sent in a request body (never in a path, query or log), it is bound to one contact and document, it expires, staff can revoke it ("Revoke links"), the CSP allows no inline or third-party script but Turnstile, and closing the tab forgets it |
| V4 API and Web Service | Deny-by-default `ROUTES`; route-coverage and `split.test.ts`; every undeclared method answers 404 with no D1 access; every API answer carries `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` unless a download sets its own (M7.5) | — |
| V5 File Handling | Magic-byte sniffing, streamed bodies, private R2, `attachment`; one `downloadHeaders()` (`default-src 'none'; sandbox`, nosniff, `X-Robots-Tag: noindex`) on every download (M7.5) | — |
| V6 Authentication | Browser Argon2id plus a peppered HMAC; mandatory TOTP with a replay guard; hashed recovery codes; lockout; Turnstile after 3 failures; HIBP k-anonymity; login challenges single-use (M7.5); invite codes counted (M7.5); alerts; break-glass with only-owner guards and an audit read-back (M7.5); a member's own password change (project-10 S-M2: current password, step-up, the sign-in's `acct:` counter and lockout, `RL_SIGNIN`, the same-password check on the server, one guarded batch with the audit row and the `password_changed` alert) | **A password change doesn't void a sign-in challenge issued with the old password** before it: that challenge can still be finished, with the authenticator code, within its 5 minutes (project-10 S-M2; the TOTP step still applies). Password length, strength and breach checks run in the browser only (a consequence of the client-side Argon2id design; mandatory TOTP and lockout compensate; a failed HIBP lookup doesn't block). The portal is single-factor (email magic link, POR-01): single use, 15 minutes, Turnstile, bound to one contact, finance views only for contacts with finance access. The magic link isn't bound to the browser that asked. TOTP accepts the step either side for clock drift (the replay guard keeps each code single-use) |
| V7 Session Management | 32-byte tokens stored as SHA-256; a new token at sign-in; idle and absolute expiry per request; sessions ended on role change, deactivation and reset; a member's own password change ends their other sessions in its batch (this one stays, project-10 S-M2); sign-out everywhere | **Session lengths** follow the owner-approved PRD (ADM-AUTH-05: admin 12 h idle / 7 days; POR-02: portal 30 days idle / 90 days), longer than NIST SP 800-63B-4 suggests (AAL2 1 h / 24 h; AAL1 30 days). Compensating controls: step-up within 10 minutes for sensitive actions, `__Host-` cookies, new-device alerts, sign-out everywhere. Parallel sessions are unlimited, listed and revocable (admin). Regenerating recovery codes needs a TOTP step-up, not the password. The portal keeps no session list (no IP or browser kept, RB-11) |
| V8 Authorization | The 04 §9 matrix in core; `decide()`; step-up and approvals; portal `ClientScope` and `forClient`, with a cross-tenant test for every route that takes an id (Stripe and PayPal Pay included, M7.5) | — |
| V9 Self-contained Tokens | Login and enrolment challenges: HMAC with purpose, expiry and (M7.5) single use; the unsubscribe MAC; webhook signatures verified on raw bytes | The unsubscribe token has no expiry (it can only turn a digest off). Razorpay signs no timestamp (idempotency plus a re-fetch from Razorpay cover replays). **Razorpay's event-id header (`x-razorpay-event-id`) is not signed** (security-10 L5): it only names the `webhook_events` row; the real idempotency is the payment row `rzp_<id>` and the unique `provider_payment_id`, and every ledger write follows a re-fetch from Razorpay, so a changed id can at most queue a verified body twice, which then changes nothing. **PayPal's webhook binds the body by its CRC32** inside the RSA-SHA256-signed message (`<transmission id>|<time>|<webhook id>|<CRC32>`), with **no transmission-time window** and **no certificate-chain check** (security-10 L5; `apps/jobs/src/hooks/paypal.ts`): the certificate URL must be on PayPal's exact hosts and is trusted only after a verified signature, events are idempotent by event id, our checkout id (`custom_id`) must match, and money moves only after a server-side re-fetch of the order or capture, so a replayed or altered event can't mark anything paid. The SES events token is static (rotation in §4) |
| V10 OAuth and OIDC | Not applicable (PayPal client credentials, as a client only) | — |
| V11 Cryptography | Web Crypto; AES-256-GCM TOTP secrets with a random 96-bit IV and the user as AAD; versioned seals and `TOTP_ENC_KEY_PREVIOUS` for rotation (M7.5); HMAC-SHA-256; constant-time compares; 32-byte randoms | — |
| V12 Secure Communication | Cloudflare TLS, HSTS 1 year (jobs too from M7.5), HTTPS-only outbound; minimum TLS 1.2, SSL Full (strict) and Always Use HTTPS on the `techaust.com` zone (done 2026-11-08, Phase 7 L10) | HSTS preload is deferred (owner, 2026-12-12, security-10 L9) |
| V13 Configuration | `secrets.required`; gitleaks; `check-worker-config.mjs` (rate limits per scope from M7.5); the web bindings allow list (M7.5); the `.dev.vars`-in-dist guard | — |
| V14 Data Protection | `no-store` on every API answer; NFR-6 log keys; HMAC'd counter keys (staff `acct:` keys too from M7.5); retention (M7.4); nightly backups encrypted before they leave the runner (done in Phase 7: `scripts/backup-encrypt.sh`, AES-256-CBC under a fresh key wrapped with the owner's RSA public key) | The backup envelope has no MAC and the manifest is unsigned: integrity rests on the S3 IAM policy (security-10 L8; S3 Object Lock or versioning waits for the owner's yes) |
| V15 Secure Coding and Architecture | Exact pins, `minimumReleaseAge`, `allowBuilds`, actions by SHA; the dependency audit with an expiring allow list bound to versions or paths (M7.5); Renovate (owner's yes, before Phase 7) | The lockfile serves as the SBOM |
| V16 Security Logging and Error Handling | Append-only `audit_log` and `access_log`; `onError` logs the class name only; every `catch` reviewed: none fails open on an auth, money, scoping or deletion path | Documented fail-opens: the limiters (V2), the unfinished sign-in marker (a courtesy email), the browser HIBP lookup, access-log and counter writes (never change the answer), start-up warm-up catches. **Outside alerting is not on yet** (planned for Phase 7 L7, not done; security-10 M4 and L6): the owner chose (2026-12-12) a free uptime monitor on the four hosts' health paths plus Workers Logs alerts on errors; it waits for the owner's sign-up. Until then: owner bells for hook failures and stuck jobs |
| V17 WebRTC | Not applicable | — |

**OWASP Top 10:2025 re-map** (replaces the 2021 mapping in [03 §3C.6](03-plan.md)):
- **A01 Broken Access Control (SSRF included):** deny-by-default route tables, `decide()` with step-up and approvals, portal `ClientScope` with cross-tenant tests, finance and step-up enforced again in SQL and triggers, the anonymised-client write lock, state-changing GETs refused across sites (M7.5). Outbound hosts are fixed; the PayPal certificate URL is checked against a host allow list before any fetch.
- **A02 Security Misconfiguration:** `check-worker-config.mjs`, the web bindings allow list, preview URLs off, `PAYMENTS_LIVE_ALLOWED` "false" everywhere, strict CSPs, secure headers on every API. Production `workers_dev` and preview URLs are off in every production config (custom domains only; done at L4/L5, 2026-11-08).
- **A03 Software Supply Chain Failures:** exact pins, `minimumReleaseAge`, `allowBuilds`, SHA-pinned actions, the dependency audit gate with bound, expiring entries, Renovate.
- **A04 Cryptographic Failures:** Web Crypto only; AES-256-GCM with a random IV and AAD, versioned for rotation; HMAC-SHA-256 with purpose prefixes; constant-time compares; peppered password HMAC over browser Argon2id.
- **A05 Injection:** bound D1 parameters, sort columns from enums, the CSV defuser, email header CR/LF stripping, React escaping, the filename helper.
- **A06 Insecure Design:** money moves only after a server-side re-fetch; one-batch writes with the audit row as guard; gap-free numbering; triggers behind every rule; the Free-plan design (one unit of work per message, ≤ 45 statements per batch).
- **A07 Authentication Failures:** mandatory TOTP, lockout, Turnstile after 3 failures, single-use challenges, rate limits, alerts, single-use magic links, break-glass.
- **A08 Software or Data Integrity Failures:** webhooks verified on raw bytes and idempotent; frozen documents with sealed hashes; write-once R2; tampered envelopes refused; append-only logs.
- **A09 Security Logging and Alerting Failures:** `audit_log`, `access_log` (13 months), owner bells for hook-signature failures and stuck jobs, staff alert emails. Outside alerting is still to come (not done at Phase 7 L7): a free uptime monitor and Workers Logs error alerts (owner, 2026-12-12, security-10 M4), Sentry later; a log copy in India (T5).
- **A10 Mishandling of Exceptional Conditions:** every `catch` in Worker code reviewed (about 280); verification returns false on any exception; money batches catch only named refusals and re-throw the rest; unhandled errors give a generic 500 with the class name logged.

---

## 4. Secrets handling

| Secret | Where stored | Who can read | Rotation |
|---|---|---|---|
| `PASSWORD_PEPPER`, `SALT_PEPPER` | Wrangler secret (admin), staging and prod differ | Cloudflare account owner only | **Never routinely** (rotation forces password resets). Rotate only on suspected compromise, with a reset procedure. |
| `PORTAL_KEY_PEPPER` | Wrangler secret (portal), staging and prod differ | Owner | On suspicion. It only HMACs the portal's counter keys (`p:req:`, `p:mail:`, `p:fail:`); sign-in links, client sessions and document links are random tokens stored as SHA-256, so they need no key. Rotating it only resets the counters. (It replaces the planned `MAGIC_LINK_KEY` and `DOC_TOKEN_KEY`, M1.6 LD4.) |
| `SESSION_HMAC_KEY`, `TOTP_ENC_KEY` | Wrangler secrets (admin) | Owner | Yearly or on suspicion. `SESSION_HMAC_KEY` signs only the short-lived login (5-minute) and enrolment (10-minute) challenges (sessions are random tokens stored as SHA-256 hashes), so rotating it needs no key ID: it only cancels sign-ins in progress; to end sessions, use "sign out everyone". `TOTP_ENC_KEY` rotation (M7.5): the current staging key was never shown, so the **first** rotation means break-glass for every member; make the next key with `tools/set-random-secret.ps1 -Clipboard` and keep it in the owner's password manager. After that, seals are versioned; set `TOTP_ENC_KEY_PREVIOUS` to the old value and `TOTP_ENC_KEY` to the new one, and each member's secret is re-sealed under the new key at their next sign-in, invite or step-up; remove `_PREVIOUS` once everyone has signed in (anyone who hasn't then needs break-glass). Steps in `docs/runbooks/incident.md`. |
| Gateway API keys (`RAZORPAY_KEY_ID`/`_SECRET`, `STRIPE_SECRET_KEY`, `PAYPAL_CLIENT_ID`/`_SECRET`) | Wrangler secrets on the **admin finance Worker** only | Owner | Yearly or on staff change. **Test keys only until L9** (`PAYMENTS_LIVE_ALLOWED` "false"). Stripe **restricted key** with minimal permissions. |
| Gateway webhook secrets (`RAZORPAY_WEBHOOK_SECRET`, `STRIPE_WEBHOOK_SECRET`, `PAYPAL_WEBHOOK_ID`) and the optional `RAZORPAY_WEBHOOK_SECRET_PREVIOUS`, `STRIPE_WEBHOOK_SECRET_PREVIOUS` | Wrangler secrets on the **jobs** Worker | Owner | Yearly or on suspicion: put the old value in `_PREVIOUS` (both are accepted), change the secret at the gateway and here, then remove `_PREVIOUS` |
| SES IAM access key (`SES_ACCESS_KEY_ID`, `SES_SECRET_ACCESS_KEY`; staging user `techaust-ses-sender-staging`, `ses:SendEmail` from `*@techaust.com` in ap-south-1 only) | Wrangler secret (jobs) | Owner | 90 days (calendar reminder + a cron alert from key age); staging key created 2026-10-23 |
| `SES_EVENTS_TOKEN` (and the optional `SES_EVENTS_TOKEN_PREVIOUS` during a rotation) | Wrangler secret (jobs) + the EventBridge connection | Owner | Yearly: set `_PREVIOUS` to the old value, change the connection, then remove `_PREVIOUS` |
| `TURNSTILE_SECRET` | Wrangler secret (web; admin and portal from M2.4b) | Owner | On suspicion |
| `FORMS_IP_PEPPER` | Wrangler secret (web), base64 of 32 random bytes | Owner | On suspicion (rotating it only restarts the per-address form counters) |
| `TOTP_ENC_KEY_PREVIOUS` | Wrangler secret (admin), only during a `TOTP_ENC_KEY` rotation | Owner | Removed once every member has signed in after the rotation (see `TOTP_ENC_KEY` above; `docs/runbooks/incident.md`) |
| `ERASURE_HASH_KEY` | Wrangler secret on the **admin API** Worker (its only secret) and on **jobs**, the same value on both (M7.4, 08-C RB-46) | Owner | **Never routinely**: it keys the `h:` hashes of erased addresses (suppressions, `erased_hash`, `subject_hash`), so a new key makes the stored hashes unmatchable. On suspicion only, with a planned re-key. A missing key fails closed |
| `UNSUBSCRIBE_KEY` | Wrangler secret (jobs) | Owner | On suspicion: rotating it voids the one-click unsubscribe links in digests already sent (the next digest carries new ones) |
| `CF_ANALYTICS_TOKEN` | Wrangler secret (jobs): a Cloudflare API token with Account Analytics read only, for `usage.daily` (M7.5) | Owner | Yearly or on suspicion (`scripts/set-cf-analytics-token.ps1`); a missing or refused token rings the owners' bell |
| `CF_API_TOKEN_STAGING` (**created 2026-10-06** by the owner: Workers Scripts/D1/Queues edit + Account Settings read; no zone/DNS) + `CLOUDFLARE_ACCOUNT_ID` | GitHub repo secrets | `deploy-staging.yml` only (never exposed to fork PRs) | Yearly; least privilege |
| `CF_API_TOKEN_PROD`, `CF_API_TOKEN_BACKUP` (Phase 7) | GitHub repo secrets | `deploy-prod.yml` / `backup.yml` only (repo write access = Owner) | Yearly; least privilege per token |
| Local `wrangler login` (OAuth) | The owner's machine (`%APPDATA%\xdg.config\.wrangler`) | Local CLI only | `wrangler logout` to revoke |
| AWS (backups) | **No stored keys**: GitHub OIDC → IAM role (`s3:PutObject` on the backup prefix only) | — | n/a |
| `CF_ACCESS_BENCH_CLIENT_ID`, `CF_ACCESS_BENCH_CLIENT_SECRET` | GitHub repo secrets: the Access service token for the staging CPU benchmark (names only here) | The owner-only benchmark workflow (never fork PRs) | With the token's duration (1 year) or on suspicion |
| `CF_ACCESS_DEPLOY_CLIENT_ID`, `CF_ACCESS_DEPLOY_CLIENT_SECRET` | GitHub repo secrets: the Access service token `staging-deploy-check` for the health check after each staging deploy (`docs/runbooks/access-staging.md` Part 4) | `deploy-staging.yml` only (never fork PRs) | With the token's duration (1 year) or on suspicion |
| `BACKUP_PUBLIC_KEY_PEM` | GitHub variable of the `backup` environment: the owner's RSA public key (at least 4096 bits). Public, so not a secret, but changing it changes who can open the backups | `backup.yml` | Only with a new key pair (below) |
| Backup **private key** (`backup-private.pem`, the RSA key that opens the backups; there is no `age` identity) | **Offline**: the owner's `Backup-Keys` folder, never read by any agent; opened only by `scripts/backup-decrypt.ps1`, run by the owner | Owner only | Only if exposed: a new key pair, `BACKUP_PUBLIC_KEY_PEM` replaced, and the retained backups re-encrypted |
| Bank details | D1 (`bank_accounts`), entered by the Owner in Settings | Owner (full), Accountant (masked) | n/a |

**Rules:**
- **Never commit secrets.** `.env.example` and `.dev.vars.example` list names only. `.dev.vars` and `.env*` are git-ignored. gitleaks scans the full git history in CI (a local pre-commit hook is optional and not yet installed), and GitHub secret scanning with push protection is on (2026-11-08): a push holding a recognised live key is refused.
- I will **never** read your `CREDENTIALS` folder. When a secret is needed, I give you the exact `wrangler secret put NAME --env staging` command and **you** paste the value into your terminal.
- Gateway keys can't be entered in the admin UI (ADM-SET-06). The UI shows only "configured / missing" and the mode.
- Owner accounts on Cloudflare, GitHub, AWS, Razorpay, Stripe, PayPal, Zoho and the domain registrar all use **2FA with an authenticator app or passkey**, and recovery codes stored offline.

---

## 5. Incident response (VERIFY WITH CA/LEGAL for the legal timelines)

| Step | Action | Timing |
|---|---|---|
| 1 Detect | Sentry or uptime alert, an anomaly in the audit/access log, a webhook-failure spike, a client report | — |
| 2 Contain | Revoke sessions (`sign out everyone`), rotate the affected secrets, put admin behind Cloudflare Access, disable affected routes via feature flag, roll back the Worker | Immediately |
| 3 Assess | What data, whose, how many people, since when; preserve logs (export `access_log` and `audit_log`) | Within hours |
| 4 Report: CERT-In | If the incident is a reportable type under the 2022 CERT-In Directions (a proprietorship is covered: Settled by the lead on the safest reading, 08-C RB-14), report to incident@cert-in.org.in | **Within 6 hours** of noticing |
| 5 Report: DPDP Board | A personal-data breach: a brief intimation "without delay", then a **detailed report within 72 hours** (DPDP Rule 7; core duties from **13 May 2027**) | 72 h |
| 6 Notify affected people | Plain-language notice: what happened, likely impact, what we did, what they can do, contact | Without delay |
| 7 Notify clients (as processor) | Where client-system data is involved: notice to the client within 24 h of confirmation, with the information they need for their own reports | ≤ 24 h |
| 8 EU/UK | If EU/UK personal data is affected: supervisory authority within 72 h (GDPR Art. 33), where we are controller | 72 h |
| 9 Recover and learn | Fix the root cause; post-incident review; update this document | Within 2 weeks |

**Templates** for steps 4–7 are drafted in M7.5 (runbooks, [09](09-roadmap.md)) and kept in `docs/runbooks/incident.md`.

---

## 6. Backup, restore and rollback runbooks

### 6.1 What is backed up

| Data | Mechanism | RPO | Retention |
|---|---|---|---|
| D1 (all tables) | **D1 Time Travel** (built-in, point-in-time) | Minutes | 7 days (Free) |
| D1 (all tables) | **Nightly `wrangler d1 export`** → age-encrypt → S3 Mumbai (versioning + Object Lock, governance mode) | 24 h | 90 daily copies (all tables) + the first-of-month copy for **10 years, finance/GST tables only** (invoices, notes, receipts, payments, ledger, audit of those; no leads or contacts), owner decision 2026-10-07 so erased personal data leaves every backup within 90 days; the `documents` table also holds proposals and estimates, so the monthly copy must leave them out (T7 follow-up F1, before Phase 7) (GST ≥ 8 years; VERIFY WITH CA/LEGAL) |
| R2 documents (frozen PDFs, snapshots) | Weekly sync of new objects → S3 Mumbai (encrypted) via GitHub Actions | 7 days (the documents can also be re-rendered from D1 snapshots) | 10 years |
| R2 client files | Weekly incremental sync → S3 | 7 days | While the client is active + 1 year (data-processing note) |
| Code and config | GitHub (+ the local clone) | Each commit | Forever |
| Secrets | **Not backed up by the system**; listed in the owner's password manager | — | — |

### 6.2 Restore runbook: D1 (summary; the full step-by-step version goes in `docs/runbooks/restore.md` in M7.5, runbooks)
1. **Decide the scope:** a single-table or row mistake within 7 days → **Time Travel**. A disaster, or anything older than 7 days → **S3 backup**.
2. **Time Travel:** it restores **in place only** (the whole database moves back; there is no restore into a copy). Note the current bookmark first (`wrangler d1 time-travel info techaust-prod`), restore to the chosen timestamp (`wrangler d1 time-travel restore techaust-prod --timestamp=<ISO>`), export the rows you need, then restore back to the saved bookmark and re-apply the exported rows. This is a production action and needs the owner's approval.
3. **S3 restore:**
   - (a) download the chosen `db-YYYYMMDD.sql.age` from S3 (AWS console or CLI on the owner's machine)
   - (b) `age -d -i <offline identity> -o db.sql db-YYYYMMDD.sql.age` on the owner's machine
   - (c) `wrangler d1 create techaust-restore-YYYYMMDD`
   - (d) `wrangler d1 execute techaust-restore-YYYYMMDD --remote --file=db.sql`
   - (e) verify: row counts per table, latest invoice number per series, ledger totals vs the last known report, audit-log tail
   - (f) either point the Workers' `DB` binding to the restored database (a config change + approved prod deploy) or copy the needed rows back
   - (g) record the incident in the audit log and the runbook log
4. **Quarterly restore drill** (NFR-7, RTO ≤ 4 h): restore the latest backup to a scratch D1, run the verification script (`pnpm drill:verify`), write the result (date, duration, issues) into `docs/runbooks/drill-log.md`, then delete the scratch DB. **The first drill is part of the Phase 7 launch checklist (L7, [09](09-roadmap.md)).**

### 6.3 Code rollback
- `wrangler rollback --name techaust-platform-<app> --env production` (to the previous version), run by the owner locally or through a manual workflow. Migrations are backward-compatible ([05 §5.5](05-architecture.md)), so code rollback never needs a DB rollback.
- Cut-over (Phase 7 L8; owner, 2026-11-03): the old `techaust-web` Worker is **deleted** before `techaust.com` is attached to the new `web` Worker, so there is no fallback to the old site. A problem after the cut-over is fixed forward, or the new `web` Worker is rolled back to its previous version as above.

---

## 7. Compliance register and the "VERIFY WITH CA/LEGAL" list

### 7.1 GST and invoicing (VERIFY WITH CA): defaults in the software

Implemented as editable settings in `packages/core/src/schemas/settings.ts` and seeded into D1 in M1.3. Company identity (legal name, GSTIN, address) and bank details are not seeded: the Owner enters them in the admin (M3.1), because the repository is public. Of the rows below, G-1, G-2, G-3, G-5, G-6, G-8 to G-12 (G-11's annual-return date arrives with M4/M5), G-14, G-15 and G-18 are settings today; the rest arrive with M4.2 (tax engine) and M5.5 (GST exports).

| # | Topic | Default in the software ([08-A](08-research-appendix/A-gst-invoicing.md)) | Confidence |
|---|---|---|---|
| G-1 | GST rate | 18 % on all our services (CGST 9 + SGST 9, or IGST 18); exports under LUT 0 % | High |
| G-2 | SAC codes | 998314 build/web/app/AI/UI-UX · 998313 consulting/AMC/support/fractional CTO · 998315 hosting · 998316 managed infra · 6 digits printed | Med |
| G-3 | Numbering | `TH/{INV,EXP,CN,DN,RV,RF}/2627/0001` (≤ 16 chars, A–Z 0–9 `/` `-`), reset 1 April, gap-free, never reused; voided numbers reported as cancelled (GSTR-1 Table 13). Proforma `TH/PI/…` and Payment Receipt `TH/RCT/…` are not GST documents. The Estimate `TH/EST/…` and Proposal `TH/PRP/…` series are non-GST too, with the same format rules. | High |
| G-4 | Invoice contents | All Rule 46 fields; "ORIGINAL FOR RECIPIENT"; reverse charge "No"; authorised-signatory block (no digital signature needed for an electronic invoice) | High |
| G-5 | Timing | Within 30 days of completing a service (alert at day 25); care plans/retainers on or before the payment due date (continuous supply) | High |
| G-6 | Advances | Default: Proforma → on payment, an auto **Tax Invoice** for the amount received. Optional modes: tax invoice upfront; Receipt Voucher (Rule 50) + Refund Voucher (Rule 51). Also selectable per client/document ("invoice first" for clients who pay only against a tax invoice). | Med |
| G-7 | Place of supply | WB (19) → CGST+SGST; other states → IGST; unregistered → the address state (none → WB); overseas → export | High |
| G-8 | Exports | LUT mode needs a saved ARN for the FY; full Rule 46 endorsement text; country of destination; INR value + rate | High |
| G-9 | FX | FBIL/RBI reference rate on the invoice date, stored and frozen | Med |
| G-10 | Rounding | Integer paise; tax per line per tax head, half-up; grand total to the nearest ₹1 with a Round-off line; USD not rounded | Med |
| G-11 | Credit/debit notes | Debit notes for upward corrections; credit-note **hard block** after 30 Nov following the FY **or the annual-return filing date, if earlier** (owner decision 2026-10-07; needs an `annualReturnFiledAt` input, arriving with M4/M5); IMS / ITC-reversal status tracked | High |
| G-12 | Realisation (FEMA 2026) | Warn at 9 months; escalate at 12 months + 15 days (IGST + interest under LUT); FIRA/FIRC per receipt; archive PayPal FIRAs; monthly EDF list | Med |
| G-13 | Returns | QRMP default; GSTR-1 Offline-Tool-compatible exports (b2b, b2cl, b2cs, exp, cdnr, cdnur, hsn b2b/b2c, docs); GSTR-3B is hard-locked to GSTR-1, so the exports must be right first time | Med |
| G-14 | E-invoicing | Off (AATO ≤ ₹5 Cr assumed); IRN/QR fields ready behind a flag | High |
| G-15 | Retention | 10 years default (≥ 8 years from FY end; s.36); no hard deletes; edit/void log | Med |
| G-16 | Supplier name | Trade name in the header + "Legal name: ‹proprietor› (Proprietor)", GSTIN, the registered address exactly as on the GST certificate | Med |
| G-17 | TDS | Manual adjustment, section "393(1) [old 194J]" (Income-tax Act 2025), tracked as TDS receivable | Med |
| G-18 | Gateways | Warn above ₹25 lakh per cross-border gateway transaction; never surcharge UPI MDR | Med |
| G-19 | Out of scope at launch | Purchase side: RCM self-invoices for imported services (foreign SaaS/cloud), gateway GST invoices for ITC: **ask your CA how you handle these today** | — |

### 7.2 Questions for an optional one-hour CA review
All 15 questions are in [08-A, the last section](08-research-appendix/A-gst-invoicing.md). The five most important:
1. Is our AATO definitely ≤ ₹5 Cr (no e-invoicing)?
2. Is the **LUT for FY 2026-27** filed? If not, how do we treat exports since 1 April 2026?
3. Is the SAC mapping (G-2) right?
4. Is a tax invoice on receipt of an advance acceptable instead of a receipt voucher?
5. **FEMA 2026 EDF:** does it apply to every export invoice, including Stripe/PayPal receipts? Do we need an IEC? How do we file with our bank?

### 7.3 Data protection and legal (VERIFY WITH CA/LEGAL)

| # | Topic | Position taken ([08-B](08-research-appendix/B-dpdp-legal.md)) |
|---|---|---|
| L-1 | Law in force today | IT Act s.43A + SPDI Rules 2011 (privacy policy + Grievance Officer replying within 1 month) **until 13 May 2027**; CERT-In 2022 Directions (6-hour reporting, 180-day logs) |
| L-2 | DPDP timeline | Rules notified 13 Nov 2025; Consent Managers 13 Nov 2026; **core duties 13 May 2027** (notice, security, breach, rights, retention). We build to them now. |
| L-3 | Legal basis | Enquiries, client contacts and invoices: "voluntarily provided for a specified purpose" (s.7(a)) + legal obligation. GA4 and marketing: **consent**, with consent receipts stored. |
| L-4 | Notice | Itemised and standalone; English, with Eighth Schedule languages on request ([07-A §1](07-content-appendix/A-legal-pages.md)) |
| L-5 | Rights | Access, correction, erasure, withdrawal, nomination, grievance; we respond within 30 days (the law allows up to 90); DSR workflow in the admin |
| L-6 | Retention | Leads 12 months; security logs 13 months (Rule 6: 1 year; CERT-In: 180 days); financial records 10 years; legal holds |
| L-7 | Cross-border | Allowed (no restricted countries notified); disclosed in the privacy notice; D1 has no India region |
| L-8 | GDPR | Probably applies when marketing to EU/UK clients (Art. 3(2)). Whether an Art. 27 representative is needed is a lawyer question. EU/UK section in the privacy notice. |
| L-9 | Cookies | GA4 only after consent; Reject as easy as Accept; Consent Mode v2 default denied |
| L-10 | Advertising | No unsubstantiated claims; "+ GST" next to prices; no false urgency (CCPA 2022, dark-patterns guidelines 2023); claims register ([07 §1.4](07-content.md)) |
| L-11 | E-contracts | Click-to-accept is valid (Contract Act + IT Act s.10A); the evidence pack (hash, IP, time, verified email, certificate); BSA s.63 certificate if ever needed in court; **West Bengal stamp duty on e-accepted proposals is an open question** |
| L-12 | Website terms | Indian law; Balurghat courts (or Kolkata); website liability capped at ₹10,000; arbitration belongs in the client MSA |
| L-13 | Refunds | Draft policy ([07-A §3](07-content-appendix/A-legal-pages.md)); refunds to the original method (RBI PA Directions 2025) |
| L-14 | E-Commerce Rules 2020 | Possibly applicable. One combined Grievance Officer block covers SPDI, DPDP and E-Com. |
| L-15 | Accessibility | WCAG 2.2 AA; watch the **draft RPwD Amendment Rules 2026** (IS 17802; an 18-month deadline for firms under ₹500 Cr if finalised) |
| L-16 | Identity on the site | Trade name + "sole proprietorship, Balurghat, West Bengal" + the Grievance Officer's name; **no GSTIN on the website** (owner decision); full postal address on Contact and legal pages only |
| L-17 | Trademark and font licences | New identity "Patina" (ADR 0013): trademark search and filing not done (U-8). Fonts are SIL OFL 1.1: using them in a logo is allowed, the outlined wordmark is artwork; licence texts ship in `packages/ui/fonts/LICENSES.md` |

**Questions for an optional one-hour lawyer review:** the 15 questions in [08-B](08-research-appendix/B-dpdp-legal.md). The most important:
1. Does CERT-In apply to a sole proprietorship?
2. Does one combined Grievance Officer block satisfy SPDI, DPDP and the E-Commerce Rules?
3. Should disputes go to Balurghat or Kolkata courts, and should the MSA use arbitration?
4. Is West Bengal stamp duty due on e-accepted proposals?
5. Is a GDPR Art. 27 representative needed?
6. What is the legal basis for passive visitor and security data (IP, device) under DPDP? It is currently written as s.7(a) (VERIFY WITH CA/LEGAL).

### 7.4 What to look for if you do bring in professionals later
- **CA:** GST for **exports of services** (LUT, refunds of unutilised ITC, FIRC/EDF practice), comfortable with QRMP and the GSTR-1 Offline Tool; ideally works with IT/software clients. An hourly or fixed-fee review of §7.1–7.2 should take about an hour with these documents.
- **Lawyer:** technology/data-protection practice (DPDP + GDPR), contract drafting (MSA, DPA, proposal terms), familiar with Calcutta High Court commercial matters.

---

## 8. Launch gates (checked in Phase 7)

| Gate | Condition | Owner action |
|---|---|---|
| S-1 | Security review of every milestone done; no open high-severity findings | Approve |
| S-2 | All secrets set per environment; the prod token used only by `deploy-prod.yml`; 2FA on all owner accounts | Confirm |
| S-3 | First **restore drill** completed and logged | Approve |
| S-4 | DNS: SPF/DKIM/DMARC for SES, CAA, minimum TLS 1.2: **each change approved individually** | Approve each |
| C-1 | Legal pages published with version and date; the S3 page stays off | Approve the text |
| C-2 | Tax defaults reviewed by you (and optionally a CA); **LUT ARN for the current FY saved** before any export invoice | Decide on a CA review; file the LUT |
| C-3 | `PAYMENTS_LIVE_ALLOWED=true` **only after your explicit go-live approval**; live keys set by you | Approve go-live |
| C-4 | SES out of the sandbox (your request to AWS) | Request |

---

## Change log

| Date | Change |
|---|---|
| 2026-10-06 | Phase 4 approved. |
| 2026-10-07 | Quality pass: status column on §0 and a new U-9 (57th GST Council re-check); FEMA and UPI items re-worded (VERIFY WITH CA); staging Workers threat row and the Access secret names; break-glass and Time Travel restore steps corrected; §3 checklist ticked for what M1.2 and M1.3 built; §7.1 notes which defaults are settings today and adds the estimate and proposal series; runbook references point to M7.5 and L7. Owner decisions: the long-term backup holds finance/GST tables only (§6.1); G-11 also stops at the annual-return filing date (VERIFY WITH CA/LEGAL). |
| 2026-10-17 | §4: `SESSION_HMAC_KEY` rotation reworded for the M1.4 design (it signs only short-lived challenges; sessions are hashed random tokens, so no key ID is needed). |
| 2026-10-22 | §3.2 session wording matches M1.5 (a new session at every sign-in, sessions ended on role change, deactivation or reset; no token change on step-up); §4 secrets table lists the portal's one secret `PORTAL_KEY_PEPPER` (M1.6) in place of the planned `MAGIC_LINK_KEY` and `DOC_TOKEN_KEY`. |
| 2026-11-07 | M7.5 (review 1, L52): §4 the first `TOTP_ENC_KEY` rotation needs break-glass (the current key was never shown). M7.5: §3.6 the ASVS 5.0.0 L2 table with its recorded deviations (session lengths kept as approved in the PRD, single-factor portal, browser-side password rules, the limiter fail-opens, `'wasm-unsafe-eval'`, Trusted Types later) and the OWASP Top 10:2025 re-map; §4 `TOTP_ENC_KEY` rotation through `TOTP_ENC_KEY_PREVIOUS`, the unused `BUILD_SNAPSHOT_TOKEN` row removed; §5 step 4 cites 08-C RB-14 (settled). |
| 2026-12-13 | final-sweep-10 S-L6: §3.2 and §3.6 (V6, V7) describe a member's own password change (project-10 S-M2) and its residual risk (a sign-in challenge issued with the old password can still be finished within 5 minutes). |
