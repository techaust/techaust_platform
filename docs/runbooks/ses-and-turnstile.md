# Runbook: email (Amazon SES) and spam protection (Turnstile) for staging (M2.4, owner checklist)

**Why:** from M2.4 the website's contact and quote forms create leads and send two emails: a "we've received your request" email to the visitor and an alert to you. Amazon SES sends them; Cloudflare Turnstile keeps bots out of the forms.

**What this covers:** staging only. SES stays in its **sandbox**, so it can send only to addresses you have verified (your test inboxes) and at most 200 emails a day. Leaving the sandbox (production access), DMARC tightening and the production Turnstile widget come in Phase 7, with you.

**Never:**
- paste a secret key into the chat (the scripts below take them with hidden input)
- change or delete any existing DNS record of `techaust.com` (the Zoho mail records and the live site's records stay as they are)
- touch the live Worker **`techaust-web`**

**Order:** Parts 1–4 any time; Part 5 (the scripts) **before the M2.4 PR merges**, because the staging deploy fails while the Workers' new secrets are missing. I'll remind you.

Sources: AWS docs "Creating and verifying identities in Amazon SES", "Easy DKIM", "Using a custom MAIL FROM domain", "Moving out of the SES sandbox"; Cloudflare docs "Turnstile: get started", "Server-side validation". The screens' names can shift slightly; if one doesn't match, tell me what you see.

---

## Parts 1 and 2: ✅ done before M2.4 (lead check 2026-10-23)

You had already verified `techaust.com` in SES. Your custom MAIL FROM domain is **`noreply.techaust.com`** (not `mail.`, as the steps below assumed; the code doesn't depend on it). Public DNS lookups through Cloudflare's resolver on 2026-10-23 matched SES's three record files exactly:
- the three DKIM CNAMEs `…._domainkey.techaust.com` → `….dkim.amazonses.com` (DNS only, not proxied, as they must be)
- `noreply.techaust.com` MX `10 feedback-smtp.ap-south-1.amazonses.com` and TXT `v=spf1 include:amazonses.com ~all` (the `ap-south-1` in the MX shows the identity is in Mumbai)
- `_dmarc.techaust.com` `v=DMARC1; p=none; rua=…@dmarc-reports.cloudflare.net` (SES's minimum plus Cloudflare's DMARC reports; stays `p=none` until Phase 7)
- Zoho's MX and SPF on `techaust.com` are untouched. The old `amazonses:…` TXT on `techaust.com` is a leftover verification record from SES's older method: harmless, keep it.

The steps below are kept for reference (a second domain, or a rebuild).

## Part 1. SES: the sending domain (about 10 minutes, then a wait for DNS)

1. Sign in to **https://console.aws.amazon.com** with your AWS account (not a work-in-progress IAM user).
2. Top right, the region menu: choose **Asia Pacific (Mumbai) ap-south-1**. Everything below happens in this region.
3. In the search bar type **SES** and open **Amazon Simple Email Service**.
4. Left menu: **Configuration → Identities** → **Create identity**.
   - Identity type: **Domain**
   - Domain: `techaust.com`
   - Tick **Use a custom MAIL FROM domain**; MAIL FROM domain: `mail` (it shows `mail.techaust.com`); Behavior on MX failure: **Use default MAIL FROM domain**
   - **Verifying your domain** → Advanced DKIM settings: **Easy DKIM**, DKIM signing key length **RSA_2048_BIT**; leave **Publish DNS records to Route53** unticked (your DNS is at Cloudflare); **DKIM signatures** enabled
   - Click **Create identity**.
5. The identity page now lists DNS records: **three CNAME records** (DKIM) and, under **Custom MAIL FROM domain**, **one MX and one TXT record**. These are public values, not secrets.
6. **Stop here and send me a screenshot of those records** (or copy their Name/Type/Value into the chat). I check them against what we expect before anything is added to your DNS.

## Part 2. DNS records at Cloudflare (about 5 minutes; only after my check and your yes)

This adds five records to `techaust.com`. It changes nothing for your existing Zoho mail or the live site: the DKIM records have their own names (`…._domainkey`), and the MAIL FROM records sit on the new name `mail.techaust.com`.

1. First check that nothing named `mail` exists yet: Cloudflare dashboard → **techaust.com** → **DNS → Records**, search `mail`. If a record named exactly `mail.techaust.com` already exists, **stop and tell me**.
2. For each of the five records: **Add record**, choose the Type, paste the Name and the Value exactly as SES shows them, and:
   - CNAME records: **Proxy status off** (grey cloud, "DNS only"). This matters: a proxied DKIM record fails.
   - MX record: Mail server = the value SES shows (`feedback-smtp.ap-south-1.amazonses.com`), Priority **10**.
   - TXT record: the SPF value SES shows (`v=spf1 include:amazonses.com ~all`).
   - TTL: **Auto**. **Save**.
3. Back in the SES identity page, wait until **DKIM configuration** says **Successful** and the identity says **Verified** (usually under an hour; up to 72 hours). The MAIL FROM status should also turn **Successful**.

## Part 3. SES: the configuration set and your test inboxes (about 5 minutes)

**A. Configuration set** (groups the emails so we can track them later)
1. SES left menu: **Configuration → Configuration sets** → **Create set**.
2. Name: `techaust-transactional`. Leave the other settings as they are. **Create set**.

**B. Test inboxes** (the only addresses staging can email while SES is in the sandbox)
1. SES left menu: **Configuration → Identities** → **Create identity** → Identity type **Email address**.
2. Enter a test inbox you control, for example `admin@techaust.com`, and **Create identity**. Open that inbox and click the link in Amazon's email.
3. Repeat for each test inbox (two is enough, for example `admin@techaust.com` and a personal Gmail).
4. Tell me the verified addresses (an email address isn't a secret). They go into the staging setting `EMAIL_ALLOWED_RECIPIENTS`; staging refuses to email any other address.

## Part 4. AWS: a user that can only send email (about 10 minutes)

Workers can't sign in to AWS the modern way, so they need an access key. This user can do one thing only: send email from an `@techaust.com` address in Mumbai.

1. AWS search bar: **IAM** → left menu **Users** → **Create user**.
2. User name: `techaust-ses-sender-staging`. Leave **Provide user access to the AWS Management Console** unticked. **Next**.
3. Permissions options: **Attach policies directly** → **Create policy** (opens a new tab) → **JSON** tab → replace everything with:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "SendFromTechaustInMumbaiOnly",
      "Effect": "Allow",
      "Action": "ses:SendEmail",
      "Resource": "*",
      "Condition": {
        "StringLike": { "ses:FromAddress": "*@techaust.com" },
        "StringEquals": { "aws:RequestedRegion": "ap-south-1" }
      }
    }
  ]
}
```

4. **Next** → Policy name `techaust-ses-send-only` → **Create policy**. Close that tab.
5. Back on the user tab: click the refresh button, search `techaust-ses-send-only`, tick it, **Next** → **Create user**.
6. Open the user → **Security credentials** tab → **Access keys** → **Create access key** → use case **Application running outside AWS** → **Next** → description `cloudflare-jobs-staging` → **Create access key**.
7. The page shows an **Access key** (starts with `AKIA`) and a **Secret access key** (shown **only once**). **Keep this page open** and go to Part 5 B. **Don't paste either into the chat.**

The key is rotated every 90 days (08); I'll remind you. The steps are in [Part 8](#part-8-rotate-the-ses-sending-key-every-90-days-about-15-minutes).

## Part 5. Store the secrets on the staging Workers (about 5 minutes; before the M2.4 PR merges)

Both scripts take values with hidden input or make them on your PC, hand them straight to Cloudflare, and print one line starting with `RESULT:`. Copy back **only that line**.

**A. Turnstile widget and the website's two secrets**
1. Cloudflare dashboard → the **Techaust Technologies** account → left menu **Turnstile** (under Application security, or search "Turnstile") → **Add widget**.
   - Widget name: `techaust-staging-forms`
   - Hostname management → **Add hostnames**: `techaust-platform-web-staging.techaust-technologies-153.workers.dev` (only this one)
   - Widget mode: **Managed**
   - Pre-clearance: **No**
   - **Create**.
2. The page shows a **Site Key** (public: send it to me in the chat, it goes into the code) and a **Secret Key** (keep the page open; **don't paste it into the chat**).
3. Press the **Windows key**, type `powershell`, open **Windows PowerShell**, paste this line and press **Enter**:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "D:\Business\1. Parent Project\TecHaust Technologies\Application\techaust_platform\.logs\owner\m2.4-web-secrets.ps1"
```

4. It asks for the Turnstile **Secret Key**: copy it from the Cloudflare page and paste it (the typing stays hidden), **Enter**. It also makes a random `FORMS_IP_PEPPER` (used to hash visitors' addresses) by itself.
5. Copy back the `RESULT:` line.

**B. The SES sending key for the jobs Worker**
1. In PowerShell, paste this line and press **Enter**:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "D:\Business\1. Parent Project\TecHaust Technologies\Application\techaust_platform\scripts\set-ses-keys.ps1"
```

2. It asks for the **Access key** (`AKIA…`), then the **Secret access key**: copy each from the AWS page and paste it, **Enter**.
3. Copy back the `RESULT:` line. You can then close the AWS page.

If a result says you are not logged in to Cloudflare, run these two lines one at a time (a browser window opens; approve it), then the script again:

```powershell
cd "D:\Business\1. Parent Project\TecHaust Technologies\Application\techaust_platform\apps\jobs"
```

```powershell
node .\node_modules\wrangler\bin\wrangler.js login
```

## Part 6. The test on staging (after the merge)

1. Open the staging website (Cloudflare Access asks you to sign in, as usual), go to **Contact**, and send a message from one of your verified inboxes.
2. Do the same on **Get a quote**.
3. Each time: the thank-you page shows a reference like `L-7K3Q9`; within a minute your inbox gets the acknowledgement and `LEAD_ALERT_TO` gets the alert. Tell me what arrived; I check the lead rows and the email log on staging.

## Later (Phase 7, with you)
- **SES production access** (AWS → SES → Account dashboard → **Request production access**), so the visitor's acknowledgement reaches any address.
- A production IAM user and key, the production Turnstile widget on `techaust.com`, and the production queue.
- DMARC: check the existing `_dmarc.techaust.com` record, then move from `p=none` to `quarantine` after a few weeks of clean reports.

## Part 7. Let the email logo through Access on staging (owner decision 2026-10-23; about 3 minutes)

The emails load the logo from `https://techaust-platform-web-staging.techaust-technologies-153.workers.dev/brand/…`. Email apps can't sign in to Access, so this one folder (public logo files only) gets a **Bypass**; everything else on staging stays locked.

1. Open **https://one.dash.cloudflare.com** and pick the **Techaust Technologies** account.
2. Left menu: **Access controls → Applications** → **Add an application** → **Self-hosted**.
3. Application name: `web-staging public logos`.
4. **Add public hostname** (or "Destination"): choose the domain `techaust-platform-web-staging.techaust-technologies-153.workers.dev` (if it's offered as a subdomain + domain pair, pick `techaust-technologies-153.workers.dev` as the domain and type `techaust-platform-web-staging` as the subdomain), and in **Path** type `brand/*`. If the workers.dev name can't be chosen at all, stop and tell me.
5. **Access policies** → **Create new policy**: name `Public logos`, Action **Bypass**, Include selector **Everyone**. Save the policy and make sure it's the only policy on this application.
6. Leave session settings as they are; **Save** the application.
7. Check: open a private browser window at `https://techaust-platform-web-staging.techaust-technologies-153.workers.dev/brand/logo-email-badge@2x.png`. Before the M2.4 deploy it shows a "not found" page (not the Access sign-in); after the deploy, the logo. The home page in the same private window must still show the Access sign-in.

## Part 8. Rotate the SES sending key every 90 days (about 15 minutes)

The staging key of `techaust-ses-sender-staging` was made on 2026-10-23, so **the next rotation is due by about 2027-01-21**, then every 90 days from the day you make the new key (08). You make a second key first, switch the jobs Worker to it, check that email still works, and only then switch the old key off. An IAM user can hold two keys at once, so email keeps working throughout.

**Pick a quiet time** (no one filling in a form, no invoice being sent). The two secrets are stored one after the other, and each store goes live at once. An email sent in the few seconds between them uses a new key ID with the old secret: SES refuses it, and that refusal is not retried, so that one email fails. Part 8 C checks for this.

**A. Make the new key in AWS**
1. Sign in to the AWS console (the TecHaust account), region **Asia Pacific (Mumbai) ap-south-1**.
2. Search bar: **IAM** → left menu **Users** → `techaust-ses-sender-staging` → **Security credentials** tab.
3. Under **Access keys** you see the current key (status **Active**). Note its **Access key ID** (starts with `AKIA`) for step D; keep it to yourself.
4. **Create access key** → use case **Application running outside AWS** → **Next** → description `cloudflare-jobs-staging-<today's date>`, for example `cloudflare-jobs-staging-2027-01-20` → **Create access key**.
   - If the button is greyed out, the user already has two keys: stop and tell me.
5. The page shows the new **Access key** and the **Secret access key** (shown **only once**). **Keep this page open. Don't paste either into the chat.**

**B. Store it on the staging jobs Worker** (the same script as Part 5 B)
1. Press the **Windows key**, type `powershell`, open **Windows PowerShell**, paste this line and press **Enter**:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "D:\Business\1. Parent Project\TecHaust Technologies\Application\techaust_platform\scripts\set-ses-keys.ps1"
```

2. It asks for the **Access key**, then the **Secret access key**: copy each from the AWS page, paste it (the typing stays hidden), **Enter**.
3. Copy back **only** the `RESULT:` line. If it says you are not logged in, use the two login lines at the end of Part 5, then run the script again.
4. Close the AWS page only after `RESULT: SES_ACCESS_KEY_ID and SES_SECRET_ACCESS_KEY stored on techaust-platform-jobs-staging; nothing to paste anywhere`.
   - `RESULT: FAILED storing SES_SECRET_ACCESS_KEY … stored before it: SES_ACCESS_KEY_ID`: the new key ID is stored but the secret is still the old one, so **no email can be sent** until it is fixed. Run the script again straight away with the same new key (the AWS page is still open), then tell me both result lines.
   - A `FAILED` that says nothing was stored (the shape of a key, or wrangler says you are not logged in): the old key is still in use. Copy the key again, or log in as at the end of Part 5, and run the script again.
   - Any other result: tell me the result line before doing anything else.

**C. Check that email still works (I check the records)**
1. Open the staging website (Access asks you to sign in), go to **Contact**, and send a message from one of your verified inboxes.
2. Within a minute you get the acknowledgement and `LEAD_ALERT_TO` gets the alert. Tell me it arrived.
3. I check the staging email log for any `failed` row from the minutes of the rotation. If there is one (the gap described above), I'll tell you which email it was so it can be sent again.

**D. Switch the old key off, then delete it**
1. Back in **IAM → Users → `techaust-ses-sender-staging` → Security credentials**, find the **old** key (the ID you noted in A3, the one with the older "Created" date).
2. **Actions → Deactivate** → confirm. Email keeps working, because the Worker now uses the new key.
3. The next day, if nothing broke, come back: **Actions → Delete** on the old, inactive key → type its ID to confirm → **Delete**.
4. Tell me the date of the new key. I record it here and in the status file, and set the next reminder for 90 days later.

If email stops after step D2, **Actions → Activate** on the old key brings it back at once; then tell me.

Production (Phase 7) gets its own IAM user and key, rotated the same way on the production jobs Worker.

## Part 9. The digest's own suppression options: bounces only (about 5 minutes; your hosted step, only after the lead's go-ahead)

**Status:** drafted by the builder in the full audit M6–M7 fix round AF3 (run file `docs/runs/full-audit-m6-m7.md`, AU54). Nothing has been changed in AWS. Do it only when the lead says so.

**Why:** the owners' weekly digest is sent on the configuration set **`techaust-marketing`**; every other email (sign-in links, invoices, receipts, security alerts) goes on **`techaust-transactional`**. By default every configuration set uses the **account-level suppression list**, which adds an address after a hard bounce **or a complaint**. So if an owner clicks "Report spam" on a digest, SES puts that owner's own address on the account-wide list, and from then on SES silently drops **every** email to it, sign-in links and security alerts included. Our own system already handles that spam click safely: it only switches that owner's digest off (AU20). This part tells SES to do the same: for email sent on `techaust-marketing`, only a **bounce** puts an address on the list; a **complaint** never does.

**What AWS's documentation says** (checked 2026-11-07 through the AWS SES Developer Guide pages "Using configuration set-level suppression to override your account-level suppression list", "Creating configuration sets → Suppression list options" and "Managing lists and subscriptions"): a configuration set can **override the account-level settings** with its own suppression conditions ("bounces, complaints, or bounces and complaints"); for email sent with that configuration set, an address is then added to the account-level suppression list only for the reasons enabled on it. The same setting through the API is `SuppressedReasons = BOUNCE` on the configuration set (`PutConfigurationSetSuppressionOptions`). The event destination (EventBridge, set up in M7.2 step H4) is a separate setting: SES still reports the complaint to us, so the digest is still switched off.

**Steps (AWS console, the TecHaust account):**
1. Sign in to the AWS console (the TecHaust account). Top right, check the region is **Asia Pacific (Mumbai) ap-south-1**.
2. In the search bar at the top, type **SES** and open **Amazon Simple Email Service**.
3. Left menu: **Configuration → Configuration sets**.
4. Click the name **`techaust-marketing`** (not `techaust-transactional`: leave that one exactly as it is).
5. Find the panel **Suppression list options** and click **Edit**.
6. Under **Suppression list settings**, tick **Override account level settings**.
7. Under **Suppression list**, tick **Enabled**.
8. Under **Specify the reason(s)…**, choose **Bounce** only (not "Complaint", not "Bounce and complaint").
9. Click **Save changes**.
10. Check: the **Suppression list options** panel of `techaust-marketing` now shows the override on, suppression enabled, and the reason **Bounce** only. Then open **`techaust-transactional`** and check its panel still uses the **account-level** settings (no override).
11. Tell me "Part 9 done" (there is nothing secret to copy). I record it in the status file and the decisions record.

**If a screen doesn't match:** stop and tell me what you see; don't pick another option. If you saved something else by mistake, open the same panel, set it as in steps 6–8 (or untick **Override account level settings** to go back to the default), save, and tell me.

**Production (Phase 7):** the production SES setup gets the same `techaust-marketing` setting when it is made.

## Part 10. Local only: pretend SES sent a delivery, bounce or complaint (developers; nothing reaches AWS)

`scripts/ses-event-simulate.mjs` (M7.2) posts an SES event in the EventBridge envelope to the **local** jobs Worker's `POST /ses`, with the local token from `apps/jobs/.dev.vars` (written by `pnpm dev:secrets`). The hook applies it as it would on staging: the email log row moves, and a Permanent bounce or a complaint stops the address and rings the owners. It only ever talks to localhost.

1. Start the local stack with `pnpm dev` and send an email locally (the log transport writes a made-up SES message id).
2. Read the `email_log` row (status `sent`): its `ses_message_id` and the address.
3. Run, with your own values:

```bash
node scripts/ses-event-simulate.mjs --type bounce --message-id <email_log.ses_message_id> --to <the address> --bounce-type Permanent
```

`--type` is `delivery`, `bounce` or `complaint`; `--bounce-type` (bounces only) is `Permanent` (the default), `Transient` or `Undetermined`. `TECHAUST_PORT_OFFSET` moves the port as it does for `pnpm dev`. The script prints the hook's status and answer only.
