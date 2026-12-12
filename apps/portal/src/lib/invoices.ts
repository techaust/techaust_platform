// What the invoice screens share (M5.4; POR-06, Q49, LD62): the status a client reads, amounts and quantities as text, and the invoice link's token.
// Nothing here adds up money: every amount is the server's (minor units from the frozen row), formatted through core; the status is chosen from the
// server's status, balance and due date, never computed from amounts.
import { istDate, toIsoDate } from "@techaust/core/dates";
import { formatMoney, money, negate } from "@techaust/core/money";
import { EXPORT_PDF_COPY, NOTE_PDF_COPY } from "@techaust/pdf/copy";
import { type InvoiceSummary, RequestError } from "../api.ts";
import { INV } from "../copy-invoices.ts";
import { WITHDRAWN_ZF } from "../copy-zf.ts";
import { ZX_COPY } from "../copy-zx.ts";
import { moneyText } from "./money.ts";
import { dateText } from "./offers.ts";

/** A deduction as the PDF prints it (core's `negate`, never a sum here): the discount line. */
export const minusMoneyText = (minor: number, currency: string) =>
  formatMoney(negate(money(minor, currency === "USD" ? "USD" : "INR")));

/** Milli-units as a decimal text: 1000 is "1", 1500 is "1.5" (the PDF's own rule). */
export function qtyText(qtyMilli: number): string {
  const s = String(Math.abs(qtyMilli)).padStart(4, "0");
  const whole = s.slice(0, -3);
  const frac = s.slice(-3).replace(/0+$/, "");
  return `${qtyMilli < 0 ? "-" : ""}${whole}${frac === "" ? "" : `.${frac}`}`;
}

/**
 * 07-U §3's five statuses, a withdrawn payment request (ADM-INV-10, 07-ZF 18) and money on the way (Q4 A, 07-ZX X13); a credit note owes nothing, so it has
 * none of its own.
 */
export type ClientInvoiceStatus =
  | "due"
  | "overdue"
  | "paid"
  | "credited"
  | "void"
  | "withdrawn"
  | "processing"
  | null;

/** Today in IST as `YYYY-MM-DD` (the due dates are IST days). */
export const todayIst = (now = Date.now()): string => toIsoDate(istDate(now));

/**
 * Q4 A (owner 2026-12-12): while an online payment is being checked (`paymentPending`) or a proforma paid online waits for its tax invoice
 * (`proformaPending`), a document with a balance reads "Processing", not Due or Overdue, so the client doesn't pay twice. The flags are the server's
 * (`onlineOf` in worker/invoice-summary.ts); a list row without them reads as before.
 */
export function clientStatus(
  d: {
    type: string;
    status: string;
    balanceMinor: number | null;
    dueDate: string | null;
    online?: { paymentPending?: boolean; proformaPending?: boolean } | null;
  },
  today: string,
): ClientInvoiceStatus {
  if (d.status === "withdrawn") return "withdrawn";
  if (d.status === "void") return "void";
  if (d.type === "credit_note") return null;
  if (d.balanceMinor !== null && d.balanceMinor > 0) {
    if (d.online?.paymentPending === true || d.online?.proformaPending === true) return "processing";
    return d.dueDate !== null && d.dueDate < today ? "overdue" : "due";
  }
  if (d.status === "credited") return "credited";
  return "paid";
}

export const statusLabel = (s: Exclude<ClientInvoiceStatus, null>) =>
  s === "withdrawn" ? WITHDRAWN_ZF.status : s === "processing" ? ZX_COPY.status.processing : INV.status[s];

/** ADM-INV-10: a payment request TecHaust withdrew after the client received it (the server's `status`). */
export const isWithdrawnDoc = (d: { status: string }) => d.status === "withdrawn";

/**
 * A note's frozen reason as its PDF prints it (07-T §1, `packages/pdf/src/layout/invoice.ts`): "Reason: {label}", with the words typed for it on a line
 * of their own; for "Other", the words typed are the reason itself. Nothing for a document that isn't a note (final sweep P15).
 */
export function noteReasonLines(
  r: InvoiceSummary["noteReason"],
): { line: string; detail: string | null } | null {
  if (!r) return null;
  const typed = r.text.trim();
  const other = r.code === "other" && typed !== "";
  return {
    line: INV.pdf.reason(other ? typed : INV.pdf.reasonLabel(r.code)),
    detail: !other && typed !== "" ? typed : null,
  };
}

/**
 * The totals under the lines, as the PDF lists them (only the heads that apply; Total last and strong). Every amount is the server's, formatted here.
 * FX-4 review M1 (A5 5): a proforma sealed with the estimate marker (`gstEstimate`) names its tax heads "CGST (estimate)" as its PDF does; one sealed
 * before FX-4 (no marker, or an older API without the field) keeps the plain heads.
 */
export function totalsRows(d: Pick<InvoiceSummary, "type" | "currency" | "totals" | "gstEstimate">) {
  const t = d.totals;
  const m = (n: number) => moneyText(n, d.currency);
  const head = (h: string) => (d.type === "proforma" && d.gstEstimate === true ? INV.pdf.estimateHead(h) : h);
  const rows: { label: string; value: string; strong?: boolean }[] = [];
  if (t.discountMinor !== 0) {
    rows.push({ label: INV.pdf.totals.subtotal, value: m(t.subtotalMinor) });
    rows.push({ label: INV.pdf.totals.discount, value: minusMoneyText(t.discountMinor, d.currency) });
  }
  rows.push({ label: INV.pdf.totals.taxable, value: m(t.taxableMinor) });
  if (t.cgstMinor !== 0 || t.sgstMinor !== 0) {
    rows.push({ label: head(INV.pdf.totals.cgst), value: m(t.cgstMinor) });
    rows.push({ label: head(INV.pdf.totals.sgst), value: m(t.sgstMinor) });
  }
  if (t.igstMinor !== 0) rows.push({ label: head(INV.pdf.totals.igst), value: m(t.igstMinor) });
  if (t.roundOffMinor !== 0) rows.push({ label: INV.pdf.totals.roundOff, value: m(t.roundOffMinor) });
  rows.push({ label: INV.pdf.totals.total, value: m(t.totalMinor), strong: true });
  return rows;
}
export const typeLabel = (type: string) => INV.types[type] ?? INV.types.tax_invoice ?? type;

// ---- The invoice link (POR-06) ---------------------------------------------------------------------------------------------------------------
// The email's link is `<portal>/i#t=<token>` (`invoiceLinkUrl` in @techaust/core/offers): the fragment never reaches a server or a log. As the offer
// link (lib/offers.ts): read once before the app renders, stripped from the address bar and the history entry, kept for this tab only, and sent only
// in a request BODY.

export const INVOICE_LINK_PATH = "/i";
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const KEY = "ta.invoice-link";

type Loc = { pathname: string; search: string; hash: string };
type Hist = { replaceState: (data: unknown, unused: string, url?: string) => void };
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Q1 A (owner 2026-12-12): this tab pressed "Open document" for its stored link (a reload then opens it directly). */
const OPENED_KEY = "ta.invoice-link-opened";

/** Runs a storage call, ignoring a storage that refuses (private mode). */
const quietly = (f: () => void) => {
  try {
    f();
  } catch {
    // Storage refused: nothing kept.
  }
};

/**
 * Reads `#t=` on the link's path and strips the fragment. A new well-formed token is kept for this tab and needs the "Open document" press again (the
 * opened flag is cleared); P-C19: a `t` of the wrong shape is no token AND forgets the tab's earlier one, so a broken new link never opens an old document.
 * No `t` at all (a reload): the tab's kept token.
 */
export function takeInvoiceToken(loc: Loc, hist: Hist, store: Store | null): string | null {
  if (loc.pathname !== INVOICE_LINK_PATH) return null;
  const { hash, pathname, search } = loc;
  if (hash) hist.replaceState(null, "", pathname + search);
  const t = new URLSearchParams(hash.replace(/^#/, "")).get("t");
  if (t !== null) {
    quietly(() => store?.removeItem(OPENED_KEY));
    if (!TOKEN.test(t)) {
      quietly(() => store?.removeItem(KEY));
      return null;
    }
    // Storage refused (private mode): the token still works in memory for this page.
    quietly(() => store?.setItem(KEY, t));
    return t;
  }
  try {
    const kept = store?.getItem(KEY) ?? null;
    return kept && TOKEN.test(kept) ? kept : null;
  } catch {
    return null;
  }
}

/** Whether this tab already pressed "Open document" for its kept link (storage-safe: a refusing storage reads as not opened). */
export function invoiceLinkOpened(store: Store | null): boolean {
  try {
    return store?.getItem(OPENED_KEY) === "1";
  } catch {
    return false;
  }
}

/** Records the press of "Open document" for this tab (storage-safe). */
export function markInvoiceLinkOpened(store: Store | null): void {
  quietly(() => store?.setItem(OPENED_KEY, "1"));
}

let invoiceToken: string | null = null;

/** This tab's `sessionStorage`, or null where reading it throws (some privacy modes). */
export function sessionStore(): Store | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** main.tsx calls this once, before the router is created. */
export function captureInvoiceToken(loc: Loc = location, hist: Hist = history) {
  invoiceToken = takeInvoiceToken(loc, hist, sessionStore());
}

export const capturedInvoiceToken = () => invoiceToken;

/** `TH/INV/2627/0007` → `TH-INV-2627-0007.pdf` (only when the server sends no name). */
export const invoicePdfName = (numberDisplay: string | null) =>
  `${(numberDisplay ?? "invoice").replaceAll("/", "-")}.pdf`;

/**
 * What a failed PDF download says, and whether the page must load the document again. A 409 `withdrawn` means the payment request was withdrawn
 * while the page was open (ADM-INV-10, 07-ZF 20): the page reloads so it shows the withdrawn view (no balance, no bank details, no PDF button)
 * under that line (review L3). `otherwise` words any other failure (the load-problem text).
 */
export function pdfFailure(
  e: unknown,
  otherwise: (e: unknown) => string,
  link: boolean,
): { text: string; reload: boolean } {
  if (e instanceof RequestError && e.code === "pdf_pending") return { text: INV.pdfNotReady, reload: false };
  if (e instanceof RequestError && e.code === "withdrawn")
    return { text: WITHDRAWN_ZF.pdfRefused, reload: true };
  // P-C11: on the emailed link a 404 is the link that ended; signed in, the person used no link: the PDF isn't available (07-ZX X18).
  if (e instanceof RequestError && e.status === 404)
    return { text: link ? INV.linkEnded : ZX_COPY.pdfMissing, reload: false };
  return { text: otherwise(e), reload: false };
}

/**
 * portal-10 D2: the PDF's "Value in INR" block as text, word for word (`@techaust/pdf/copy`) from the sealed `inr` (builder D): the rate line with its source
 * and day, or "the rate of invoice {number}" on a credit or debit note (its PDF prints its invoice's rate); the taxable value in INR; the IGST in INR on the
 * IGST route only (`igstMinor` null on the LUT route, where the PDF has no such row). The day is the portal's long date, as every date on screen (the PDF
 * keeps its short one). Formatting only: every figure is the server's, through core.
 */
export function inrValueText(
  doc: Pick<InvoiceSummary, "type" | "parentNumber">,
  inr: NonNullable<InvoiceSummary["inr"]>,
): { heading: string; rate: string; rows: { label: string; value: string }[] } {
  const note = (doc.type === "credit_note" || doc.type === "debit_note") && doc.parentNumber !== null;
  const I = EXPORT_PDF_COPY.inr;
  const rows: { label: string; value: string }[] = [
    { label: I.taxable, value: moneyText(inr.taxableMinor, "INR") },
  ];
  if (inr.igstMinor !== null) rows.push({ label: I.igst, value: moneyText(inr.igstMinor, "INR") });
  return {
    heading: I.heading,
    rate: note
      ? NOTE_PDF_COPY.rate(inr.rate, doc.parentNumber as string)
      : I.rate(inr.rate, inr.source, dateText(inr.date)),
    rows,
  };
}
