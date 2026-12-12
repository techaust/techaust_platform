// What both client emails about an issued document (`invoice.send`, `reminder.send`) are built from (M5.4; ADM-INV-15, ADM-INV-13; the keys are the contract `INVOICE_EMAIL_DATA` in
// `@techaust/core/invoice-email`, the designer's templates read them). Pure of I/O: rows in, strings out. No address, no name and no amount is ever logged here. Every value is a string,
// money and dates already formatted for a person.

import { formatDate, formatMoney, money, parseIsoDate } from "@techaust/core";
import { noteReasonWords } from "@techaust/core/invoice-email";
import type { InvoiceFlowType } from "@techaust/core/invoices";
import { firstNameOf } from "@techaust/core/offers";

/** The template of the first email about a document, by its type (tax and export invoices share one). */
export const SEND_TEMPLATE = {
  tax_invoice: "invoice.sent",
  export_invoice: "invoice.sent",
  proforma: "proforma.sent",
  credit_note: "credit_note.sent",
  debit_note: "debit_note.sent",
} as const satisfies Record<InvoiceFlowType, string>;

/** The document facts the emails print: columns of `documents` as D1 returns them. */
export type DocFacts = {
  type: string;
  number_display: string | null;
  issue_date: string | null;
  due_date: string | null;
  total_minor: number;
  balance_minor: number;
  currency: string;
  issuer: string | null;
  parent_number: string | null;
  /** A note's frozen reason (`header_extras.noteOf.reason`) and its parent invoice's balance now, read in the same SQL as the rest (null for other types). */
  reason_code?: string | null;
  reason_text?: string | null;
  parent_balance_minor?: number | null;
  /** 1 on an invoice for a payment received (its sealed `header_extras.advance` block), read in the same SQL; 0 or absent otherwise. */
  is_advance?: number | null;
};

/**
 * The SQL columns that fill `DocFacts`' note fields and the advance mark (the document is `d`), all from the row's own frozen columns or its parent. Shared by `invoice.send`
 * and `reminder.send`. The advance mark is the trigger `documents_signature_required`'s own test (a tax or export invoice whose sealed extras hold an `advance` object).
 */
export const NOTE_FACTS_SQL =
  "json_extract(d.header_extras, '$.noteOf.reason.code') AS reason_code, json_extract(d.header_extras, '$.noteOf.reason.text') AS reason_text, (SELECT p.balance_minor FROM documents p WHERE p.id = d.parent_id) AS parent_balance_minor, " +
  "(d.type IN ('tax_invoice', 'export_invoice') AND coalesce(json_type(d.header_extras, '$.advance') = 'object', 0)) AS is_advance";

const dateText = (iso: string | null): string => {
  const d = iso ? parseIsoDate(iso) : null;
  return d ? formatDate(d) : "";
};
export const moneyText = (minor: number, currency: string): string =>
  formatMoney(money(minor, currency === "USD" ? "USD" : "INR"));
export const firstName = (name: string | null): string => firstNameOf(name ?? "");

type IssuerRead = { sender?: { name?: unknown }; bank?: { inr?: unknown; swift?: unknown } } | null;
const issuerOfJson = (issuerJson: string | null): IssuerRead => {
  try {
    const i: unknown = JSON.parse(issuerJson ?? "null");
    return typeof i === "object" ? (i as IssuerRead) : null;
  } catch {
    return null;
  }
};
const isBlock = (v: unknown): boolean => typeof v === "object" && v !== null;

/** The sender's display name in the frozen issuer (the company's trade name for an automatic send), or "". */
export function senderNameOf(issuerJson: string | null): string {
  const name = issuerOfJson(issuerJson)?.sender?.name;
  return typeof name === "string" ? name : "";
}

/**
 * Whether the sealed issuer block carries bank details (an INR block or a SWIFT block), so the email can point to them. The seal is the only source: an invoice issued with
 * no active account (allowed only with the checklist's "Bank details" house rule off) sealed `bank.inr: null` and no SWIFT block, and a credit note seals none at all.
 */
export function issuerHasBank(issuerJson: string | null): boolean {
  const bank = issuerOfJson(issuerJson)?.bank;
  return isBlock(bank?.inr) || isBlock(bank?.swift);
}

/** A PDF's name on the email: the number made safe for a file name, never the client or a title. */
export const pdfFileName = (numberDisplay: string | null): string =>
  `${(numberDisplay ?? "").replace(/[^A-Za-z0-9.-]+/g, "-").replace(/^-+|-+$/g, "") || "document"}.pdf`;

/**
 * The keys every client email about an issued document carries (`DOCUMENT_KEYS`). A credit note has no due date and no balance (they are empty strings, not zeros); `url` is the
 * personal link; `attached` is "1" only when the PDF goes with the email. `paid` is "1" when nothing is owed on the document (its balance is 0 or less, or it is an invoice for a
 * payment received); never on a credit note, which is owed by us, not to us. `bank` is "1" when the sealed issuer block carries bank details (`issuerHasBank`).
 */
export function documentData(
  doc: DocFacts,
  who: { name: string | null; url: string; attached: boolean },
): Record<string, string> {
  const credit = doc.type === "credit_note";
  return {
    first_name: firstName(who.name),
    number: doc.number_display ?? "",
    issue_date: dateText(doc.issue_date),
    due_date: credit ? "" : dateText(doc.due_date),
    total: moneyText(doc.total_minor, doc.currency),
    balance: credit ? "" : moneyText(doc.balance_minor, doc.currency),
    url: who.url,
    attached: who.attached ? "1" : "",
    paid: !credit && (doc.balance_minor <= 0 || doc.is_advance === 1) ? "1" : "",
    bank: issuerHasBank(doc.issuer) ? "1" : "",
    parent_number: doc.parent_number ?? "",
    sender_name: senderNameOf(doc.issuer),
    reason:
      (doc.type === "credit_note" || doc.type === "debit_note") && doc.reason_code
        ? noteReasonWords(doc.reason_code, doc.reason_text ?? "")
        : "",
    parent_balance:
      credit && typeof doc.parent_balance_minor === "number"
        ? moneyText(doc.parent_balance_minor, doc.currency)
        : "",
  };
}

/** The reminder's kind word for the template: an invoice (tax or export), a proforma or a debit note. */
export const reminderKind = (type: string): "invoice" | "proforma" | "debit_note" =>
  type === "proforma" ? "proforma" : type === "debit_note" ? "debit_note" : "invoice";

/** `offset_days` is the number of days (never negative) and `when` says "before", "on" or "after" the due date. */
export const reminderWhen = (
  offsetDays: number,
): { offset_days: string; when: "before" | "on" | "after" } => ({
  offset_days: String(Math.abs(offsetDays)),
  when: offsetDays < 0 ? "before" : offsetDays === 0 ? "on" : "after",
});
