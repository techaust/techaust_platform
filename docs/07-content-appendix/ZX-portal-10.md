# 07-ZX: portal-10 (project-10 streams P and D)

Status: **X1–X22 APPROVED by the owner as recommended, word for word (2026-12-12, 16:05 IST; relayed by the main session). X23 ("Open document") and X24 APPROVED by the owner (2026-12-12, 16:15 IST). X25 and X26 APPROVED as written (owner, 2026-12-12, 16:35 IST). Staff lines ZX-S1–S3 APPROVED as written by the lead under the owner's delegation (2026-12-12, 16:25 IST). The PDF and email lines follow after audit D.** Every client-facing line the portal audit (run file [portal-10](../runs/portal-10.md), findings P-C*, P-V*) found missing, wrong or unclear, with the lead's recommendation. Until approved, a new line shows "[Placeholder]" in code. English (India/UK spelling), "and" never "&", no banned phrases (07 §1.3). Answer each line with "as recommended", "keep the current words", or your own words.

## Portal lines (X1–X22 approved by the owner, 2026-12-12)

### Home and lists
- **X1.** Home, the button on each row of "Invoices to pay". Now: "Pay now" (also on USD invoices paid by card or PayPal, and on invoices that can only be paid by bank transfer). **Recommended:** "View and pay".
- **X2.** Home, the links under two sections. Now: "Invoices" and "Projects" (beside "All proposals and estimates" and "All receipts"). **Recommended:** "All invoices" and "All projects".
- **X3.** Empty lists, one pattern ("No X yet." then what puts one there). Now four patterns. **Recommended:**
  - Projects (Home and the Projects page; now "Your projects and their milestones will appear here."): "No projects yet. Your projects and their milestones appear here once we start work."
  - Receipts (Home; now "Receipts for your payments appear here."): the Receipts page's existing line, "No receipts yet. You get one for every payment we confirm."
  - Keep: "No invoices yet. When we send you one, it appears here.", "Nothing to pay right now.", "Nothing shared yet."
- **X4.** A project whose start date is still ahead. Now: "Started {date}". **Recommended:** "Starts {date}" (shown only while the start date is after today in IST; "Started {date}" stays for the rest).

### Forms and dialogs
- **X5.** The line at the top of every form (the design rule of 2026-10-24; admin already shows it), for "I've paid", Profile › Your details and New request. **Recommended:** "All fields are needed unless marked optional."
- **X6.** New request, the Details label for the kinds where details aren't needed. Now: "Details". **Recommended:** "Details (optional)".
- **X7.** The notice after a request is sent. Now: "Request sent. We'll reply by email within 30 days." (07-ZR's reply date can be earlier than 30 days). **Recommended:** "Request sent. We'll reply by email by {date}." for requests with a reply date; "Request sent." for the others.
- **X8.** New request, the dialog's question (now it repeats the title "New request"). **Recommended:** "What do you need?"
- **X9.** The pay dialog's title (now it repeats its own question "How much would you like to pay?"). **Recommended:** title "Pay {number}"; the question stays as the label of the amount choice.
- **X10.** Profile, a hint under Save while nothing has changed (Save is greyed out with no reason). **Recommended:** "Change a detail to save."

### Payments and return pages
- **X11.** Page headings after coming back from a payment page (now all "Invoices"). **Recommended:** "Payment received" (paid); "Checking your payment" (processing or pending); "Payment not completed" (declined, not completed, cancelled or expired); "Too many attempts" (rate limited); "PayPal isn't available" (PayPal down).
- **X12.** On that return page after coming back from PayPal, two lines point to actions the page doesn't have. **Recommended:**
  - Now "You can pay another way shown on this page." → "Open the link in our email again to pay another way."
  - Now "Start again to pay." → "Open the link in our email again to start a new payment."
  - (The current lines stay on the signed-in invoice page, where those actions are.)
- **X13.** An invoice whose online payment is still being checked, or a proforma paid online whose tax invoice is still to come (question Q4 in the run file). Now the status reads "Due" with the full balance in large type, so a client may pay twice. **Recommended:** status "Processing"; the balance line "Balance due after we confirm: {amount}".

### Links, sign-in and problems
- **X14.** The heading of an emailed link that has ended (invoice and proposal links; now "Invoices" or "Proposals and estimates"). **Recommended:** "This link no longer works".
- **X15.** The notice on a proposal opened from an email link when it can no longer be accepted (accepted, or replaced by a newer version). Now: "You opened this from an email link. You can review and accept it here, or sign in to see everything we've sent you." **Recommended:** "You opened this from an email link. Sign in to see everything we've sent you."
- **X16.** A sign-in link that is incomplete or wrong. Now: "This link has expired or was already used". **Recommended:** heading "This sign-in link doesn't work"; body "It may have expired, been used already, or been cut short by your email app. Request a new link."
- **X17.** The security check on the sign-in page can't load (a content blocker or the network). Now the box stays empty and, after pressing the button: "We couldn't confirm the check. Please try it again, then request your link." **Recommended**, shown in the box at once: "The security check couldn't load. Reload the page, or allow this site in your content blocker, then request your link." with a "Reload" button.
- **X18.** Signed in, an invoice's PDF or a receipt that can't be found. Now: "This link no longer works. Sign in to your client portal…" (the person didn't use a link). **Recommended:** "This PDF isn't available right now. Reload the page, or ask us at contact@techaust.com."
- **X19.** A proposal's PDF or acceptance certificate that can't be found. Now: "There's nothing at this address." **Recommended:** "This document is no longer available. Ask us at contact@techaust.com if you need it."
- **X20.** "contact@techaust.com" in the ended-link lines is plain text. **Recommended:** make it a link that opens the email app (as in the footer). No word changes.

### Proposals
- **X21.** The accept confirmation has two paragraphs that say nearly the same thing ("Accepting a {kind} in the portal … we keep a record of it (name, email, time, IP address, browser and a fingerprint of the document)." and "When you accept, we record your typed name, the time, your IP address and browser, and a fingerprint of this exact document…"). **Recommended:** keep the second one only. And the label shown before acceptance, now "Accepted by", **recommended:** "Accepting as".

### For screen readers only (not shown on screen)
- **X22.** **Recommended:** the name of the portal's menu (now "Portal"): "Portal sections"; the name of an invoice's lines table (now "Description"): "Items on this invoice".

## New lines after the answers (X23 and X24 approved by the owner, 2026-12-12, 16:15 IST)
- **X23.** The button on an emailed "View & pay" link, pressed once before the document shows (owner's answer to Q1, 2026-12-12). It is the same link for invoices, proformas, credit notes and debit notes, and the page can't tell which it is before the press. **Owner (2026-12-12, 16:15 IST): "Open document"** (the alternative, since it fits every kind of document).
- **X24.** The line above that button. **Approved as written (owner, 2026-12-12):** "Your document from TecHaust Technologies is ready. Press the button to see it on this device."
- **X25.** Signed in, too many requests from one network (the portal's limit, for example many people in one office). There is no approved line for the signed-in screens (the existing one is for email links and sign-in only). **Approved as written (owner, 2026-12-12):** "Too many requests from this network. Wait {wait}, then reload the page." ({wait} as the existing link line words it, e.g. "a minute".)
- **X26.** New request, the details contain a character we can't accept (for example text pasted from a PDF with hidden control characters). Today it says "Tell us a little about what you need." although the box is full. **Approved as written (owner, 2026-12-12):** "The details have a character we can't accept. Remove it and try again."
- The theme switch (Q2) uses admin's words unchanged: "Theme", "System", "Light", "Dark" (owner, 2026-12-12).

## Staff lines (ZX-S1–S3 approved by the lead under the owner's delegation, 2026-12-12)
The owner decided on 2026-12-12 that staff can change their own password in admin (admin-10 builds the route; its run file proposes the audit row `alert.2fa_change` with `summary.change = "password_changed"`). The email goes out through the existing staff alert ("Security change on your account", 07 §8; the 07-G "Not you?" line by role stays as it is).
- **ZX-S1.** The email's body, to the member. **Recommended:** "Hi {first name}, the password for your TecHaust admin account was changed on {time}, and you were signed out on your other devices."
- **ZX-S2.** The next line. **Recommended:** "If you made this change, you don't need to do anything."
- **ZX-S3.** The "Not you?" line for an owner in this one email. The existing owner line ("Not you? Sign in now, choose Sign out everywhere under Account, and create new recovery codes.") doesn't fit here: if someone else changed the owner's password, the owner can't sign in with it. **Recommended:** "Not you? Your old password no longer works. Follow the incident runbook at once to reset your password and two-step sign-in." A member keeps the existing "Not you? Contact the owner immediately."

## Changes that use lines already approved (no answer needed)
- The pay dialog's raw server texts ("Not found", "Too many requests. Please try again later.", "Request refused", "Something went wrong") are replaced by approved lines: 07-ZI line 14 / 07-ZN line 13, the link-ended line, and the rate-limit line with its wait time.
- A sign-out refused by the rate limit shows the approved "You've signed out." (the browser is already signed out).
- Too many attempts on an emailed link shows the approved rate-limit line with its wait time instead of "Something went wrong on our side."
