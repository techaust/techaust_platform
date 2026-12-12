// M5.4: the client emails of an issued document (invoice, proforma, credit note, debit note), the payment reminder, and the three staff alerts
// (ADM-INV-15, ADM-INV-13, ADM-INV-19, ADM-INV-10, ADM-INV-18, POR-06), in the brand layout of every other email (the subject as the heading, the
// sentences, the 48 px verdigris button with the plain address under it, light and dark), each with its plain-text twin saying the same words.
//
// Words: docs/07-content-appendix/U-m5.4-send-recurring-reminders.md (07-U), word for word, approved by the lead on 2026-10-28. The LUT email's body is 07-S §5; the "running year has
// no letter" form is 07-U §8's. Tax and legal sentences: Researched 2026-10-28 (08-C RA-08, RA-17, RA-19, RA-22, RA-28).
//
// The data is exactly `INVOICE_EMAIL_DATA` (@techaust/core/invoices): every value a string, money and dates already formatted by the jobs Worker
// (nothing is added up or worked out here), flags "1" or "". The notes' "Reason: {reason}." uses `reason` (core `noteReasonWords`) and the credit note's
// "The amount due on the invoice is now {balance}." uses `parent_balance` (the parent invoice's balance after the note); each sentence is left out when
// its value is empty (an older queued message), never guessed.
//
// Presentation only, never new words: the document's number and the amounts are bold in HTML (kept on one line); every variable is escaped.
import { escapeHtml, headerValue } from "./headers.ts";
import { B, capital, hi, line, type Piece } from "./pieces.ts";
import { type LayoutOptions, type Para, para, type Rendered, securityEmail } from "./templates.ts";

const esc = escapeHtml;

// ---- 1. Document emails (client-facing, from billing@) ------------------------------------------------------------------------------------------

export type DocumentEmailData = {
  first_name: string;
  number: string;
  issue_date: string;
  due_date: string;
  total: string;
  balance: string;
  url: string;
  attached: string;
  parent_number: string;
  sender_name: string;
  /** A note's frozen reason in words (empty on other documents). */
  reason: string;
  /** A credit note: the parent invoice's balance after the note (empty otherwise). */
  parent_balance: string;
  /** "1" when the document is settled and money or TDS covers it (`@techaust/core/invoice-email`): the email says paid (07-ZX X29), never "due". */
  paid: string;
  /** "1" when nothing is owed on it (balance 0 or less, not a credit note): the email never asks for money (X45 when not `paid`). */
  settled: string;
  /** "1" when the sealed issuer block carries bank details the payer can use (SWIFT on USD, INR on INR): X30 picks its sentence by it. */
  bank: string;
};

/** What a document is called in a sentence, and its button (07-U §1). */
export const DOCUMENT_WORDS = {
  invoice: { word: "invoice", button: "View invoice" },
  proforma: { word: "payment request", button: "View payment request" },
  credit_note: { word: "credit note", button: "View credit note" },
  debit_note: { word: "debit note", button: "View debit note" },
} as const;
export type DocumentKind = keyof typeof DOCUMENT_WORDS;

/** 07-U §1: the closing sentence, attached or link only. */
export function closingSentence(kind: DocumentKind, attached: boolean): string {
  return attached
    ? `The ${DOCUMENT_WORDS[kind].word} is attached as a PDF, and it's also in your client portal.`
    : "You can view and download it with the button below or in your client portal.";
}

/** 07-ZX X32 (approved 2026-12-12): the link-only sentence of the plain text, which has a link where the HTML has a button. */
export const LINK_ONLY_TEXT = "You can view and download it with the link below or in your client portal.";

/** The closing sentence as a paragraph: the link-only one says "link" in the plain text and "button" in the HTML (X32). */
function closingPara(kind: DocumentKind, attached: boolean): Para {
  const html = esc(closingSentence(kind, attached));
  return attached ? { text: closingSentence(kind, true), html } : { text: LINK_ONLY_TEXT, html };
}

/** A formatted amount that is zero ("₹0.00", "$0.00"): read from the string as the jobs Worker formatted it, never worked out. */
const isZeroAmount = (v: string): boolean => /^[^\d]*0+(?:\.0+)?$/.test(v.trim());

/** 07-ZX X28: an invoice part of which is already paid (a resend): the balance is set and is neither the total nor zero. */
export const isPartPaid = (d: Pick<DocumentEmailData, "total" | "balance">): boolean => {
  const balance = d.balance.trim();
  return balance !== "" && balance !== d.total.trim() && !isZeroAmount(balance);
};

const isAttached = (v: string) => v === "1";

/** "Reason: {reason}." (07-U §1): a typed reason may end with its own full stop, so none is doubled. Empty when there is no reason. */
export function reasonSentence(reason: string): string {
  const r = reason.trim();
  if (!r) return "";
  return /[.!?]$/.test(r) ? `Reason: ${r}` : `Reason: ${r}.`;
}

/** A note's paragraphs after the opening: "Reason: {reason}." on its own (a typed reason can be long), then the amount sentence; either may be absent. */
function noteFollowUp(reason: string, then: Piece[]): Piece[][] {
  const r = reasonSentence(reason);
  return [...(r ? [[r]] : []), ...(then.length ? [then] : [])];
}

/** 07-ZX X30 (approved 2026-12-12): how to pay, by whether the sealed document carries bank details. */
const howToPay = (d: Pick<DocumentEmailData, "bank">, word: string): string =>
  d.bank === "1"
    ? `You can pay by bank transfer; the bank details are on the ${word}. Your client portal shows any other ways to pay.`
    : "Your client portal shows the ways to pay.";
const isOne = (v: string) => v === "1";

/** The subject and opening sentences of each document email (07-U §1; 07-T §2's subjects for the notes). */
function documentBody(kind: DocumentKind, d: DocumentEmailData): { subject: string; body: Piece[][] } {
  const h = hi(d.first_name);
  switch (kind) {
    case "invoice":
      // 07-ZX X29 (paid) and X45 (settled by credit notes, nothing paid): nothing is owed, so no "due" and no way to pay.
      if (isOne(d.paid))
        return {
          subject: `Invoice ${d.number} from TecHaust Technologies (paid)`,
          body: [
            [
              `${h}here is invoice `,
              B(d.number),
              " for ",
              B(d.total),
              `, issued on ${d.issue_date} for the payment we received. Nothing is due on it.`,
            ],
          ],
        };
      if (isOne(d.settled))
        return {
          subject: `Invoice ${d.number} from TecHaust Technologies (nothing due)`,
          body: [
            [
              `${h}here is invoice `,
              B(d.number),
              " for ",
              B(d.total),
              `, issued on ${d.issue_date}. Our credit notes cover it in full, so nothing is due on it.`,
            ],
          ],
        };
      return {
        // 07-ZX X54 (approved 2026-12-12): a part-paid resend names what is still due in its subject (and heading), never the total
        subject: isPartPaid(d)
          ? `Invoice ${d.number} from TecHaust Technologies: ${d.balance.trim()} still due by ${d.due_date}`
          : `Invoice ${d.number} from TecHaust Technologies: ${d.total} due ${d.due_date}`,
        body: [
          // 07-ZX X27 ("here is"), X28 (part paid: the balance still due), X30 (how to pay, by the sealed bank details)
          isPartPaid(d)
            ? [
                `${h}here is invoice `,
                B(d.number),
                " for ",
                B(d.total),
                `, issued on ${d.issue_date}. `,
                B(d.balance.trim()),
                ` is still due, by ${d.due_date}. ${howToPay(d, "invoice")}`,
              ]
            : [
                `${h}here is invoice `,
                B(d.number),
                " for ",
                B(d.total),
                `, issued on ${d.issue_date} and due on ${d.due_date}. ${howToPay(d, "invoice")}`,
              ],
        ],
      };
    case "proforma":
      return {
        subject: `Payment request ${d.number}: ${d.total}`,
        body: [
          [
            `${h}here is payment request `,
            B(d.number),
            " for ",
            B(d.total),
            // 07-ZX X27 ("here is"), X30 (how to pay; never when nothing is owed) and X31 (the tax invoice also follows delivery, 08-C RA-28)
            `, valid until ${d.due_date}. ${isOne(d.settled) ? "" : `${howToPay(d, "payment request")} `}A tax invoice will follow once payment is received or the work is delivered.`,
          ],
        ],
      };
    case "credit_note":
      // 07-T §2's subject; 07-U §1's body. "Reason: …" and "The amount due on the invoice is now …" each stand only when their value was queued.
      return {
        subject: `Credit note ${d.number} for invoice ${d.parent_number}`,
        body: [
          [
            `${h}we've issued credit note `,
            B(d.number),
            " for ",
            B(d.total),
            " against invoice ",
            B(d.parent_number),
            ".",
          ],
          ...noteFollowUp(
            d.reason,
            d.parent_balance.trim()
              ? ["The amount due on the invoice is now ", B(d.parent_balance.trim()), "."]
              : [],
          ),
        ],
      };
    case "debit_note":
      return {
        subject: `Debit note ${d.number} for invoice ${d.parent_number}`,
        body: [
          [
            `${h}we've issued debit note `,
            B(d.number),
            " for ",
            B(d.total),
            " against invoice ",
            B(d.parent_number),
            ", because the invoice amount needed correcting upwards.",
          ],
          // a settled debit note asks for nothing; 07-ZX X55 (approved 2026-12-12): a part-paid one asks for its balance, an unpaid one for the total
          ...noteFollowUp(
            d.reason,
            isOne(d.settled)
              ? []
              : ["Please pay ", B(isPartPaid(d) ? d.balance.trim() : d.total), ` by ${d.due_date}.`],
          ),
        ],
      };
  }
}

/**
 * An issued document emailed to one contact (from billing@): the 07-U §1 body ending with its closing sentence (attached or link only; the link-only one
 * points at "the button below"), then the button.
 */
export function documentSent(kind: DocumentKind, d: DocumentEmailData, opts: LayoutOptions): Rendered {
  const { subject, body } = documentBody(kind, d);
  // Every subject here is approved already (07 §8 for the invoice and the payment request; 07 §8 and 07-T §2 for the notes): no mark.
  return securityEmail(headerValue(subject), opts, {
    before: [...body.map((pieces) => line(pieces)), closingPara(kind, isAttached(d.attached))],
    action: { label: DOCUMENT_WORDS[kind].button, url: d.url },
  });
}

// ---- 2. Payment reminders (client-facing, from billing@, link only) -------------------------------------------------------------------------------

export type ReminderEmailData = DocumentEmailData & {
  /** The distance from the due date in days, never negative ("3"). */
  offset_days: string;
  /** "before", "on" or "after" the due date. */
  when: string;
  /** "invoice", "proforma" or "debit_note". */
  kind: string;
};

/** The reminder's document: an unknown kind reads as an invoice. */
export const reminderKindOf = (kind: string): "invoice" | "proforma" | "debit_note" =>
  kind === "proforma" || kind === "debit_note" ? kind : "invoice";

/** Which row of 07-U §2's table a reminder uses. The table's days are the defaults (−3, 0, +3, +7, +14); a client's own days take the row of the nearest default at or below them. */
export type ReminderStage = "before" | "on" | "after" | "second" | "final";
export function reminderStage(when: string, offsetDays: number): ReminderStage {
  if (when === "before") return "before";
  if (when !== "after" || offsetDays <= 0) return "on";
  if (offsetDays >= 14) return "final";
  if (offsetDays >= 7) return "second";
  return "after";
}

/** "3 days" (and "1 day"): the number of days, as the table writes it. */
const days = (n: string) => (n === "1" ? "1 day" : `${n} days`);

/** 07-U §2: the subject and the body of a reminder, by stage and document (the payment-request and debit-note variants). */
function reminderBody(d: ReminderEmailData): { subject: string; body: Piece[][] } {
  const kind = reminderKindOf(d.kind);
  const word = DOCUMENT_WORDS[kind].word;
  const n = Number.parseInt(d.offset_days, 10);
  const stage = reminderStage(d.when, Number.isFinite(n) ? n : 0);
  const h = hi(d.first_name);
  // "was due on {due date}"; a payment request "was requested by {due date}" (the three bodies after the due date)
  const wasDue = kind === "proforma" ? `was requested by ${d.due_date}` : `was due on ${d.due_date}`;
  const doc = (rest: Piece[]): Piece[] => [`${h}${word} `, B(d.number), ...rest];
  switch (stage) {
    case "before":
      return {
        subject: `${capital(word)} ${d.number} is due on ${d.due_date}`,
        body: [
          [
            `${h}a friendly reminder that ${word} `,
            B(d.number),
            " (",
            B(d.balance),
            `) is due in ${days(d.offset_days)}, on ${d.due_date}.`,
          ],
        ],
      };
    case "on":
      return {
        subject: `${capital(word)} ${d.number} is due today`,
        body: [[`${h}a friendly reminder that ${word} `, B(d.number), " (", B(d.balance), ") is due today."]],
      };
    case "after":
      return {
        subject: `${capital(word)} ${d.number} is now overdue`,
        body: [
          doc([
            ` ${wasDue} and shows `,
            B(d.balance),
            " outstanding. If there's a problem with the ",
            `${word}, reply to this email and we'll sort it out.`,
          ]),
        ],
      };
    case "second":
      return {
        subject: `Second reminder: ${word} ${d.number}`,
        body: [
          doc([
            ` ${wasDue} and `,
            B(d.balance),
            " is still outstanding. Could you let us know when we can expect payment? If it would help to talk it through, reply and we'll arrange a call.",
          ]),
        ],
      };
    case "final":
      return {
        subject: `Action needed: ${word} ${d.number} is ${days(d.offset_days)} overdue`,
        body: [
          doc([
            ` ${wasDue} and `,
            B(d.balance),
            " is still outstanding. Please arrange payment, or reply to this email so we can agree a date. You can also contact Rupak Sarkar, the owner, directly at contact@techaust.com.",
          ]),
        ],
      };
  }
}

/** A payment reminder (from billing@): never with the PDF, so it closes with the link-only sentence, then "If you've already paid…". */
export function reminderSent(d: ReminderEmailData, opts: LayoutOptions): Rendered {
  const kind = reminderKindOf(d.kind);
  const { subject, body } = reminderBody(d);
  // An invoice's five subjects are 07 §8's (approved); the payment-request and debit-note variants are 07-U's only, so they carry the mark.
  return securityEmail(headerValue(subject), opts, {
    // 07-U §2: the body ends with the link-only closing sentence ("…with the button below…"); then the button; then 07 §8's "already paid" line.
    before: [...body.map((pieces) => line(pieces)), closingPara(kind, false)],
    action: { label: DOCUMENT_WORDS[kind].button, url: d.url },
    // 07 §8 (approved): no mark.
    after: [line(["If you've already paid, thank you, and please ignore this."])],
    actionFirst: true,
  });
}

// ---- 3. Staff alerts (to every owner, from no-reply@) -----------------------------------------------------------------------------------------------

export type UnbilledAlertData = {
  owner_first_name: string;
  client_name: string;
  admin_url: string;
  milestone_title: string;
  delivered_date: string;
  days_since: string;
};
export type ProformaDueAlertData = UnbilledAlertData & { proforma_number: string; balance: string };
export type LutReminderData = {
  owner_first_name: string;
  fy_label: string;
  /** `next_fy_due` (from 1 March, 07-S §5) or `current_missing` (the running year has none, 07-U §8). */
  state: string;
  admin_url: string;
};

const OPEN_IN_ADMIN = "Open in admin";

/** 07-U §8: work delivered and not invoiced yet. */
export function alertUnbilled(d: UnbilledAlertData, opts: LayoutOptions): Rendered {
  return securityEmail(headerValue(`Not invoiced yet: ${d.milestone_title} for ${d.client_name}`), opts, {
    before: [
      line([
        `${hi(d.owner_first_name)}${d.milestone_title} for ${d.client_name} was delivered on ${d.delivered_date}, ${days(d.days_since)} ago, and has no invoice yet.`,
      ]),
    ],
    action: { label: OPEN_IN_ADMIN, url: d.admin_url },
  });
}

/** 07-U §8: a payment request still unpaid after the work was delivered (Researched 2026-10-28, s.31 CGST Act, Rule 46 (08-C RA-28)). */
export function alertProformaDue(d: ProformaDueAlertData, opts: LayoutOptions): Rendered {
  return securityEmail(
    headerValue(`Payment request ${d.proforma_number} still unpaid after delivery`),
    opts,
    {
      before: [
        line([
          `${hi(d.owner_first_name)}${d.milestone_title} for ${d.client_name} was delivered on ${d.delivered_date}, ${days(d.days_since)} ago, and payment request `,
          B(d.proforma_number),
          " still shows ",
          B(d.balance),
          " unpaid. A tax invoice is due within 30 days of delivery even if payment hasn't arrived.",
        ]),
      ],
      action: { label: OPEN_IN_ADMIN, url: d.admin_url },
    },
  );
}

/** The weekly LUT email (Researched 2026-10-28, Rule 96A CGST Rules (08-C RA-19)): 07-S §5 while next year's letter is due; 07-U §8 while the running year has none. */
export function lutReminder(d: LutReminderData, opts: LayoutOptions): Rendered {
  if (d.state === "current_missing")
    return securityEmail(headerValue(`No LUT saved for FY ${d.fy_label}`), opts, {
      before: [
        line([
          `${hi(d.owner_first_name)}there's no letter of undertaking saved for FY ${d.fy_label}, so export invoices without IGST are blocked. File it on the GST portal and save the ARN in Settings › Tax.`,
        ]),
      ],
      action: { label: OPEN_IN_ADMIN, url: d.admin_url },
    });
  // 07-S §5, word for word (no greeting: 07-S has none).
  return securityEmail(headerValue(`File the LUT for FY ${d.fy_label}`), opts, {
    before: [
      para(
        `Export invoices without IGST from 1 April need a letter of undertaking for FY ${d.fy_label}. File it on the GST portal (Services, User Services, Furnish Letter of Undertaking) and save the ARN in Settings › Tax. We'll remind you each week until it's saved.`,
      ),
    ],
    action: { label: OPEN_IN_ADMIN, url: d.admin_url },
  });
}
