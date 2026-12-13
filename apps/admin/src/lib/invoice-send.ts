// The words and the pure rules of the M5.4 admin screens (ADM-INV-15, ADM-INV-13, ADM-CARE-02, POR-06; Q42 to Q51): emailing an issued document, its
// emails and links, its reminders, why a care draft wasn't issued by itself, and the client's automatic-issue switch.
//
// Copy: 07-U (docs/07-content-appendix/U-m5.4-send-recurring-reminders.md), approved by the lead on 2026-10-28 under the owner's delegation, word for
// word. A line 07-U lacked is 07-W's (approved 2026-10-28), never invented. Lines reused
// from approved copy (07-N/07-Q, the M4.5 send dialog) say where they come from.
//
// The email preview repeats the words of the real templates (packages/email/src/billing.ts, which the admin does not bundle); a test renders the real
// template and compares, so the two can't drift. Money is formatted through core (`moneyText`); nothing here adds up or works out an amount or a date.
import { EMAIL_STATUS_LABELS } from "@techaust/core/copy-zq";
import { formatIstDateTime } from "@techaust/core/dates";
import { noteReasonWords } from "@techaust/core/invoice-email";
import type { Currency } from "../api.ts";
import { RequestError } from "../api.ts";
import type { PillTone } from "../components/display.tsx";
import { dayText, formatIstDay, moneyText } from "./documents.ts";
import { invErrorText } from "./invoices.ts";
import type { InvoiceType } from "./invoices-api.ts";
import { MAX_RECIPIENTS, OFFER_COPY } from "./offers.ts";

export { MAX_RECIPIENTS };

// ---- the document's word ({document} in 07-U) ----------------------------------------------------------------------------------------------------

/** 07-U §1: what a document is called in a sentence ("invoice", "payment request", "credit note", "debit note"); an export invoice is an invoice. */
export function documentWord(type: InvoiceType | string): string {
  switch (type) {
    case "proforma":
      return "payment request";
    case "credit_note":
      return "credit note";
    case "debit_note":
      return "debit note";
    default:
      return "invoice";
  }
}

/** Whether a document of this type gets payment reminders (core `REMINDER_TYPES`: never a credit note). */
export const hasReminders = (type: InvoiceType | string) =>
  type === "tax_invoice" || type === "export_invoice" || type === "proforma" || type === "debit_note";

// ---- 07-U §4 sending ---------------------------------------------------------------------------------------------------------------------------------

export const SEND_COPY = {
  emailToClient: "Email to client",
  emailAgain: "Email again",
  dialogTitle: (type: InvoiceType | string, number: string) => `Email ${documentWord(type)} ${number}`,
  sendTo: `Send to (up to ${MAX_RECIPIENTS})`,
  /** H1: finance documents go only to contacts with portal access who can see finance (POR-03); 07-W §2 (replaces 07-U §4's hint). */
  sendToHint:
    'Only contacts with portal access and "Can see finance" turned on can receive invoices and notes.',
  noneWithPortal:
    "No contact of this client has portal access. Turn it on for a contact on the client's page, then send.",
  /** H1: some contacts have portal access, none of them can see finance. */
  noneWithFinance:
    'No contact of this client with portal access can see finance. Turn on "Can see finance" for a contact on the client\'s page, then send.',
  /** H1: the reason under a contact who has portal access but can't see finance. */
  noFinance: '"Can see finance" is off for this contact',
  attach: "Attach the PDF",
  attachHint: "Without it, the email has a link to the document only.",
  send: "Send",
  sent: (n: number) => (n === 1 ? `Sent to ${n} contact.` : `Sent to ${n} contacts.`),
  queued: "Queued. It will be emailed in a moment.",
  /** L1: the send waits for the PDF to be made (the send rows' `queuedAt` is still empty). */
  waitingForPdf: "Waiting for the PDF. The email goes as soon as it's made.",
  locked: (type: InvoiceType | string) =>
    `Emailed, so this ${documentWord(type)} can no longer be voided. Corrections are made with a credit note or a debit note.`,
  emailsHeading: "Emails",
  colTo: "To",
  colSentBy: "Sent by",
  colWhen: "When",
  colStatus: "Status",
  sentAutomatically: "Sent automatically",
  revoke: "Revoke links",
  revokeTitle: (number: string) => `Revoke every link to ${number}?`,
  revokeBody: (type: InvoiceType | string) =>
    `The links in the emails sent so far stop working. Contacts can still see the ${documentWord(type)} in the client portal.`,
  /** L7: revoking pauses the reminders too (only for a document that has them). */
  revokePauses: "Payment reminders are paused too. You can resume them on this page.",
  revoked: "Links revoked.",
  // Approved (07-N/07-Q, the M4.5 send dialog): no mark.
  noPortal: OFFER_COPY.noPortal,
  chooseOne: OFFER_COPY.chooseOne,
  sending: OFFER_COPY.sending,
  contactsTab: OFFER_COPY.contactsTab,
  cancel: "Cancel",
  // The preview's frame: "From" and "Subject" are the M4.5 dialog's.
  from: "From",
  subject: "Subject",
  message: OFFER_COPY.message,
} as const;

/**
 * The email statuses of 07-U §4 by the send row and its email log status (bounced and complained read as failed; skipped as cancelled), and L1's
 * "waiting": the row isn't queued yet because the PDF is still being made (`queuedAt` null and the PDF not ready; a caller without the key reads
 * as queued). A row not queued yet whose PDF is ready (the consumer hasn't run, or an automatic send waits for the window) is "queued".
 */
/** M7.2 (G5): an email the receiving server bounced, or its reader marked as spam, reads as such (S12), no longer as "Failed". */
export type SendState =
  | "waiting"
  | "queued"
  | "sent"
  | "delivered"
  | "bounced"
  | "complained"
  | "failed"
  | "cancelled";
export function sendState(s: {
  cancelledAt: number | null;
  emailStatus: string | null;
  queuedAt?: number | null | undefined;
  pdfReady?: boolean | undefined;
}): SendState {
  if (s.cancelledAt !== null) return "cancelled";
  if (s.queuedAt === null && s.emailStatus === null && s.pdfReady !== true) return "waiting";
  switch (s.emailStatus) {
    case "sent":
      return "sent";
    case "delivered":
      return "delivered";
    case "bounced":
      return "bounced";
    case "complained":
      return "complained";
    case "failed":
      return "failed";
    case "skipped":
      return "cancelled";
    default:
      return "queued";
  }
}
const SEND_STATE_WORDS: Record<SendState, string> = {
  waiting: "Waiting for the PDF",
  queued: "Queued",
  sent: "Sent",
  delivered: "Delivered",
  // S12 (07-ZQ, word for word)
  bounced: EMAIL_STATUS_LABELS.bounced,
  complained: EMAIL_STATUS_LABELS.complained,
  failed: "Failed",
  cancelled: "Cancelled",
};
export const sendStateLabel = (s: SendState) => SEND_STATE_WORDS[s];
/** Icon and text, never colour alone (docs/06 §5.5). */
export function sendStateLook(s: SendState): {
  tone: PillTone;
  icon: "clock" | "send" | "check" | "ban" | "alert";
} {
  switch (s) {
    case "waiting":
    case "queued":
      return { tone: "neutral", icon: "clock" };
    case "sent":
      return { tone: "info", icon: "send" };
    case "delivered":
      return { tone: "success", icon: "check" };
    case "bounced":
    case "failed":
      return { tone: "danger", icon: "ban" };
    case "complained":
      return { tone: "danger", icon: "alert" };
    case "cancelled":
      return { tone: "muted", icon: "ban" };
  }
}

/** "25 Oct 2026, 11:42 IST": when an email was made. */
export const sendWhen = (ms: number) => formatIstDateTime(ms);

// ---- 07-U §5 reminders -----------------------------------------------------------------------------------------------------------------------------

export const REMINDER_COPY = {
  heading: "Reminders",
  notStarted: (type: InvoiceType | string) =>
    `Reminders start when the ${documentWord(type)} is first emailed.`,
  pause: "Pause reminders",
  resume: "Resume reminders",
  paused: "Reminders are paused. Nothing is sent until you resume them.",
  /** L2: the hours come from the view (`reminders.window`, Settings > Payment terms): 07-U's line with them filled in. */
  window: (from: string, to: string) => `Reminders go out between ${from} and ${to} IST.`,
  /** H2: the toast (the page's status region) after Pause and Resume. */
  pausedDone: "Reminders paused.",
  resumedDone: "Reminders resumed.",
} as const;

/** 07-U §5 schedule row: "3 days before the due date", "On the due date", "7 days after the due date" (the offset is signed: −3 is before). */
export function reminderDayLabel(offset: number): string {
  if (offset === 0) return "On the due date";
  const n = Math.abs(offset);
  return `${n} ${n === 1 ? "day" : "days"} ${offset < 0 ? "before" : "after"} the due date`;
}

/** 07-U §5 skip reasons; a reason it doesn't name (superseded, policy off, anonymised…) shows its code. */
const SKIP_WORDS: Record<string, string> = {
  paid: "paid",
  credited: "credited in full",
  void: "void",
  paused: "paused",
  no_recipient: "no contact with portal access",
};
/** M2: a reminder whose day passed while the reminders were paused (the server's `missed_while_paused`): 07-W §2. */
const MISSED_WHILE_PAUSED = "Skipped: missed while reminders were paused";

export type ReminderRowView = {
  offset: number;
  dueAt: number;
  sentAt: number | null;
  skippedReason: string | null;
};

/** `reminders` of the view: `paused` is true only while a paused reminder is still ahead (M2); `window` from Settings (L2; absent from an older API). */
export type RemindersView = {
  started: boolean;
  paused: boolean;
  rows: ReminderRowView[];
  window?: { from: string; to: string } | null | undefined;
};

/**
 * The view's reminders as the panel shows them. An older API leaves a reminder whose day passed while paused as plain `paused` and sets `paused` while
 * any row is: such a row reads here as `missed_while_paused` (as the new API sends it), and `paused` holds only while a paused reminder is ahead.
 */
export function remindersOf(r: RemindersView | undefined, now: number) {
  const rows: ReminderRowView[] = (r?.rows ?? []).map((x) =>
    x.sentAt === null && x.skippedReason === "paused" && x.dueAt <= now
      ? { ...x, skippedReason: "missed_while_paused" }
      : x,
  );
  const ahead = rows.some((x) => x.sentAt === null && x.skippedReason === "paused");
  const w = r?.window;
  const window = w && typeof w.from === "string" && typeof w.to === "string" ? w : null;
  return { started: r?.started === true, paused: r?.paused === true && ahead, rows, window };
}
export type ReminderState = "sent" | "due" | "paused" | "skipped";
export const reminderState = (r: ReminderRowView): ReminderState =>
  r.sentAt !== null ? "sent" : r.skippedReason === "paused" ? "paused" : r.skippedReason ? "skipped" : "due";

/** 07-U §5 states: "Sent {date}", "Due {date}", "Skipped: {reason}". */
export function reminderStateText(r: ReminderRowView): string {
  if (r.sentAt !== null) return `Sent ${formatIstDay(r.sentAt)}`;
  if (r.skippedReason === "missed_while_paused") return MISSED_WHILE_PAUSED;
  if (r.skippedReason) {
    const why = SKIP_WORDS[r.skippedReason];
    return `Skipped: ${why ?? r.skippedReason}`;
  }
  return `Due ${formatIstDay(r.dueAt)}`;
}

/** Pause is offered while a reminder is still waiting; resume while one is paused and still in the future (the server resumes only those). */
export function reminderActions(rows: readonly ReminderRowView[], now: number) {
  return {
    canPause: rows.some((r) => r.sentAt === null && r.skippedReason === null),
    canResume: rows.some((r) => r.sentAt === null && r.skippedReason === "paused" && r.dueAt > now),
  };
}

// ---- 07-U §5 errors --------------------------------------------------------------------------------------------------------------------------------

// ---- H1: who can receive a finance document ---------------------------------------------------------------------------------------------------------

/** Why a contact can't be chosen in the send dialog: no portal access, or portal access without "Can see finance" (POR-03). */
export type RecipientBlock = "no_portal" | "no_finance" | "stopped" | null;

/**
 * The contacts the invoice send dialog offers: live ones; first those who can receive it (portal access and "Can see finance"), then the others with
 * why not. Billing contacts who can receive it are ticked to start with, else the primary contact, at most `MAX_RECIPIENTS`. An older API without
 * `canSeeFinance` on a contact reads as allowed (the server is the check: it refuses with `recipient_invalid`).
 */
export function invoiceRecipientChoices<
  C extends {
    id: string;
    portalAccess: boolean;
    canSeeFinance?: boolean | undefined;
    isBilling: boolean;
    anonymisedAt: number | null;
    isPrimary: boolean;
    /** M7.2 (G4): emails to the address are stopped (a bounce, a spam report or by hand): listed with the reason, never ticked or sendable. */
    suppression?: unknown;
  },
>(contacts: readonly C[]): { choices: (C & { block: RecipientBlock })[]; ticked: string[] } {
  const live = contacts
    .filter((c) => c.anonymisedAt === null)
    .map((c) => {
      const block: RecipientBlock = !c.portalAccess
        ? "no_portal"
        : c.canSeeFinance === false
          ? "no_finance"
          : c.suppression
            ? "stopped"
            : null;
      return { ...c, block };
    });
  const can = live.filter((c) => c.block === null);
  let ticked = can.filter((c) => c.isBilling).map((c) => c.id);
  // No billing contact who can receive it: the primary contact, when they can, is the natural first choice.
  if (ticked.length === 0) ticked = can.filter((c) => c.isPrimary).map((c) => c.id);
  return {
    choices: [
      ...can,
      ...live.filter((c) => c.block === "stopped"),
      ...live.filter((c) => c.block === "no_finance"),
      ...live.filter((c) => c.block === "no_portal"),
    ],
    ticked: ticked.slice(0, MAX_RECIPIENTS),
  };
}

export function sendErrors(type: InvoiceType | string): Record<string, string> {
  const doc = documentWord(type);
  return {
    reminders_not_started: `Reminders haven't started: email the ${doc} first.`,
    not_issued: "Only an issued document can be emailed.",
    invoice_void: `This ${doc} is void, so it can't be emailed.`,
    owner_only: "Only an owner can do this.",
    recipient_invalid:
      "One of the contacts can't receive documents. Check that they still have portal access.",
    send_refused: "This can't be sent right now. Reload the page and try again.",
  };
}

/** The sentence for a failed send, revoke or reminder request: 07-U by code, else the invoices' own (07-R), else the server's words. */
export function sendErrorText(e: unknown, type: InvoiceType | string): string {
  if (e instanceof RequestError) {
    const known = sendErrors(type)[e.code];
    if (known) return known;
  }
  return invErrorText(e);
}

/** The same failure with that sentence as its message (the confirm dialog shows a request error's message as it is). */
export const sendMapped = (e: unknown, type: InvoiceType | string): unknown =>
  e instanceof RequestError ? new RequestError(e.status, e.code, sendErrorText(e, type), e.requestId) : e;

// ---- the email as it will go (07 §8 subjects; 07-U bodies) -----------------------------------------------------------------------------------------

/** The facts the preview fills in, already formatted as the jobs Worker formats them. */
export type PreviewFacts = {
  type: InvoiceType | string;
  number: string;
  issueDate: string;
  dueDate: string;
  total: string;
  parentNumber: string;
  /** A note's reason in the words the email prints (core `noteReasonWords`, as the jobs Worker fills `reason`); "" when there is none. */
  reason: string;
  /** A credit note: the invoice's balance after the note, as the email prints it; "" otherwise. */
  parentBalance: string;
  /** The amount still due as the email prints it; "" on a credit note (the jobs Worker's `balance`). */
  balance: string;
  /** Nothing is owed (balance 0 or less; never a credit note): the email asks for no money (07-ZX X45). */
  settled: boolean;
  /** Settled and money or TDS covers it: the email says paid (07-ZX X29). */
  paid: boolean;
  /** The sealed issuer carries bank details the payer can use (INR block on INR, SWIFT on USD): 07-ZX X30 picks its sentence by it. */
  bank: boolean;
};

export function previewFacts(v: {
  type: InvoiceType | string;
  number: string | null;
  issueDate: string | null;
  dueDate: string | null;
  totalMinor: number | null;
  currency: Currency;
  parentNumber?: string | null | undefined;
  reason?: { code: string; text: string } | null | undefined;
  parentBalanceMinor?: number | null | undefined;
  /** The ledger figures the jobs Worker reads (`documentData` in apps/jobs/src/invoice-mail.ts); absent = an unpaid document. */
  balanceMinor?: number | null | undefined;
  paidMinor?: number | null | undefined;
  tdsMinor?: number | null | undefined;
  /** The sealed issuer block (`issuerHasBank` reads its `bank`); absent = no bank details. */
  issuer?: { [k: string]: unknown } | null | undefined;
}): PreviewFacts {
  const credit = v.type === "credit_note";
  const balanceMinor = v.balanceMinor ?? v.totalMinor;
  const settled = !credit && balanceMinor !== null && balanceMinor <= 0;
  const bankBlock = (v.issuer?.bank ?? null) as { inr?: unknown; swift?: unknown } | null;
  const isBlock = (b: unknown) => typeof b === "object" && b !== null;
  return {
    type: v.type,
    number: v.number ?? "…",
    issueDate: dayText(v.issueDate) ?? "…",
    dueDate: dayText(v.dueDate) ?? "…",
    total: v.totalMinor === null ? "…" : moneyText(v.totalMinor, v.currency),
    parentNumber: v.parentNumber ?? "…",
    reason: v.reason ? noteReasonWords(v.reason.code, v.reason.text) : "",
    parentBalance:
      v.parentBalanceMinor === null || v.parentBalanceMinor === undefined
        ? ""
        : moneyText(v.parentBalanceMinor, v.currency),
    balance: credit || balanceMinor === null ? "" : moneyText(balanceMinor, v.currency),
    settled,
    paid: settled && ((v.paidMinor ?? 0) > 0 || (v.tdsMinor ?? 0) > 0),
    bank:
      v.currency === "INR"
        ? isBlock(bankBlock?.inr)
        : v.currency === "USD"
          ? isBlock(bankBlock?.swift)
          : false,
  };
}

/** 07-ZX X54 and X28: a part-paid document (a resend): the balance is set and is neither the total nor zero, as the email reads it. */
const isPartPaid = (f: PreviewFacts): boolean => {
  const b = f.balance.trim();
  return b !== "" && b !== f.total.trim() && !/^[^\d]*0+(?:\.0+)?$/.test(b);
};

/** 07-ZX X30: how to pay, by whether the sealed document carries bank details (the template's `howToPay`). */
const howToPay = (f: PreviewFacts, word: string): string =>
  f.bank
    ? `You can pay by bank transfer; the bank details are on the ${word}. Your client portal shows any other ways to pay.`
    : "Your client portal shows the ways to pay.";

/** The subject (07 §8 for the invoice and the payment request, 07 §8 and 07-T §2 for the notes: approved, no mark). */
export function previewSubject(f: PreviewFacts): string {
  switch (f.type) {
    case "proforma":
      return `Payment request ${f.number}: ${f.total}`;
    case "credit_note":
      return `Credit note ${f.number} for invoice ${f.parentNumber}`;
    case "debit_note":
      return `Debit note ${f.number} for invoice ${f.parentNumber}`;
    default:
      // 07-ZX X29 (paid), X45 (settled by credit notes), X54 (part paid: what is still due), as the template's subject
      if (f.paid) return `Invoice ${f.number} from TecHaust Technologies (paid)`;
      if (f.settled) return `Invoice ${f.number} from TecHaust Technologies (nothing due)`;
      return isPartPaid(f)
        ? `Invoice ${f.number} from TecHaust Technologies: ${f.balance.trim()} still due by ${f.dueDate}`
        : `Invoice ${f.number} from TecHaust Technologies: ${f.total} due ${f.dueDate}`;
  }
}

/** 07-U §1 "Reason: {reason}." (the template's `reasonSentence`: a reason ending in its own full stop is not doubled); nothing when there is no reason. */
function reasonLine(reason: string): string[] {
  const r = reason.trim();
  if (!r) return [];
  return [/[.!?]$/.test(r) ? `Reason: ${r}` : `Reason: ${r}.`];
}

/** The body's paragraphs (07-U §1), the button and the closing sentence, for one first name. */
export function previewBody(
  f: PreviewFacts,
  firstName: string,
  attached: boolean,
): { paragraphs: string[]; button: string; closing: string } {
  const hi = firstName.trim() ? `Hi ${firstName.trim()}, ` : "Hi, ";
  const word = documentWord(f.type);
  let paragraphs: string[];
  switch (f.type) {
    case "proforma":
      paragraphs = [
        `${hi}here is payment request ${f.number} for ${f.total}, valid until ${f.dueDate}. ${f.settled ? "" : `${howToPay(f, "payment request")} `}A tax invoice will follow once payment is received or the work is delivered.`,
      ];
      break;
    case "credit_note":
      paragraphs = [
        `${hi}we've issued credit note ${f.number} for ${f.total} against invoice ${f.parentNumber}.`,
        ...reasonLine(f.reason),
        ...(f.parentBalance ? [`The amount due on the invoice is now ${f.parentBalance}.`] : []),
      ];
      break;
    case "debit_note":
      paragraphs = [
        `${hi}we've issued debit note ${f.number} for ${f.total} against invoice ${f.parentNumber}, because the invoice amount needed correcting upwards.`,
        ...reasonLine(f.reason),
        ...(f.settled ? [] : [`Please pay ${isPartPaid(f) ? f.balance.trim() : f.total} by ${f.dueDate}.`]),
      ];
      break;
    default:
      // 07-ZX X29 (paid), X45 (settled by credit notes), X28 (part paid), X27 and X30, as the template says them
      paragraphs = [
        f.paid
          ? `${hi}here is invoice ${f.number} for ${f.total}, issued on ${f.issueDate} for the payment we received. Nothing is due on it.`
          : f.settled
            ? `${hi}here is invoice ${f.number} for ${f.total}, issued on ${f.issueDate}. Our credit notes cover it in full, so nothing is due on it.`
            : isPartPaid(f)
              ? `${hi}here is invoice ${f.number} for ${f.total}, issued on ${f.issueDate}. ${f.balance.trim()} is still due, by ${f.dueDate}. ${howToPay(f, "invoice")}`
              : `${hi}here is invoice ${f.number} for ${f.total}, issued on ${f.issueDate} and due on ${f.dueDate}. ${howToPay(f, "invoice")}`,
      ];
  }
  const buttons: Record<string, string> = {
    invoice: "View invoice",
    "payment request": "View payment request",
    "credit note": "View credit note",
    "debit note": "View debit note",
  };
  return {
    paragraphs,
    button: buttons[word] ?? "View invoice",
    closing: attached
      ? `The ${word} is attached as a PDF, and it's also in your client portal.`
      : "You can view and download it with the button below or in your client portal.",
  };
}

/** The sender as the email shows it (SENDERS.billing in packages/email). */
export const BILLING_FROM = "TecHaust Technologies <billing@techaust.com>";

// ---- 07-U §6 recurring care invoices -----------------------------------------------------------------------------------------------------------------

const AUTO_REASON_WORDS: Record<string, string> = {
  toggle_off: "automatic issuing is off for this client",
  toggle_not_owner: "automatic issuing wasn't turned on by an owner",
  terms_not_owner: "the plan's current price wasn't set by an owner",
  usd_needs_fx: "a US dollar invoice needs the exchange rate entered",
  overage_present: "it includes extra hours, which you check first",
  blockers: "the invoice has a missing field (see the checklist)",
  copy_placeholder: "a line's wording isn't approved yet",
  export_inr_confirm: "an export invoice in rupees needs your confirmation",
};

/** "a, b and c" (the 07 house style: "and", never "&"). */
const joinAnd = (xs: readonly string[]) =>
  xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

/** 07-U §6: "Drafted, not issued automatically, because {reasons}." (null when there is no reason to give). */
export function draftedBecause(reasons: readonly string[]): string | null {
  if (reasons.length === 0) return null;
  const words = reasons.map((r) => AUTO_REASON_WORDS[r] ?? r);
  return `Drafted, not issued automatically, because ${joinAnd(words)}.`;
}

/** The billed period as 07-U §6's lines write it: "{period start} to {period end}". */
export const periodText = (start: string, end: string) =>
  `${dayText(start) ?? start} to ${dayText(end) ?? end}`;

export const CARE_COPY = {
  toggle: "Issue care invoices automatically",
  /** 07-W §2 (replaces 07-U §6's hint): Sales can't turn it off (no billing permission), and recipients need finance access (H1). */
  toggleHint:
    "On the billing day, the invoice is issued and emailed to the client's billing contacts who have portal access and can see finance. Only an owner can turn this on; an owner or a staff member can turn it off.",
  /** 07-U §6 "On, turned on by {name} on {date}"; the date part only when the audit log still says when (`careAutoIssueBy.at`), never guessed. */
  onBy: (name: string, at?: number | null) =>
    typeof at === "number" ? `On, turned on by ${name} on ${formatIstDay(at)}` : `On, turned on by ${name}`,
  ownerOnly: "Only an owner can turn on automatic issuing.",
  /** 07-W §2: the owner who turned it on is no longer active. */
  notInEffect: "Not in effect",
  /** The care plan the invoice bills (the admin's own section name). */
  carePlan: "Care plan",
} as const;

// ---- the care plan's billing section (GET /care-plans/:id `billing`; finance roles only) -------------------------------------------------------------

/** `GET /care-plans/:id` → `billing` (apps/admin/worker/care-authority.ts `careBillingView`). Absent for a role without finance access (Sales). */
export type CarePlanBilling = {
  /** The START of the last period billed (ISO), or null when the plan was never billed. */
  lastBilledPeriod: string | null;
  /** The day the job next bills (ISO); null for a cancelled plan. */
  nextBillingDay: string | null;
  /** The record of the last billed period; null when there is none, or it was deleted. */
  draft: { id: string; number: string | null; status: string } | null;
  /** Only for a draft not yet issued. `blockersChecked` is always false: the draft's own checklist decides whether it can be issued. */
  auto: { eligible: boolean; reasons: string[]; blockersChecked: false } | null;
};

/**
 * The section's words: 07-W §2. Only the reasons line is 07-U §6's (`draftedBecause`).
 */
export const PLAN_BILLING_COPY = {
  heading: `Billing`,
  lastBilled: `Last billed period`,
  notBilled: `Not billed yet`,
  noRecord: `No invoice on record for this period`,
  nextDay: `Next billing day`,
  noNextDay: `None, the plan is cancelled`,
  /** The Owner's choices allow it; this never says the draft is ready (`blockersChecked` is false). */
  autoAllowed: `The owner's choices allow this draft to be issued automatically.`,
  /** Where the missing fields are: the draft's own page (its checklist). */
  checkDraft: `Any field still missing is listed on the draft's page.`,
  openDraft: `Open the draft`,
} as const;

/** The auto-issue lines of the section: 07-U §6's reasons (not eligible) or the allowed line, then always the pointer to the draft's own checklist. */
export function planAutoLines(
  auto: CarePlanBilling["auto"],
): { tone: "pending" | "info"; text: string; pointer: string } | null {
  if (!auto) return null;
  const because = auto.eligible ? null : draftedBecause(auto.reasons);
  return {
    tone: because ? "pending" : "info",
    text: because ?? PLAN_BILLING_COPY.autoAllowed,
    pointer: PLAN_BILLING_COPY.checkDraft,
  };
}
