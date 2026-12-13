// admin-10 (project-10 stream A): the admin's staff lines of 07-ZW (docs/07-content-appendix/ZW-admin-10.md), approved by the main session under the owner's
// delegation on 2026-12-12. Only these words; a line not in 07-ZW is reported, never written here.

/** S2 (C3): a sign-out that didn't reach the server, or that the server didn't finish: the session is still good. */
export const SIGN_OUT_FAILED =
  "Sign-out didn't finish, so you're still signed in. Check your connection and try again.";

/** The line after a sign-out that ended the session (unchanged, kept beside S2 so the two can't drift apart). */
export const SIGNED_OUT = "You've signed out.";

/** S5 (D3): a proforma's online payment that doesn't match it and waits for the Owner's check. */
export const PROFORMA_ONLINE_UNMATCHED = {
  label: "Paid online, waiting for your check",
  line: "It doesn't match this proforma, so its tax invoice isn't issued until you check it under Needs review.",
} as const;

/** A sentence ends with one full stop (S6: `{reason}` always ends with one, never two). */
const sentence = (s: string) => {
  const t = s.trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
};

/** S6 (D8; corrected 2026-12-12 17:25 IST to the approved 07-ZH word "recorded"): the FEMA extension recorded, but the bank's letter didn't upload. */
export const extensionLetterFailed = (reason: string) =>
  `Extension recorded, but the bank's letter didn't upload: ${sentence(reason)} Attach it again from the extension.`;

/**
 * S10 (S-L1, early check item 3): a refund recorded as made in the gateway whose id isn't that gateway's shape (400 `provider_refund_id_invalid`). The gateway
 * named as the admin names it everywhere; PayPal's ids have no prefix.
 */
export function refundIdInvalidLine(provider: string): string {
  if (provider === "paypal")
    return "That isn't a PayPal refund id. Copy it from the refund in PayPal's dashboard.";
  const [name, prefix] = provider === "stripe" ? ["Stripe", "re_"] : ["Razorpay", "rfnd_"];
  return `That isn't a ${name} refund id. Copy it from the refund in ${name}'s dashboard (it starts with ${prefix}).`;
}

/** S11 (D10): the Record payment client search's result count (a polite status line under the box). */
export const clientsFoundLine = (n: number): string =>
  n === 0 ? "No client matches." : n === 1 ? "1 client found" : `${n} clients found`;

/** S9 (D4): a stale save in the Payments panel's dialogs, which read the panel again before this line shows (other screens keep the shared stale line). */
export const PANEL_STALE_LINE =
  "Someone else saved this at the same moment. The latest figures are shown now, so check them and try again.";

/** S7 (D20): what Your account › Notifications' unsaved-changes warning says would be lost. */
export const PREFS_UNSAVED_WHAT = "your notification settings";

/** S14 (live C4, L17): an invite link cut short or mistyped (the server refused its shape; there is no form to check). */
export const INVITE_LINK_INCOMPLETE =
  "This invite link isn't complete. Open it again from your email, or ask the owner for a new invite.";

/** S15 (live C5, L4): sign-in with an empty field. */
export const SIGN_IN_EMPTY = {
  email: "Enter your email address.",
  password: "Enter your password.",
} as const;

export type SignInMissing = { email?: string | undefined; password?: string | undefined };

/** L4: the sign-in form's empty fields, in 07-ZW S15's words (the email by its trimmed text; a password of spaces is a password). */
export function signInMissing(email: string, password: string): SignInMissing {
  return {
    ...(email.trim() ? {} : { email: SIGN_IN_EMPTY.email }),
    ...(password ? {} : { password: SIGN_IN_EMPTY.password }),
  };
}

/** S47 (review 1 R9; approved 2026-12-13 04:00 IST): the "Issue invoices" tab's own empty line (S17's pattern with that name isn't English). */
export const APPROVALS_ISSUE_EMPTY = "No invoices waiting for your approval to be issued.";

/**
 * S17 (live C7, L16): an Approvals tab with nothing waiting says what it is empty of ("No discounts waiting for your approval."); a tab name already plural
 * is used as it is ("No payments …"). `shared`: the one line every tab used, kept when every tab is empty. `own`: a tab's own line where the pattern
 * doesn't read (S47, the "Issue invoices" tab).
 */
export function approvalsEmptyLine(
  tabName: string,
  everyTabEmpty: boolean,
  shared: string,
  own?: string,
): string {
  if (everyTabEmpty) return shared;
  if (own !== undefined) return own;
  const lower = tabName.toLowerCase();
  return `No ${lower.endsWith("s") ? lower : `${lower}s`} waiting for your approval.`;
}

/** L16: the tab the Approvals page opens on: the first, in the tabs' order, with something waiting; the first tab when none has (or the counts aren't read). */
export function firstWaitingTab<K extends string>(
  order: readonly K[],
  waiting: Partial<Record<K, number>>,
): K | null {
  return order.find((k) => (waiting[k] ?? 0) > 0) ?? null;
}

// ---- S19–S28 (S-M2: Your account › Password), approved 2026-12-12 17:25 IST ----------------------------------------------------------------------------

export const PASSWORD_COPY = {
  heading: "Password",
  intro:
    "Changing your password signs you out on every other device. You'll confirm it with a code from your authenticator.",
  current: "Current password",
  next: "New password",
  confirm: "Type the new password again",
  button: "Change password",
  busy: "Changing your password…",
  mismatch: "The two new passwords don't match.",
  // S24's revision (batch 5, approved 2026-12-13 00:20 IST): only the current password is compared (older ones aren't kept)
  same: "Choose a password that's different from your current one.",
  wrongCurrent: "That isn't your current password.",
  locked: (wait: string) =>
    `Too many wrong passwords. Your account is locked for ${wait}; try again after that.`,
  changed: "Password changed. You're still signed in here; every other device has been signed out.",
  notSet: "Your password can't be changed until the owner finishes resetting your account.",
} as const;

// ---- S30–S41 (second live pass), approved 2026-12-12 17:25 IST; the designer's lines ------------------------------------------------------------------

/** S30 (M4): the Payments panel's refund of one of this invoice's payments (not the credit), in the payments heading row. */
export const REFUND_A_PAYMENT = "Refund a payment";

/** S31 (M8): a "Needs review" item's gateway ids, so the money can be traced before it is marked resolved. */
export const REVIEW_IDS = {
  paymentId: "Payment ID",
  linkId: "Link ID",
  find: (gateway: string) => `Find it in ${gateway}'s dashboard by these IDs before you mark it resolved.`,
} as const;

/** S32 (M10): the accepted offer's side panel heading (the document has its own "Acceptance" section). */
export const ACCEPTANCE_RECORD = "Acceptance record";

/** S35 (Q6): lifting a legal hold has its own hint. */
export const HOLD_LIFT_HINT =
  "Why the hold can end, for example the case is closed. Kept in the hold's history.";

/** S36 (Q7): a document's number in a preview before it is sent. */
export const NUMBERED_WHEN_SENT = "(numbered when sent)";

/** S39 (Q11): the label before a converted proforma's statutory line in the admin view (the line itself is unchanged). */
export const PRINTED_ON_PROFORMA = "Printed on the proforma:";

/** S40 (M13): Data tools under a legal hold, before anything is pressed. */
export const heldDataTools = (what: "lead" | "contact") =>
  `This ${what} is under a legal hold, so it can't be erased or anonymised until the hold is lifted.`;

/** S41 (M7): the refund dialog's review line before its final button. */
export const refundReviewLine = (amount: string, way: string) =>
  `You're refunding ${amount} by ${way}. Check the amount before you go on.`;

// ---- batch 5 (S24's revision above, S42 in lib/audit.ts, S43, S44), approved 2026-12-13 00:20 IST --------------------------------------------------------

/** S43 (second live pass M2): a Payment link card that holds only earlier links, one of them paid, says when it was paid. */
export const paidOnLine = (date: string) => `Paid on ${date}`;

/** S44 (designer d1): Your account's intro, after "Signed in as {email}.", now that the page also changes the password. */
export const ACCOUNT_INTRO = "Your password, where you're signed in, and your recovery codes.";
