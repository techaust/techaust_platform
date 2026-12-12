// The fixed wording printed on a proposal or estimate PDF, word for word from 07-P §1 (docs/07-content-appendix/P-m4.4-pdf-documents.md)
// and, for the terms line, 07-O §1. 07-P is approved (07-Q: all M3.4 to M4.5 copy, owner); the tax lines are Researched 2026-10-28, Rule 46 CGST Rules (08-C RA-05).
// Values (names, numbers, dates, amounts) come pre-formatted in the view; nothing here is worked out.
import { STATEMENT_REFUND_WORD } from "@techaust/core/copy-zo";
import { STATEMENT_REFUND_RETURNED_WORD } from "@techaust/core/copy-zu";
import { DEFAULT_CONTACT_EMAIL, footerLine } from "../footer.ts";

export const PDF_COPY = {
  blocks: { from: "From", preparedFor: "Prepared for", document: "Document" },
  document: { number: "No.", date: "Date", validUntil: "Valid until", currency: "Currency" },
  placeOfSupply: (label: string) => `Place of supply: ${label}`,
  cover: {
    preparedFor: "Prepared for",
    contact: (who: string) => `Your contact at TecHaust: ${who}`,
  },
  lines: {
    n: "#",
    description: "Description",
    sac: "SAC",
    qty: "Qty",
    unit: "Unit",
    rate: "Rate",
    discount: "Discount",
    taxable: "Taxable value",
    gst: "GST %",
  },
  summary: {
    heading: "Tax summary",
    taxable: "Taxable value",
    cgst: "CGST",
    sgst: "SGST",
    igst: "IGST",
  },
  words: (words: string) => `Amount in words: ${words}`,
  schedule: {
    heading: "Payment schedule",
    instalment: "Instalment",
    when: "When",
    share: "Share",
    amount: "Amount",
  },
  timeline: {
    milestone: "Milestone",
    whatYouGet: "What you get",
    targetDate: "Target date",
    payment: "Payment",
  },
  /** Researched 2026-10-28, Rule 46 CGST Rules (08-C RA-05) (07-P §1; 07 §2.4). */
  usdNote: "International projects are invoiced from India in USD as an export of services.",
  /** Researched 2026-10-28, Rule 46 CGST Rules (08-C RA-05) (07-P §1; 07 §2.4). */
  inrNote: "Prices exclude GST.",
  acceptance: {
    online: "Accept online in the TecHaust client portal:",
    record: "Your acceptance is recorded on a separate acceptance certificate. This document doesn't change.",
  },
  /** 07-Q Q11: the proposal and estimate footer is `footerLine` in view.ts (Settings "Email on documents"); this is the certificate's. */
  footer: { brand: footerLine(DEFAULT_CONTACT_EMAIL) },
  page: { word: "Page", of: "of" },
  /** 07-O §1, the terms section's text; printed only when the section itself is empty (as the admin's read view does). */
  termsLine: (version: string) => `The terms below are version ${version} of our terms.`,
  /** 07-P §2: headings of the parts the layout adds when a document has no such section (the sections carry their own titles). */
  headings: { investment: "Investment", terms: "Terms", acceptance: "Acceptance" },
} as const;

/**
 * The fixed wording printed on a tax invoice PDF, word for word from 07-R §6 (docs/07-content-appendix/R-m5.1-invoice-screens.md).
 * Client-facing; approved (07-R, by the lead under the owner's delegation, 2026-10-28); every tax line is Researched 2026-10-28, Rules 46(p), 50 and 51 CGST Rules (08-C RA-26). The reverse-charge statement is NOT here:
 * the invoice prints the text frozen with it at issue (Rule 46(p)), never a constant. 07-R's footer default notes are a placeholder, so no
 * notes are printed unless the owner set some (nothing is invented).
 */
export const INVOICE_PDF_COPY = {
  title: "Tax Invoice",
  copyMark: "ORIGINAL FOR RECIPIENT",
  header: {
    number: "Invoice number",
    date: "Invoice date",
    dueDate: "Due date",
    placeOfSupply: "Place of supply",
    stateCode: "State code",
  },
  parties: {
    from: "From",
    billedTo: "Billed to",
    gstin: "GSTIN",
    pan: "PAN",
    address: "Address",
    state: "State",
  },
  lines: {
    n: "#",
    description: "Description",
    sac: "SAC",
    qty: "Qty",
    rate: "Rate",
    discount: "Discount",
    taxable: "Taxable value",
  },
  summary: {
    heading: "Tax summary",
    sac: "SAC",
    taxable: "Taxable value",
    cgst: "CGST",
    sgst: "SGST",
    igst: "IGST",
    rate: "Rate",
    amount: "Amount",
  },
  words: (words: string) => `Amount in words: ${words}`,
  balanceDue: "Balance due",
  /** portal-10 (07-ZX X37, approved by the owner 2026-12-12): under the total of a tax invoice for a payment received, "Amount received {amount} on {date}". */
  amountReceived: "Amount received",
  receivedOn: (date: string) => `on ${date}`,
  payment: {
    heading: "How to pay",
    bank: "Bank transfer (NEFT, RTGS or IMPS) to:",
    accountName: "Account name",
    accountNumber: "Account number",
    ifsc: "IFSC",
    bankAndBranch: "Bank and branch",
    reference: (number: string) => `Please quote ${number} as the payment reference.`,
    portal: (address: string) => `Or pay in the client portal: ${address}`,
  },
  signature: { for: (legalName: string) => `For ${legalName}`, signatory: "Authorised signatory" },
  /** The signature image's description for screen readers (07-ZX X56, owner 2026-12-12). */
  signatureAlt: "Signature",
  page: { word: "Page", of: "of" },
} as const;

/**
 * The fixed wording an export invoice adds, word for word from 07-S §1 (docs/07-content-appendix/S-m5.2-invoice-types.md). Client-facing; approved
 * (07-S, by the lead under the owner's delegation, 2026-10-28); every tax line is Researched 2026-10-28, s.2(6) IGST Act, Rule 46 (08-C RA-18). The endorsement itself is NOT here: the invoice prints the text frozen with
 * it at issue (Rule 46; LD23, LD33), never a constant.
 */
export const EXPORT_PDF_COPY = {
  title: "Export Invoice",
  lut: (arn: string, fyLabel: string) => `LUT ARN: ${arn} (FY ${fyLabel})`,
  countryOfDestination: "Country of destination",
  addressOfDelivery: "Address of delivery",
  placeOfSupply: "Place of supply",
  inr: {
    heading: "Value in INR",
    rate: (rate: string, source: string, date: string) =>
      `Exchange rate: 1 USD = ₹${rate} (${source}, ${date})`,
    taxable: "Taxable value in INR",
    igst: "IGST in INR",
  },
  payment: {
    swift: "International wire (SWIFT) to:",
    beneficiary: "Beneficiary",
    accountNumber: "Account number",
    swiftBic: "SWIFT/BIC",
    bankAndBranch: "Bank and branch",
    bankAddress: "Bank address",
    /** Not in 07-S §1: borrowed from the Settings › Bank label (07-S §8 "Intermediary bank (if your bank uses one)"), its first two words. */
    intermediary: "Intermediary bank",
    purposeCode: (code: string) => `Purpose code: ${code}`,
  },
} as const;

/** The fixed wording of a proforma (07-S §2; approved by the lead under the owner's delegation, 2026-10-28). The notice under the title is NOT here: the proforma prints the text frozen with it. */
export const PROFORMA_PDF_COPY = {
  title: "Proforma Invoice",
  header: { number: "Proforma number", date: "Proforma date", validUntil: "Valid until" },
  /**
   * FX-4 (A5 5; 07-Y, approved: `APPROVED_07Y`): a tax head of a proforma sealed with the estimate marker,
   * "CGST (estimate)". Researched 2026-10-28, s.31 CGST Act, Rule 46 (08-C RA-28): a proforma's GST is shown as an estimate. A proforma sealed before
   * FX-4 has no marker and keeps its plain heads.
   */
  estimate: (head: string) => `${head} (estimate)`,
} as const;

/**
 * The fixed wording of a credit note and a debit note, word for word from 07-T §1 and §8 (docs/07-content-appendix/T-m5.3-credit-debit-notes.md).
 * Client-facing; approved (07-T, by the lead under the owner's delegation, 2026-10-28); every tax line is Researched 2026-10-28, Rule 46 CGST Rules (08-C RA-05). The invoice's number, the reason and the amounts
 * are the frozen note's (`InvoiceView.note`), never worked out here. The lines, tax summary, words, reverse charge and signature are the tax invoice's.
 */
export const NOTE_PDF_COPY = {
  credit: {
    title: "Credit Note",
    number: "Credit note number",
    effect: (invoiceNumber: string, total: string) =>
      `This credit note reduces the amount due on invoice ${invoiceNumber} by ${total}.`,
  },
  debit: {
    title: "Debit Note",
    number: "Debit note number",
    effect: (invoiceNumber: string, total: string) =>
      `This debit note increases the amount due on invoice ${invoiceNumber} by ${total}.`,
  },
  header: { date: "Date", againstInvoice: "Against invoice", invoiceDate: "Invoice date" },
  reason: (reason: string) => `Reason: ${reason}`,
  againstLine: (n: number) => `Against line ${n}`,
  /** 07-T §1 (credit) and §8 (debit): the same line. Researched 2026-10-28, Rule 46 CGST Rules (08-C RA-05). */
  rate: (rate: string, invoiceNumber: string) =>
    `Exchange rate: 1 USD = ₹${rate} (the rate of invoice ${invoiceNumber})`,
} as const;

/**
 * The fixed wording printed on a statement of account PDF (M5.5b; ADM-CLI-04, JOB-PDF-01), word for word from 07-V §6 and §6.1
 * (docs/07-content-appendix/V-m5.5b-reports-statements.md). A client may receive it; approved (07-V, by the lead under the owner's delegation, 2026-10-28). 07-ZX X39 (approved by the owner
 * 2026-12-12) adds "To" over the client's block (`to`). Before statement-6 07-V had no label for the client's block, so the block printed the client's name and address without one (nothing
 * is invented; listed in the M5.5b run file).
 */
/**
 * portal-10: the receipt's lines that 07-ZO lacked (07-ZX X40, X42, X43, approved by the owner 2026-12-12; Q7 A): "From" over our block, the balance
 * still due on an invoice the payment went on, and the closing thanks. The rest of the receipt's words are 07-ZO's (`RECEIPT_COPY`, core).
 */
export const RECEIPT_PDF_COPY = {
  from: "From",
  balanceRemaining: (invoice: string, amount: string) => `Balance remaining on ${invoice}: ${amount}`,
  thankYou: "Thank you for your payment.",
} as const;

export const STATEMENT_PDF_COPY = {
  title: "Statement of account",
  from: "From",
  period: (from: string, to: string) => `Period: ${from} to ${to}`,
  currency: (currency: string) => `Currency: ${currency}`,
  opening: "Opening balance",
  closing: "Closing balance",
  debits: "Total debits",
  credits: "Total credits",
  columns: {
    date: "Date",
    document: "Document",
    details: "Details",
    debit: "Debit",
    credit: "Credit",
    balance: "Balance",
  },
  kinds: {
    tax_invoice: "Invoice",
    export_invoice: "Export invoice",
    debit_note: "Debit note",
    /** FX-4 (full audit A5 7): "Debit note against {number}" (07-Y, approved: `APPROVED_07Y`), when the view has the invoice's number. */
    debitNoteAgainst: (againstNumber: string) => `Debit note against ${againstNumber}`,
    /** 07-V §6 "Credit note against {number}": with the invoice's number when the view has it. */
    credit_note: (againstNumber: string) => `Credit note against ${againstNumber}`,
    receipt: "Payment received",
    /** M6.1 (07-ZH line 19, approved by the owner 2026-10-31): the tax the client deducted at source. */
    tds: "TDS deducted",
    /** M6.5: a refund (07-ZO, approved: `APPROVED_07ZO`; `@techaust/core/copy-zo`). */
    refund: STATEMENT_REFUND_WORD,
    /** AU45 (07-ZU U1): a refund that came back to us (a credit); `@techaust/core/copy-zu`. */
    refund_returned: STATEMENT_REFUND_RETURNED_WORD,
  },
  amountDue: (closing: string) => `Amount due: ${closing}`,
  /** portal-10 (07-ZX X39, approved by the owner 2026-12-12): the label over the client's block. */
  to: "To",
  /** portal-10 (07-ZX X38, approved by the owner 2026-12-12): a balance the client is in credit by, printed without a minus sign. */
  inCredit: (amount: string) => `${amount} (in credit)`,
  /**
   * portal-10 (07-ZX X46 to X51, approved by the owner 2026-12-12 17:58 IST; Q8 C): the amount due by days past the due date, one column per core
   * `AGEING_BUCKETS` entry in its order (`not_due`, `d1_30`, `d31_60`, `d61_90`, `d90_plus`; a test holds the two together).
   */
  ageing: {
    heading: "Amount due by days overdue",
    columns: [
      "Not yet due",
      "1–30 days overdue",
      "31–60 days overdue",
      "61–90 days overdue",
      "Over 90 days overdue",
    ],
  },
  questions: (email: string) => `Questions about this statement? Write to ${email}.`,
  generatedOn: (date: string) => `Generated on ${date}.`,
  page: { word: "Page", of: "of" },
} as const;

/**
 * T10 (rt2): the Udyam registration, word for word from 07-ZC (APPROVED by the owner, 2026-10-31). `categories` are line 5's options (the admin's select and the
 * printed words, L3); `line` is line 6, printed on a tax invoice and its on-screen paper under the GSTIN line, as ONE text node (`missingStatutoryLine` checks it).
 * `line` takes the category as sealed: a key it has no words for (possible after a later change of the categories, OPEN (08-C RB-39)) is printed as
 * stored, so an older sealed invoice still prints.
 * Owner's choice, not a legal requirement: Researched 2026-10-30, MSMED ss.15–16 (08-C RB-39(a)).
 */
export const UDYAM_COPY = {
  categories: { micro: "Micro enterprise", small: "Small enterprise", medium: "Medium enterprise" },
  line: (number: string, category: string) =>
    `Udyam Registration No. ${number} (${udyamCategoryWords(category)})`,
} as const;

/** The words of a sealed category: line 5's words for a key it knows (own keys only, so "constructor" is not one), else the category as stored. */
function udyamCategoryWords(category: string): string {
  const words: Readonly<Record<string, string>> = UDYAM_COPY.categories;
  return Object.hasOwn(words, category) ? (words[category] ?? category) : category;
}

/**
 * T11: the deed of assignment's own fixed words (07-ZJ, docs/07-content-appendix/ZJ-t11-deed.md). Every sentence of the deed is core `deedText`'s (07-ZE). The
 * Schedule labels are 07-ZJ line 2 (client-facing): `labels` stays null until the lead approves them, so the PDF prints the values without labels and no
 * "[Placeholder]" mark is ever stored in a write-once PDF.
 */
// Line 2 APPROVED by the lead under the owner's delegation, 2026-11-01.
export const APPROVED_07ZJ_PDF_LABELS: boolean = true;
const DEED_SCHEDULE_LABELS = {
  deliverables: "Deliverables",
  location: "Where it was delivered",
  deliveredDates: "Delivered on",
  tools: "Pre-existing tools",
  thirdParty: "Third-party and open-source parts",
} as const;
export const DEED_PDF_COPY: { labels: typeof DEED_SCHEDULE_LABELS | null } = {
  labels: APPROVED_07ZJ_PDF_LABELS ? DEED_SCHEDULE_LABELS : null,
};

/** The line under the title of a tax or export invoice issued for a payment received against a proforma (07-S §8, Q9; approved by the lead under the owner's delegation, 2026-10-28). */
export const advanceLine = (
  proformaNumber: string,
  proformaDate: string,
  receivedOn: string,
  igstNoLutFy: string | null = null,
) =>
  igstNoLutFy === null
    ? `Against proforma ${proformaNumber} of ${proformaDate}, payment received on ${receivedOn}.`
    : `Against proforma ${proformaNumber} of ${proformaDate}, payment received on ${receivedOn}. Issued with IGST: no LUT was in place for FY ${igstNoLutFy}.`;

/**
 * The line units as words (M6.3 staging fixes, part 3; the lead's decision of 2026-11-02 under the owner's delegation, 07-ZM "Review changes"). A line stores
 * the catalogue's unit CODE (`CATALOGUE_UNITS`: fixed, milestone, month, hour, workflow, connector, document); the PDFs printed the code itself, so a
 * fixed-price line, and the line of an invoice for a payment received, read "1 fixed". The layouts print these words instead: singular for a quantity of
 * exactly 1, plural for any other. The frozen line keeps its code. A unit that is no code (an older document's typed unit) prints as it was typed.
 */
export const UNIT_WORDS: Readonly<Record<string, readonly [singular: string, plural: string]>> = {
  fixed: ["lump sum", "lump sums"],
  milestone: ["milestone", "milestones"],
  month: ["month", "months"],
  hour: ["hour", "hours"],
  workflow: ["workflow", "workflows"],
  connector: ["connector", "connectors"],
  document: ["document", "documents"],
};

/** A line's unit as printed beside its quantity (`qty` as the view formats it: "1", "1.5", "10"). */
export function unitWord(unit: string, qty: string): string {
  const words = Object.hasOwn(UNIT_WORDS, unit) ? UNIT_WORDS[unit] : undefined;
  if (!words) return unit;
  return qty === "1" ? words[0] : words[1];
}
