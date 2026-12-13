// What the client sees of an invoice, proforma, credit note or debit note (M5.4; POR-06, LD62; Researched 2026-10-28, s.34(3) CGST Act, Rule 53 (08-C RA-22)): a summary built from the FROZEN row of the document and its frozen lines, never from the
// R2 envelope (the full document is the PDF, which this Worker streams but never builds) and never importing `@techaust/pdf` (a 40 KB module the portal does not carry). The same function answers the
// emailed link (`/t/document`) and the signed-in routes (`/invoices/:id`), so the two can never disagree. Pure: no I/O.
import {
  formatFxRate,
  gstEstimateOfHeaderExtras,
  issueDateOf,
  NOTES_MAX,
  noteOfFromStored,
  proformaNoticeOfHeaderExtras,
} from "@techaust/core/invoices";
import { formatMoney, money } from "@techaust/core/money";
import {
  DEFAULT_ONLINE_MAX_USD_MINOR,
  DEFAULT_USD_PART_FLOOR_MINOR,
  onlineMinimumOf,
  storedFloorOf,
} from "@techaust/core/online-pay";
import { fyLabelOfToken } from "@techaust/core/pdf-jobs";
import { noticeAllowed } from "@techaust/core/portal";
import { percentFromBp } from "@techaust/core/schedule-text";
import {
  gatewayPaymentPendingSql,
  onlinePayableSql,
  proformaOnlinePendingSql,
  withdrawnSql,
} from "@techaust/db/sql-rules";

/** 07-ZH line 18 (client-facing; approved by the owner, 2026-10-31): the summary row of the TDS the client deducted. */
export const TDS_ROW_LABEL = "TDS deducted by you";
/** The types a client can open: the whole invoice family except a receipt (M6). */
export const CLIENT_INVOICE_TYPES = [
  "proforma",
  "tax_invoice",
  "export_invoice",
  "credit_note",
  "debit_note",
] as const;
/** The statuses a client can open. An ALLOW-LIST (a status added to the schema later stays closed until decided: a test compares it with the schema): no draft, no pending approval, no void (LD62). */
export const CLIENT_INVOICE_STATUSES = [
  "issued",
  "partially_paid",
  "paid",
  "partially_credited",
  "credited",
  "converted",
] as const;

const quoted = (xs: readonly string[]) => xs.map((x) => `'${x}'`).join(", ");
export const TYPES_SQL = quoted(CLIENT_INVOICE_TYPES);
export const STATUSES_SQL = quoted(CLIENT_INVOICE_STATUSES);

/** A live document in an open status (the first half of `openOrWithdrawnSql`): the only state whose PDF is served. `d` is the documents alias. */
export const openSql = (d: string) => `(${d}.voided_at IS NULL AND ${d}.status IN (${STATUSES_SQL}))`;
/**
 * ADM-INV-10 (owner, 2026-10-30, docs/13; Q3 of runs/proforma-withdraw): what a client may open: a live document in an open status, OR a withdrawn proforma
 * (a void proforma that had reached the client, `withdrawnSql`), which the client sees as withdrawn: no amount due, no due date, no PDF, never the reason.
 * Any other void document stays closed. `d` is the documents alias. A row with status `void` that passes this is therefore always a withdrawn proforma.
 */
export const openOrWithdrawnSql = (d: string) => `(${openSql(d)} OR ${withdrawnSql(d)})`;

/** The 409 of a PDF asked for a withdrawn proforma (07-ZF 20, owner-approved 2026-10-31): the stored PDF still carries the bank details (Q3). */
export const PDF_WITHDRAWN = {
  code: "withdrawn",
  message: "The PDF isn't available because this payment request was withdrawn.",
} as const;

/**
 * A withdrawn proforma among the rows the predicate above let through: a void proforma (early check B2: the type is checked too, so a void row of
 * another type, which the predicate never lets through, could never read as withdrawn).
 */
export const isWithdrawnRow = (r: { type: string; status: string }) =>
  r.type === "proforma" && r.status === "void";
/** The types that list their credit notes (final sweep P2): a tax invoice and an export invoice. A proforma or a note has none of its own. */
export const CREDITABLE_TYPES = ["tax_invoice", "export_invoice"] as const;
const CREDITABLE_SQL = quoted(CREDITABLE_TYPES);

/**
 * The parent of the document, joined once (final sweep review 7): a primary-key seek bound to the same client, so another client's document is
 * never read. Every statement that selects `SUMMARY_COLS` (as `d`) adds this join (`p`).
 */
export const SUMMARY_PARENT_JOIN =
  "LEFT JOIN documents p ON p.id = d.parent_id AND p.client_id = d.client_id";

/**
 * The columns of the frozen document the summary needs (with `SUMMARY_PARENT_JOIN`). `parent_open_id` (final sweep P15): a credit or debit note's
 * invoice, only when one the client may open itself (frozen, not void, an open status and type: the list's own rule), so the page can link to it.
 */
export const SUMMARY_COLS = `d.id, d.type, d.status, d.number_display, d.issue_date, d.due_date, d.currency, d.subtotal_minor, d.discount_minor, d.taxable_minor, d.cgst_minor, d.sgst_minor, d.igst_minor,
    d.round_off_minor, d.total_minor, d.total_inr_minor, d.paid_minor, d.credited_minor, d.balance_minor, d.tds_minor, d.issuer, d.header_extras, d.pdf_r2_key, d.viewed_at, d.voided_at,
    d.fx_rate_micros, d.fx_date, d.fx_source,
    CASE WHEN json_valid(d.computed) THEN json_extract(d.computed, '$.inr.taxableMinor') END AS inr_taxable_minor,
    CASE WHEN json_valid(d.computed) THEN json_extract(d.computed, '$.inr.igstMinor') END AS inr_igst_minor,
    CASE WHEN json_valid(d.computed) THEN json_extract(d.computed, '$.supply.type') END AS computed_supply,
    p.number_display AS parent_number,
    CASE WHEN d.type IN ('credit_note', 'debit_note') AND p.frozen_at IS NOT NULL AND p.voided_at IS NULL AND p.status IN (${STATUSES_SQL})
       AND p.type IN (${TYPES_SQL}) THEN p.id END AS parent_open_id`;

/**
 * The client's first view of one document (`?1` client, `?2` document, `?3` now; a primary-key UPDATE, 0 rows after the first view). FX-5 (owner decision
 * 2026-10-30, docs/13; 08-C RA-10): a document the client has opened can't be voided (core `viewed_by_client`, the void route's `viewed_at IS NULL`, the
 * trigger `documents_viewed_no_void`), so the view is written BEFORE the answer, in the same batch as the read that serves it, and only on a document the
 * client may open: frozen, not void, an open status and type. A void that lands first leaves `viewed_at` NULL and the read a 404; a view that lands first
 * refuses the void. `viewed_at` may be filled in once after the freeze (the frozen-document trigger allows it).
 */
export const VIEW_SQL = `UPDATE documents SET viewed_at = ?3
   WHERE client_id = ?1 AND id = ?2 AND viewed_at IS NULL AND frozen_at IS NOT NULL AND voided_at IS NULL AND status IN (${STATUSES_SQL}) AND type IN (${TYPES_SQL})`;

/** The PDF routes' view: only a PDF that is delivered counts (a 409 `pdf_pending` gives the client nothing; lead, 2026-10-30). */
export const VIEW_PDF_SQL = `${VIEW_SQL} AND pdf_r2_key IS NOT NULL`;

/** The frozen lines of one document of one client, with each line's discount as typed (the PDF's Discount column, final sweep P3). `?1` client, `?2` document. */
export const LINES_SQL =
  "SELECT l.position, l.description, l.detail, l.sac, l.qty_milli, l.unit, l.rate_minor, l.discount_kind, l.discount_value, l.taxable_minor, l.gst_rate_bp, l.cgst_minor, l.sgst_minor, l.igst_minor, l.line_total_minor FROM document_lines l JOIN documents d ON d.id = l.document_id WHERE d.client_id = ?1 AND d.id = ?2 ORDER BY l.position LIMIT 101";

/**
 * The issued credit notes of the same client against one invoice (final sweep P2, the "Credited ({numbers})" row): only notes the client may open
 * itself (frozen, not void, an open status), in the order they were issued. `?1` client, `?2` the invoice. At most `NOTES_MAX` (20) can be issued
 * per invoice (LD51), so one page holds them all. The statement sits in a batch before the document's type is known, so the type is checked here
 * (final sweep review 6): the document is read first by its primary key, and only a tax or export invoice of this client that the client may open
 * reads any note (a proforma, a note or anything else reads none). The notes are served by `documents_parent`.
 */
export const CREDIT_NOTES_SQL = `SELECT n.id, n.number_display FROM documents i
   JOIN documents n INDEXED BY documents_parent ON n.parent_id = i.id
   WHERE i.id = ?2 AND i.client_id = ?1 AND i.type IN (${CREDITABLE_SQL}) AND i.frozen_at IS NOT NULL AND i.voided_at IS NULL AND i.status IN (${STATUSES_SQL})
     AND n.client_id = ?1 AND n.type = 'credit_note' AND n.frozen_at IS NOT NULL AND n.voided_at IS NULL AND n.status IN (${STATUSES_SQL})
   ORDER BY n.frozen_at, n.id LIMIT ${NOTES_MAX}`;

export type SummaryRow = {
  id: string;
  type: string;
  status: string;
  number_display: string | null;
  issue_date: string | null;
  due_date: string | null;
  currency: string;
  subtotal_minor: number;
  discount_minor: number;
  taxable_minor: number;
  cgst_minor: number;
  sgst_minor: number;
  igst_minor: number;
  round_off_minor: number;
  total_minor: number;
  total_inr_minor: number | null;
  paid_minor: number;
  credited_minor: number;
  /** M6.1 (T8): the TDS the client deducted, recorded on the ledger (0 when none). */
  tds_minor: number;
  balance_minor: number;
  issuer: string | null;
  /** The frozen header keys (LD37); read only for a proforma's GST estimate marker (FX-4, A5 5). */
  header_extras: string | null;
  pdf_r2_key: string | null;
  viewed_at: number | null;
  /** ADM-INV-10: set only on a withdrawn proforma among the rows a client can read (`openOrWithdrawnSql`). */
  voided_at: number | null;
  parent_number: string | null;
  parent_open_id: string | null;
  /** Designer P follow-up 1 (Q3): the frozen exchange rate (`fx_*`, all three or none) and the frozen `computed.inr` figures and supply type. */
  fx_rate_micros?: number | null;
  fx_date?: string | null;
  fx_source?: string | null;
  inr_taxable_minor?: number | null;
  inr_igst_minor?: number | null;
  computed_supply?: string | null;
};
export type LineRow = {
  position: number;
  description: string;
  detail: string | null;
  sac: string | null;
  qty_milli: number;
  unit: string;
  rate_minor: number;
  /** "percent" (value in basis points) or "fixed" (value in minor units), both null when the line has no discount. */
  discount_kind: string | null;
  discount_value: number | null;
  taxable_minor: number;
  gst_rate_bp: number;
  cgst_minor: number;
  sgst_minor: number;
  igst_minor: number;
  line_total_minor: number;
};

type Bank = {
  accountName: string;
  accountNo: string;
  ifsc: string | null;
  bankName: string;
  branch: string | null;
};

type SwiftBank = {
  accountName: string;
  accountNo: string;
  swift: string;
  bankName: string;
  branch: string | null;
  bankAddress: string | null;
  intermediary: string | null;
  purposeCode: string | null;
};
/** The bank block a document prints: the INR account on an INR document, the SWIFT account on a USD one (early check finding 8). */
export type BankView = { inr: Bank | null } | { swift: SwiftBank | null };

/** The bank block as frozen into the issuer (null parts when none was saved, or the text is not JSON). Only the keys the page prints are returned. */
function bankOf(issuer: string | null, currency: string): BankView {
  const none: BankView = currency === "USD" ? { swift: null } : { inr: null };
  if (!issuer) return none;
  try {
    const bank = (JSON.parse(issuer) as { bank?: { inr?: Bank | null; swift?: SwiftBank | null } }).bank;
    if (currency === "USD") {
      const s = bank?.swift;
      return {
        swift: s
          ? {
              accountName: s.accountName,
              accountNo: s.accountNo,
              swift: s.swift,
              bankName: s.bankName,
              branch: s.branch ?? null,
              bankAddress: s.bankAddress ?? null,
              intermediary: s.intermediary ?? null,
              purposeCode: s.purposeCode ?? null,
            }
          : null,
      };
    }
    const b = bank?.inr;
    return {
      inr: b
        ? {
            accountName: b.accountName,
            accountNo: b.accountNo,
            ifsc: b.ifsc ?? null,
            bankName: b.bankName,
            branch: b.branch ?? null,
          }
        : null,
    };
  } catch {
    return none;
  }
}

export type CreditNoteRow = { id: string; number_display: string | null };

const text = (minor: number, currency: string) =>
  formatMoney(money(minor, currency === "USD" ? "USD" : "INR"));

/** A line's discount as the PDF prints it (`packages/pdf/src/invoice-view.ts`): "10 %" for a percentage, the amount for a fixed one; null for none. */
function discountText(l: LineRow, currency: string): string | null {
  if (l.discount_value === null || !Number.isSafeInteger(l.discount_value) || l.discount_value < 0)
    return null;
  if (l.discount_kind === "percent") return `${percentFromBp(l.discount_value)} %`;
  if (l.discount_kind === "fixed") return text(l.discount_value, currency);
  return null;
}

/** A credit or debit note's reason as frozen in `header_extras.noteOf` (the code, and the words typed for it); null on other types or damaged data. */
function noteReasonOf(type: string, headerExtras: string | null): { code: string; text: string } | null {
  if ((type !== "credit_note" && type !== "debit_note") || !headerExtras) return null;
  let extras: unknown;
  try {
    extras = JSON.parse(headerExtras);
  } catch {
    return null;
  }
  const noteOf =
    typeof extras === "object" && extras !== null
      ? noteOfFromStored((extras as { noteOf?: unknown }).noteOf)
      : null;
  return noteOf ? { code: noteOf.reason.code, text: noteOf.reason.text } : null;
}

/** Q3 (owner 2026-12-12, option A): the export invoice's sealed statutory facts, shown on screen word for word as on the PDF. */
export type ExportFacts = {
  mode: "lut" | "igst_paid";
  /** The Rule 46 endorsement, byte for byte as sealed. */
  endorsement: string;
  /** The LUT the export went under (its ARN and financial year, "2026-27" as the PDF prints it); null on the IGST route. */
  lut: { arn: string; fyLabel: string } | null;
  countryName: string;
};

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";

/**
 * Q3: the sealed `header_extras.export` block of an export invoice (written by the freeze, `headerExtrasJson` in `@techaust/db/documents`), read with the
 * PDF's own shape rules (`validExport` in `@techaust/pdf/invoice-envelope`: the portal doesn't carry that package). Null on every other type and on a
 * missing or damaged block: never a throw. The LUT's year label comes from the helper the PDF uses (`fyLabelOfToken`, core `pdf-jobs`).
 * Researched 2026-10-28, Rule 46 proviso, s.2(6) IGST Act (08-C RA-18): shown exactly as sealed; display only, the PDF stays the tax invoice.
 */
export function exportFactsOf(type: string, headerExtras: string | null): ExportFacts | null {
  if (type !== "export_invoice" || !headerExtras) return null;
  let extras: unknown;
  try {
    extras = JSON.parse(headerExtras);
  } catch {
    return null;
  }
  const v = isObj(extras) ? extras.export : undefined;
  if (!isObj(v)) return null;
  if ((v.mode !== "lut" && v.mode !== "igst_paid") || !isStr(v.endorsement)) return null;
  if (!isStr(v.countryCode) || !isStr(v.countryName)) return null;
  const lut = v.lut;
  if (lut !== null && !(isObj(lut) && isStr(lut.fy) && isStr(lut.arn))) return null;
  const d = v.declarationRef;
  if (
    d === null
      ? v.declarationText !== undefined
      : !(
          isObj(d) &&
          isStr(d.id) &&
          typeof d.version === "number" &&
          isStr(d.sha256) &&
          isStr(v.declarationText)
        )
  )
    return null;
  return {
    mode: v.mode,
    endorsement: v.endorsement,
    lut: isObj(lut)
      ? { arn: lut.arn as string, fyLabel: fyLabelOfToken(lut.fy as string) ?? (lut.fy as string) }
      : null,
    countryName: v.countryName,
  };
}

/** Designer P follow-up 1 (Q3 A): the PDF's "Value in INR" block as data: the rate as the PDF prints it ("83.1234"), its source and ISO day, the INR figures. */
export type InrValue = {
  rate: string;
  source: string;
  /** ISO date of the rate (the PDF prints it short; the screen formats it). */
  date: string;
  taxableMinor: number;
  /** The IGST in INR, on the IGST route only (`export_igst`), as the PDF prints its row; null on the LUT route and on a domestic supply. */
  igstMinor: number | null;
};

const safeInt = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v);

/**
 * The value in INR of a USD document exactly as the PDF prints it (`packages/pdf/src/invoice-view.ts` `inr`): only when the frozen row carries an exchange
 * rate (`fx_rate_micros`, `fx_date`, `fx_source`, the seal's `fxOfRow`; never on a proforma, whose seal has none) and its frozen `computed.inr`; the IGST only
 * on the IGST route. Null otherwise (an INR document, a USD one without a rate, damaged figures): never a throw, never a figure the PDF doesn't print.
 * Researched 2026-10-28, Rule 34(2) CGST Rules (08-C RA-21): the rate and its day as frozen; display only, the PDF stays the tax invoice.
 */
export function inrValueOf(r: SummaryRow): InrValue | null {
  if (r.type === "proforma") return null;
  const micros = r.fx_rate_micros;
  if (!safeInt(micros) || micros <= 0 || !isStr(r.fx_date) || !isStr(r.fx_source)) return null;
  if (!safeInt(r.inr_taxable_minor)) return null;
  const igstRoute = r.computed_supply === "export_igst";
  if (igstRoute && !safeInt(r.inr_igst_minor)) return null;
  return {
    rate: formatFxRate(micros),
    source: r.fx_source,
    date: r.fx_date,
    taxableMinor: r.inr_taxable_minor,
    igstMinor: igstRoute ? (r.inr_igst_minor as number) : null,
  };
}

/** Q4 A: the list rows' money-on-its-way columns (`gatewayPaymentPendingSql`, `proformaOnlinePendingSql`; 0 or 1). */
export type PendingCols = { payment_pending?: number | null; proforma_pending?: number | null };

/** The list row: what a table needs. */
export function listItemOf(
  r: Pick<
    SummaryRow,
    | "id"
    | "type"
    | "status"
    | "number_display"
    | "issue_date"
    | "due_date"
    | "currency"
    | "total_minor"
    | "balance_minor"
    | "voided_at"
  > &
    PendingCols,
) {
  // ADM-INV-10 (Q3): a withdrawn proforma lists as withdrawn, with no amount due and no due date.
  const withdrawn = isWithdrawnRow(r);
  return {
    id: r.id,
    type: r.type,
    status: withdrawn ? "withdrawn" : r.status,
    numberDisplay: r.number_display,
    issueDate: r.issue_date,
    dueDate: withdrawn ? null : r.due_date,
    currency: r.currency,
    totalMinor: r.total_minor,
    balanceMinor: withdrawn ? null : r.balance_minor,
    total: text(r.total_minor, r.currency),
    balance: withdrawn ? null : text(r.balance_minor, r.currency),
    /** ADM-INV-10: the IST day it was withdrawn (07-ZF 19's {date}); null unless withdrawn. */
    withdrawnOn: withdrawnOnOf(r),
    /** Q4 A (07-ZX X13): money on its way (the page's own flags); null on a withdrawn row, as every payment field. */
    online: withdrawn
      ? null
      : { paymentPending: r.payment_pending === 1, proformaPending: r.proforma_pending === 1 },
  };
}

/** The IST day a withdrawn proforma was withdrawn; null on every other row. */
const withdrawnOnOf = (r: { type: string; status: string; voided_at: number | null }) =>
  isWithdrawnRow(r) && r.voided_at !== null ? issueDateOf(r.voided_at) : null;

/**
 * The page's data. Money is given in minor units with the currency AND as text for the headline figures. A credit note has no due date and no balance (nothing is owed on it); a debit note's due date is its
 * own (Q30). `pdfReady` says whether the PDF exists yet (the download answers 409 `pdf_pending` until it does). No payment fields here: paying is M6 and M7.1.
 */
export function summaryOf(r: SummaryRow, lines: readonly LineRow[], creditNotes: readonly CreditNoteRow[]) {
  const isInvoice = (CREDITABLE_TYPES as readonly string[]).includes(r.type);
  // ADM-INV-10 (owner, 2026-10-30, docs/13; Q3): a withdrawn proforma shows its details as withdrawn: no amount due, no due date, no PDF, never the reason.
  const withdrawn = isWithdrawnRow(r);
  return {
    id: r.id,
    type: r.type,
    status: withdrawn ? "withdrawn" : r.status,
    /** ADM-INV-10: the IST day it was withdrawn (07-ZF 19's {date}); null unless withdrawn. */
    withdrawnOn: withdrawnOnOf(r),
    numberDisplay: r.number_display,
    issueDate: r.issue_date,
    dueDate: withdrawn ? null : r.due_date,
    currency: r.currency,
    parentNumber: r.parent_number,
    /** Final sweep P15: a note's invoice, when the client may open it (same client, open status); null otherwise and on every other type. */
    parentId: r.parent_open_id,
    /** Final sweep P15: a credit or debit note's reason as frozen (`code` is one of core `NOTE_REASONS`; `text` the words typed); null on other types. */
    noteReason: noteReasonOf(r.type, r.header_extras),
    /** Q3: an export invoice's sealed endorsement, LUT and country (the INR amount is `totals.totalInrMinor`); null on every other type. */
    exportFacts: exportFactsOf(r.type, r.header_extras),
    /** Designer P follow-up 1 (Q3 A): the PDF's "Value in INR" block (rate, source, day, taxable and, on the IGST route, IGST in INR); null when the PDF has none. */
    inr: inrValueOf(r),
    /** Final sweep P2: the issued credit notes against this invoice (the "Credited" row names them); empty on every other type. */
    creditNotes: isInvoice ? creditNotes.map((n) => ({ id: n.id, numberDisplay: n.number_display })) : [],
    /**
     * FX-4 (A5 5): a proforma sealed with the estimate marker (every one issued from FX-4 on) shows its tax heads as estimates; one sealed before shows
     * as it was. False on every other type (Researched 2026-10-28, s.31 CGST Act, Rule 46 (08-C RA-28): a proforma's GST is shown as an estimate).
     */
    gstEstimate: r.type === "proforma" && gstEstimateOfHeaderExtras(r.header_extras),
    /**
     * core-10 (R-D6, 07-ZX X31): a proforma's notice as SEALED (07-ZA item 15: the words its PDF prints), never the current constant: a proforma issued before
     * core-10 keeps version 1's words. Null on every other type, or when the sealed block's words are not the ones its marker allows (no line is shown then).
     */
    proformaNotice: r.type === "proforma" ? proformaNoticeOfHeaderExtras(r.header_extras) : null,
    totals: {
      subtotalMinor: r.subtotal_minor,
      discountMinor: r.discount_minor,
      taxableMinor: r.taxable_minor,
      cgstMinor: r.cgst_minor,
      sgstMinor: r.sgst_minor,
      igstMinor: r.igst_minor,
      roundOffMinor: r.round_off_minor,
      totalMinor: r.total_minor,
      totalInrMinor: r.total_inr_minor,
    },
    paidMinor: r.paid_minor,
    creditedMinor: r.credited_minor,
    /** M6.1 (T8; Settled by the lead on the safest reading, 2026-10-30 (08-C RA-30)): the TDS the client deducted; it counts toward the balance. */
    tdsMinor: r.tds_minor,
    /** The TDS row of the summary (07-ZH line 18, client-facing, approved by the owner 2026-10-31); null when no TDS is recorded or the request was withdrawn. */
    tdsRow:
      !withdrawn && r.tds_minor > 0 ? { label: TDS_ROW_LABEL, amount: text(r.tds_minor, r.currency) } : null,
    balanceMinor: withdrawn ? null : r.balance_minor,
    total: text(r.total_minor, r.currency),
    balance: withdrawn ? null : text(r.balance_minor, r.currency),
    lines: lines.map((l) => ({
      position: l.position,
      description: l.description,
      detail: l.detail,
      sac: l.sac,
      qtyMilli: l.qty_milli,
      unit: l.unit,
      rateMinor: l.rate_minor,
      /** Final sweep P3: the line's discount as typed ("percent": basis points; "fixed": minor units) and as the PDF prints it. */
      discountKind: l.discount_value === null ? null : l.discount_kind,
      discountValue: l.discount_value,
      discount: discountText(l, r.currency),
      taxableMinor: l.taxable_minor,
      gstRateBp: l.gst_rate_bp,
      cgstMinor: l.cgst_minor,
      sgstMinor: l.sgst_minor,
      igstMinor: l.igst_minor,
      lineTotalMinor: l.line_total_minor,
    })),
    // ADM-INV-10 (Q3 A, early check A2): no bank block on a withdrawn proforma, so nothing invites a payment. M6/M7.1 handoff: any payment field added here is null for a withdrawn proforma.
    bank: r.type === "credit_note" || withdrawn ? null : bankOf(r.issuer, r.currency),
    /** ADM-INV-10: never on a withdrawn proforma (the PDF routes answer 409 `withdrawn`). */
    pdfReady: !withdrawn && r.pdf_r2_key !== null,
    /**
     * M7.1 (L10, C13): whether "I've paid" is offered on this document (core `noticeAllowed` on the frozen row; the route checks again in SQL): `{allowed}` and,
     * when refused, the reason code. Null on a withdrawn proforma, as every payment field is (nothing invites a payment).
     */
    paidNotice: withdrawn ? null : paidNoticeOf(r),
  };
}

/** "I've paid" on a document the client can open (never a withdrawn proforma: the caller passes those as null). */
function paidNoticeOf(r: SummaryRow): { allowed: boolean; reason: string | null } {
  const v = noticeAllowed({
    type: r.type,
    status: r.status,
    balanceMinor: r.balance_minor,
    withdrawn: false,
  });
  return v.ok ? { allowed: true, reason: null } : { allowed: false, reason: v.reason };
}

export type InvoiceSummary = ReturnType<typeof summaryOf>;

// ---- M6.2: Pay now (POR-06; run file E) ------------------------------------------------------------------------------------------------------------

/**
 * What the page needs for Pay now, every query bound to the client (`?1` client, `?2` document, `?3` now): whether the document can be paid online now
 * (`onlinePayableSql`, the SQL twin of core `payableOnline`; a domestic INR client only, owner Q3 A), the open link (amount and expiry), the last payment received
 * online for it (amount and when), and whether a proforma has an online payment waiting for its tax invoice (`proformaOnlinePendingSql`: only one with its
 * requested allocation, review finding 10). Read in the same batch as the summary. Fix round 3
 * item 1: the balance and the part-payment floor (Settings › Payment terms, read as stored: the portal carries no settings schema; core `storedFloorOf`).
 */
/** A whole number setting read as stored (`json_extract`): NULL when never saved (the default applies), -1 when unreadable. */
const storedIntSql = (key: string) =>
  `(SELECT CASE WHEN NOT json_valid(s.value) THEN -1 WHEN json_type(s.value, '$.${key}') IS NULL THEN NULL
      WHEN json_type(s.value, '$.${key}') = 'integer' THEN json_extract(s.value, '$.${key}') ELSE -1 END
    FROM settings s WHERE s.key = 'payment_terms')`;

// M6.3 ("What B2 must not forget" 7; run file E): per currency, the gateway's own row of the rule table (Stripe for USD, Razorpay for INR), its part-payment
// floor (`onlineMinPartialUsdMinor` / `razorpayMinPartialInrMinor`) and, for USD, the online maximum (`overseasOnlineMaxUsdMinor`, L9); any gateway's last
// payment; and whether a gateway payment still waits on the document (`payment_pending`: Pay hidden, C4 shown). The open checkout is ONE join (review part 1,
// finding 16: it was three identical subqueries): at most one row per document is live (the partial unique index `checkout_sessions_open`).
export const ONLINE_SQL = `SELECT CASE WHEN d.currency = 'USD' THEN ${onlinePayableSql("d", "k", "stripe")} ELSE ${onlinePayableSql("d", "k", "razorpay")} END AS pay_online,
     d.type, d.currency, d.balance_minor AS balance,
     CASE WHEN d.currency = 'USD' THEN ${storedIntSql("onlineMinPartialUsdMinor")} ELSE ${storedIntSql("razorpayMinPartialInrMinor")} END AS floor,
     CASE WHEN d.currency = 'USD' THEN ${storedIntSql("overseasOnlineMaxUsdMinor")} END AS maximum,
     o.amount_minor AS open_amount, o.expires_at AS open_expires, o.provider AS open_provider,
     EXISTS (SELECT 1 FROM checkout_sessions c WHERE c.document_id = d.id AND c.client_id = ?1 AND c.status = 'capture_pending') AS pending_paypal,
     (SELECT p.amount_minor || ':' || p.recorded_at || ':' || p.provider FROM payments p JOIN checkout_sessions c ON c.id = p.checkout_id
        WHERE c.document_id = d.id AND p.client_id = ?1 AND p.provider <> 'manual' AND p.status IN ('confirmed', 'pending_verification') ORDER BY p.recorded_at DESC LIMIT 1) AS last_paid,
     ${proformaOnlinePendingSql("d", "?1")} AS proforma_pending,
     ${gatewayPaymentPendingSql("d")} AS payment_pending
   FROM documents d JOIN clients k ON k.id = d.client_id
     LEFT JOIN checkout_sessions o ON o.document_id = d.id AND o.status = 'live' AND o.client_id = ?1 AND o.expires_at > ?3
   WHERE d.client_id = ?1 AND d.id = ?2`;

export type OnlineRow = {
  pay_online: number;
  type: string;
  currency?: string;
  balance: number;
  floor: unknown;
  maximum?: unknown;
  open_amount: number | null;
  open_expires: number | null;
  open_provider?: string | null;
  pending_paypal?: number;
  last_paid: string | null;
  proforma_pending: number;
  payment_pending?: number;
};

/** The page's Pay now block (no ids of a gateway's, nothing about the payer). */
export function onlineOf(r: OnlineRow | undefined) {
  if (!r)
    return {
      payOnline: false,
      provider: null,
      wholeRupees: false,
      providers: [],
      online: {
        open: null,
        lastPaid: null,
        pendingPayPal: false,
        proformaPending: false,
        paymentPending: false,
        minimumMinor: null,
        maximumMinor: null,
      },
    };
  const [amountText, atText, paidBy] = (r.last_paid ?? "").split(":");
  const amount = Number(amountText);
  const at = Number(atText);
  const usd = r.currency === "USD";
  // The USD floor's default when the group was never saved is USD 100 (Q2 A); unreadable reads as null (the full amount only).
  const floor = usd
    ? r.floor === null || r.floor === undefined
      ? DEFAULT_USD_PART_FLOOR_MINOR
      : storedFloorOf(r.floor)
    : storedFloorOf(r.floor);
  const maximum = usd
    ? r.maximum === null || r.maximum === undefined
      ? DEFAULT_ONLINE_MAX_USD_MINOR
      : Number.isSafeInteger(r.maximum) && (r.maximum as number) >= 1
        ? (r.maximum as number)
        : null
    : null;
  // M6.3 review finding 2: a stored card floor above the card maximum (a row saved before the Settings rule): when even the smallest payment allowed is
  // above the maximum, the finance Worker refuses every press (core `payableOnline` with its limits: `above_gateway_maximum`, no fetch), so Pay is not offered.
  // The same rule as there, so a balance at or under the maximum (only the whole balance offered) still pays.
  const aboveMaximum = floor !== null && maximum !== null && onlineMinimumOf(floor, r.balance) > maximum;
  return {
    payOnline: r.pay_online === 1 && r.payment_pending !== 1 && !aboveMaximum,
    /** M6.3: the gateway of the document's currency ("Pay by card" through Stripe for USD; "Pay now" through Razorpay for INR). */
    provider: usd ? ("stripe" as const) : ("razorpay" as const),
    /** M6.4 (L21, POR-06): every gateway the document may be paid through, in the order the page offers them (one USD rule: Stripe and PayPal). */
    providers: usd ? (["stripe", "paypal"] as const) : (["razorpay"] as const),
    /** A Razorpay proforma is paid in whole rupees (LD28; 07-ZI line 7); Stripe takes cents. */
    wholeRupees: !usd && r.type === "proforma",
    online: {
      open:
        r.open_amount !== null && r.open_expires !== null
          ? { amountMinor: r.open_amount, expiresAt: r.open_expires, provider: r.open_provider ?? null }
          : null,
      lastPaid:
        r.last_paid && Number.isSafeInteger(amount) && Number.isSafeInteger(at)
          ? { amountMinor: amount, at, provider: paidBy ?? null }
          : null,
      /** M6.4 (L6): PayPal holds a capture for it (07-ZN line 10; Pay is hidden: `paymentPending` is set too). */
      pendingPayPal: r.pending_paypal === 1,
      proformaPending: r.proforma_pending === 1,
      /** M6.3 (core `payment_pending`): a gateway payment still waits on the document: Pay is hidden and C4 (or 07-ZI line 13) shows. */
      paymentPending: r.payment_pending === 1,
      /**
       * Fix round 3 item 1 (07-ZI lines 4 to 7): the smallest amount the client may pay, by the rule the finance Worker's `payAmountVerdict` enforces (core
       * `onlineMinimumOf`: the floor, never under ₹1, or the whole balance if lower; then only the full amount is offered). Null when the document can't be paid
       * online or the floor can't be read (the full amount only).
       */
      minimumMinor:
        r.pay_online === 1 && !aboveMaximum && floor !== null ? onlineMinimumOf(floor, r.balance) : null,
      /** M6.3 (L9, C6): the most one card payment may be (USD), or null (INR: no maximum). */
      maximumMinor: maximum,
    },
  };
}
