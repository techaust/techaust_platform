# 07-ZW: admin-10 (project-10 stream A), admin screen copy

Status: **staff lines S1–S8 approved as written by the main session's lead under the owner's delegation for staff-only lines, 2026-12-12 16:00 IST** (S5 is dropped if an approved 07-ZI or 07-ZM line already says it; S6's `{reason}` always ends with a full stop). **S9–S11 approved as written by the main session's lead under the same delegation, 2026-12-12 16:45 IST** (S9 on the Payments panel's dialogs only; S10 names each gateway as the admin already does: Razorpay, Stripe, PayPal). **S12–S18 approved as written by the main session's lead under the same delegation, 2026-12-12 16:50 IST** (S13: the fallback line whenever the next number can't be read with certainty, never a guessed number; S17: a tab name already plural is used as it is); the lead decisions with no new words (live C2, C8, C9) accepted. Any further staff lines come in one batch near the end of the second live pass. **S19–S28 (S-M2) are drafted and go in that batch.** Lines appear here as the audit of every admin screen finds wrong or missing wording. Staff-only lines may be approved by the main session under the owner's delegation; client-facing lines go to the owner. Until a line is approved, new wording shows "[Placeholder]" in code. English (India/UK spelling), "and" never "&", no banned phrases (07 §1.3), sentence case.

Run file: [admin-10](../runs/admin-10.md).

## Staff lines

Each line: where it shows, the current text (if any), the proposed text, and the recommendation. Placeholders in braces are filled by the screen.

- **S1** (C2, WCAG 2.1.4: a one-key shortcut must be switchable, so search moves to Ctrl+K, and Cmd+K on a Mac; the "/" shortcut is removed). The search box's screen-reader hint, `components/shell/global-search.tsx`.
  - Current: "Type at least 2 characters. Press slash to come back here from anywhere."
  - Proposed: "Type at least 2 characters. Press Ctrl+K to come back here from anywhere." (on a Mac: "Press Cmd+K …")
  - The key shown in the box changes from "/" to "Ctrl K" (Mac: "Cmd K").
  - Recommendation: approve. Alternative: keep "/" and add a switch to Your account (needs a stored preference and a switch label).
- **S2** (C3) Sign-out that didn't reach the server (the session is still valid, so the screen must not say it ended). A message on the current screen.
  - Current: "You've signed out." (shown even when the request failed)
  - Proposed: "Sign-out didn't finish, so you're still signed in. Check your connection and try again."
  - Recommendation: approve.
- **S3** (C11) Search refused by the server (today the connection is blamed for every failure).
  - Current (kept for a network failure): "Search didn't work just now. Check your connection and type again."
  - Proposed for a server refusal: "Search isn't working just now. Try again in a moment."
  - Recommendation: approve.
- **S4** (C13, D19) Dead lines removed, no new words: the Payments "arrives in milestone M6.1–M6.5" note in the menu, and the dashboard's "Collected figures arrive with payments." / "Payments waiting for checks arrive with payments." / "Collected figures and payments waiting for checks arrive with payments."
  - Recommendation: delete.
- **S5** (D3) A proforma's online payment that doesn't match it and waits for the Owner's check (today it says "Paid online, tax invoice to follow" and "Its tax invoice is being issued automatically.", which is untrue in this case).
  - Proposed: "Paid online, waiting for your check" and "It doesn't match this proforma, so its tax invoice isn't issued until you check it under Needs review."
  - Recommendation: approve, unless an approved line from 07-ZI or 07-ZM already says this (the builder reuses it then and this line is dropped).
- **S6** (D8) The FEMA extension saved but the bank's letter failed to upload (today one green toast says "Extension saved." and the upload error together).
  - Proposed: "Extension saved, but the bank's letter didn't upload: {reason} Attach it again from the extension."
  - Recommendation: approve.
- **S7** (D20) The unsaved-changes warning on Your account › Notifications uses the shared sentence with a name for what would be lost.
  - Proposed name: "your notification settings"
  - Recommendation: approve.
- **S8** (C1) Words read by screen readers only, after a value whose unit or currency is shown as a symbol: units "days", "months", "per cent"; currencies "rupees", "US dollars". For example a field reads "Escalate after, 6, days" and "Amount to use, 500, rupees".
  - Recommendation: approve.
- **S9** (D4) A save refused as stale (409 `stale_version`) in the Payments panel's dialogs. The panel now reloads itself before the line shows, so "Reload and" no longer fits.
  - Current: "Someone else saved this at the same moment. Reload and try again."
  - Proposed (Payments panel dialogs only; other screens keep the current line, since they don't reload by themselves): "Someone else saved this at the same moment. The latest figures are shown now, so check them and try again."
  - Recommendation: approve.
- **S10** (S-L1) A refund id that isn't the gateway's shape, typed when recording a refund made in the gateway (today it borrows "The gateway shows no completed refund with that id for this payment and amount", which isn't what happened).
  - Proposed: "That isn't a {Gateway} refund id. Copy it from the refund in {Gateway}'s dashboard (it starts with {prefix})." For PayPal, which has no prefix: "That isn't a PayPal refund id. Copy it from the refund in PayPal's dashboard."
  - Recommendation: approve.
- **S11** (D10) The client search in "Record payment" tells screen readers how many clients it found (a polite status line, also visible under the box).
  - Proposed: "1 client found" / "{n} clients found" / "No client matches."
  - Recommendation: approve.
- **S12** (live C1) `/invoices` intro. The list also holds export invoices, proformas and notes.
  - Current: "Tax invoices you've drafted or issued. A number is given only when an invoice is issued, and an issued invoice can't be changed."
  - Proposed: "Invoices, proformas, and credit and debit notes you've drafted or issued. A number is given only when one is issued, and an issued one can't be changed."
  - Recommendation: approve.
- **S13** (live C3, L12) The "Issue invoice" confirmation names what is issued (docs/06 §5.3 ConfirmDialog) and stops giving a wrong example number.
  - Current: "This invoice will get the next number in the series (TH/INV/2627/…, for example TH/INV/2627/0001) and the date 12 Dec 2026."
  - Proposed: a summary with the labels "Client", "Total" and "Due" (their values as the invoice shows them), then "This invoice gets the next number in its series, {next number} unless another invoice is issued first, and the date {date}." When the next number can't be read: "This invoice gets the next number in its series and the date {date}."
  - Recommendation: approve.
- **S14** (live C4, L17) An invite link that is cut short or mistyped (today: "Check the form and try again", on a page with no form).
  - Proposed: "This invite link isn't complete. Open it again from your email, or ask the owner for a new invite."
  - Recommendation: approve.
- **S15** (live C5, L4) Sign-in with an empty field (today the browser's own "Please fill out this field." bubble shows).
  - Proposed: "Enter your email address." and "Enter your password."
  - Recommendation: approve.
- **S16** (live C6, L15) The audit log's field labels and values in plain words (today: "Amount (minor units): 98765432100", "Total minor", "Parts", "Fields", "Content sha", "Milestone id: Empty", raw enum keys and `[]`).
  - Proposed labels: "Amount" and "Total" (shown as money, ₹ or $ with grouping), "Changed parts", "Changed fields", "Text fingerprint" (the first 12 characters), "Milestone"; an empty value reads "none"; an enum value shows the label the admin already uses for it elsewhere; ids stay in a "Technical details" fold, unchanged.
  - Recommendation: approve.
- **S17** (live C7, L16) Approvals: an empty tab says what it's empty of, and each tab shows how many wait; it opens on the first tab with something waiting.
  - Current (one line for every tab): "Nothing waiting for your approval."
  - Proposed: "No {tab name in lower case} waiting for your approval.", for example "No discounts waiting for your approval." and "No payments waiting for your approval."; the shared line stays when every tab is empty.
  - Recommendation: approve.
- **S18** (live C10, L10) Payments › Confirm: the toast is short and the long GST line moves into the payment panel, where it stays.
  - Toast: "Payment confirmed." (approved 07-ZH line); the RA-41 line ("This credit arrived in … record the advance in GSTR-1 Table 11 by hand.") unchanged, shown in the panel beside the confirmed payment instead of in the toast.
  - Recommendation: approve (no new words).
- **S19–S29** (S-M2, the owner's decision 2026-12-12: staff change their own password in Your account). A "Password" section between "Where you're signed in" and "Recovery codes". The strength meter, the password rules' messages and the breach check reuse the approved invite lines (`routes/invite.tsx`, `lib/password-policy.ts`).
  - **S19** heading: "Password"
  - **S20** intro: "Changing your password signs you out on every other device. You'll confirm it with a code from your authenticator."
  - **S21** labels: "Current password", "New password", "Type the new password again"
  - **S22** button and busy text: "Change password" / "Changing your password…"
  - **S23** the two entries differ: "The two new passwords don't match."
  - **S24** same as the current one: "Choose a password you haven't used here before." (shown when the new password equals the current one)
  - **S25** wrong current password: "That isn't your current password."
  - **S26** locked after too many wrong tries: "Too many wrong passwords. Your account is locked for {wait}; try again after that." ({wait} as the sign-in screen writes it)
  - **S27** success: "Password changed. You're still signed in here; every other device has been signed out."
  - **S28** a member with no password set (break-glass in progress): "Your password can't be changed until the owner finishes resetting your account."
  - **S29** a change made elsewhere at the same moment: the shared stale line "Someone else saved this at the same moment. Reload and try again." (no new words)
  - Recommendation: approve S19–S28 as written.
- Lead decisions with no new words: the h1 of `/proposals` and `/estimates` follows the menu item ("Proposals" or "Estimates", the list filtered to that type), live C2; the Emails log's breadcrumb follows the menu: "Emails" alone, live C8; live C9 (change your own password) is S-M2, decided by the owner.
- The optional-fields line (C20) reuses the approved "All fields are needed unless marked optional." in one form, with its full stop, on every form that has an optional field. No new words.

## Client-facing lines

(none yet)
