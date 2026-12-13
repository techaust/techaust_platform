// M7.2's words (notifications and digest; run file docs/runs/m7.2-notifications.md H), in ONE place for the jobs Worker, the email templates, the admin and the
// portal; the next free 07 appendix letter is ZQ (07-ZP is M7.1's). Three kinds of line:
//   - the CLIENT lines C1 to C4 (the refund email) are the owner's: until the owner approves them word for word they show the "[Placeholder] " mark, and the
//     jobs Worker sends no `refund.sent` outside "local" while `APPROVED_07ZQ` is false (the M6.5 receipt gate's pattern, `refundCopyGate`);
//   - the STAFF lines the brief gives word for word (S2 to S5, S7 to S12, and the lead's two "isn't a client contact" lines in `@techaust/core/email-events`),
//     drafted by the lead under the owner's delegation, are plain;
//   - the staff lines the brief names but doesn't word (S1, S6, S13, S15, the template labels, the `/u` line) were drafted by the builder and the designer
//     and approved by the lead under the owner's delegation (run file "Lead triage of review 1", 2026-11-05), plain; S15's advice is the lead's own words.
// No line is legal wording (none is invented); 07-A §3.5's "Banks and card networks may take longer" is reused as approved.

/** The owner's approval of the client lines C1 to C4: approved word for word by the owner, 2026-11-05 (07-ZQ). */
export const APPROVED_07ZQ: boolean = true;
const zq = (line: string): string => (APPROVED_07ZQ ? line : `[Placeholder] ${line}`);

/**
 * core-10 (portal-10 D-C20): an email's greeting by the other emails' rule (`hi` in `@techaust/email`): "Hi {first name}," and, with no first name, "Hi," (never
 * "Hi ,"). The words around it are unchanged.
 */
export const greetingOf = (firstName: string): string => {
  const first = firstName.trim();
  return first ? `Hi ${first},` : "Hi,";
};

// ---- the refund email (C1 to C4; Q4 A: every completed refund except chargebacks) ----------------------------------------------------------------------------

export const REFUND_EMAIL_COPY = {
  /** C1 */
  subject: (amount: string, documentNumber: string) => zq(`Refund of ${amount} for ${documentNumber}`),
  /** C2 */
  body: (firstName: string, amount: string, documentNumber: string, date: string) =>
    zq(
      `${greetingOf(firstName)} we've refunded ${amount} for ${documentNumber} on ${date}. Banks and card networks may take longer to show it.`,
    ),
  /** C3, only when a credit note records the refund */
  creditNote: (creditNoteNumber: string) => zq(`Credit note ${creditNoteNumber} records this refund.`),
  /** C4 (the existing portal button label), when the email opens one invoice */
  button: "View invoice",
  /** 07-ZX X34 (approved by the owner, 2026-12-12): the button when the email opens the invoices list (a refund named only by a receipt) */
  buttonList: "View invoices",
} as const;

// ---- the weekly digest (07 §8, S1 to S3) ------------------------------------------------------------------------------------------------------------------------

export const DIGEST_COPY = {
  /** 07 §8 (approved) */
  subject: (weekLabel: string) => `Your week at TecHaust: ${weekLabel}`,
  /** 07 §8's button (approved) */
  button: "Open dashboard",
  /** 07 §8's core text (approved), the email's first paragraph: what the figures below are. */
  intro: "Pipeline, invoiced and collected, overdue invoices, new leads and upcoming reminders.",
  /**
   * S1: the section labels. "Pipeline" (the dashboard tile, 07-O §7) and "Collected this month" (the Payments tile, 07-ZH) are the dashboard's approved
   * words; the other four are the builder's drafts, approved by the lead (2026-11-05).
   */
  pipeline: "Pipeline",
  invoiced: "Invoiced this month",
  collected: "Collected this month",
  overdue: "Overdue invoices",
  newLeads: "New leads (last 7 days)",
  remindersDue: "Reminders due (next 7 days)",
  /** S2 */
  why: "Why you're receiving this: you're an owner of TecHaust admin and the weekly digest is on.",
  /** S3 */
  switchOff: "Switch off the weekly digest",
} as const;

// ---- staff notification emails (S4, S6, S7) ----------------------------------------------------------------------------------------------------------------------

/** S6: the switch groups' names, as the footer sentence (S4) and the Notifications page use them (the builder's drafts, approved by the lead). */
export const PREF_GROUP_LABELS = {
  offerViewed: "proposal and estimate opened",
  paymentReceived: "online payment",
  approvals: "payment check",
  hookFailed: "connection failure",
} as const;
export const DIGEST_LABEL = "weekly digest";

export const NOTIFICATION_COPY = {
  /** S4 */
  footer: (group: string) =>
    `You get this email because ${group} emails are on in your notification settings.`,
  /** S4 */
  settingsLink: "Change notification settings",
  /** The button of a notification email: the house emails' approved "Open in admin" (07 §8 lead alert, 07-G), placed by the designer */
  button: "Open in admin",
} as const;

/** S7: the bell of a client opening a proposal or estimate, named by its number, else "Untitled" (13 2026-10-26). */
export const offerViewedTitle = (number: string | null): string =>
  `${number && number !== "" ? number : "Untitled"} was opened by the client`;

/** S8: the owners' bell of a dead-lettered job (one per queue per IST day). */
export const jobFailedTitle = (queue: string): string =>
  `A background job ran out of tries (${queue}). The details are in the alert email.`;

/** S5: the only line `GET /u` answers (it never changes anything). */
export const UNSUBSCRIBE_GET_LINE = "To change your email settings, open Notifications in TecHaust admin.";
/** The line `POST /u` answers after switching the digest off (the builder's draft, approved by the lead). */
export const UNSUBSCRIBE_DONE_LINE = "The weekly digest is switched off.";

/** S12 (word for word): the email log's status labels. */
export const EMAIL_STATUS_LABELS = {
  queued: "Queued",
  sending: "Sending",
  sent: "Sent",
  delivered: "Delivered",
  bounced: "Bounced",
  complained: "Marked as spam",
  failed: "Failed",
  skipped: "Not sent",
} as const;

// ---- the unfinished sign-in (Q3 A; S15, approved by the lead) ------------------------------------------------------------------------------------------------------

export const SIGNIN_UNFINISHED_COPY = {
  subject: "Your TecHaust admin password was used",
  body: (firstName: string, time: string) =>
    `${greetingOf(firstName)} your TecHaust admin password was used to start a sign-in on ${time}, but the 6-digit code was never entered, so the sign-in wasn't finished.`,
  /** The lead's words (review 1, finding 2): no route lets a member change their own password, so the advice names the owner's reset and break-glass. */
  advice:
    "If this wasn't you, someone else may know your password: ask an owner to reset it under Settings › Users (if you are the only owner, follow the break-glass steps in the security runbook). If it was you, for example a code page you closed, you can ignore this email.",
  /** The owners' bell (named by the member's name). */
  bell: (memberName: string) => `${memberName}'s password was used, but the sign-in wasn't finished.`,
} as const;

// ---- the template names in Settings › Email (TEMPLATE_NAMES; approved by the lead) ------------------------------------------------------------------------------

export const M72_TEMPLATE_NAMES = {
  "digest.weekly": "Weekly digest (team)",
  "staff.notification": "Notification email (team)",
  "refund.sent": "Refund sent (client)",
  "staff.signin_unfinished": "Unfinished sign-in alert",
} as const;
