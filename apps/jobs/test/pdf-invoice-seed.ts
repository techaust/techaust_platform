// Test fixtures of the invoice PDF steps (M5.1 stage B): an ISSUED tax invoice made the way the issue route makes it. The draft rows are inserted, then the real
// `invoiceSealOf` and `invoiceIssueStatements` (the very code of `POST /invoices/:id/issue`) freeze and number it, so what the snapshot step reads is what
// production reads. SAMPLE DATA ONLY: made-up names, @example.test addresses.
import { env } from "cloudflare:workers";
import { istDate, toIsoDate } from "@techaust/core/dates";
import { contentHash, type DraftContent } from "@techaust/core/documents";
import { sqlPrintfPattern } from "@techaust/core/numbering";
import { SETTINGS_DEFAULTS } from "@techaust/core/settings";
import { computeDocument } from "@techaust/core/tax";
import { headerExtrasJson, type InvoiceHeaderExtras, invoiceSealOf } from "@techaust/db/documents";
import {
  type InvoiceIssuerSnapshot,
  invoiceIssueStatements,
  type RecipientSnapshot,
} from "@techaust/db/issue";
import { withoutSignatureTrigger } from "./pdf-note-seed.ts";

export type SeededInvoice = {
  id: string;
  type: "tax_invoice" | "export_invoice" | "proforma";
  clientId: string;
  number: number;
  numberDisplay: string;
  fy: string;
  signatureKey: string | null;
  signatureBytes: Uint8Array | null;
};

let counter = 0;
const next = () => ++counter;

export const hexOf = async (bytes: Uint8Array) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
const textHex = (s: string) => hexOf(new TextEncoder().encode(s));

/** A made-up one-pixel PNG. */
export const PNG_BYTES = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="),
  (c) => c.charCodeAt(0),
);

/** The statutory lines of M5.2, held here as LITERALS (not imported): a change of the constants in core fails a test until a person has looked at it (07-S; Researched 2026-10-28, Rule 46 CGST Rules (08-C RA-05)). */
export const LITERAL_ENDORSEMENT = {
  lut: "SUPPLY MEANT FOR EXPORT/SUPPLY TO SEZ UNIT OR SEZ DEVELOPER FOR AUTHORISED OPERATIONS UNDER BOND OR LETTER OF UNDERTAKING WITHOUT PAYMENT OF INTEGRATED TAX",
  igst_paid:
    "SUPPLY MEANT FOR EXPORT/SUPPLY TO SEZ UNIT OR SEZ DEVELOPER FOR AUTHORISED OPERATIONS ON PAYMENT OF INTEGRATED TAX",
} as const;
export const LITERAL_PROFORMA_NOTICE =
  "This is not a tax invoice. A tax invoice will be issued when payment is received.";
/** core-10 (07-ZX X31): notice version 2, sealed with the marker `noticeV: 2` (a literal here too). */
export const LITERAL_PROFORMA_NOTICE_V2 =
  "This is not a tax invoice. A tax invoice will follow once payment is received or the work is delivered.";
export const SAMPLE_ARN = "AD0000000000001";

export type InvoiceSeedOptions = {
  /**
   * M5.2: the type to issue (default `tax_invoice`). An `export_invoice` is for an overseas USD client under LUT (or with IGST paid when
   * `exportMode` is `igst_paid`), with a rate, a SWIFT block and the header extras the real issue route freezes; a `proforma` carries its notice
   * and its own series.
   */
  type?: "tax_invoice" | "export_invoice" | "proforma";
  exportMode?: "lut" | "igst_paid";
  /** Seals the header WITH its extras but freezes the row WITHOUT them (`header_extras` NULL): the rows then cannot reproduce the seal. */
  dropFrozenExtras?: boolean;
  /** The instant of issue (default: now). */
  now?: number;
  lines?: number;
  /** Pins invoice notes (a terms version of kind invoice) at issue. */
  terms?: boolean;
  /** Freezes a signature reference; `bytes` is what DOCS holds under it (default: the PNG; null: nothing is stored). */
  signature?: { bytes?: Uint8Array | null; key?: string; mime?: string };
  /** Freezes `signatory: false` (the Owner switched "Authorised signatory" off at issue, 07-W 5.6). */
  signatoryOff?: boolean;
  /** Freezes the INR bank block. */
  bank?: boolean;
  /** FX-4 (A5 5): a proforma sealed with the GST estimate marker, as the issue route seals every proforma from FX-4 on (default: one sealed before it). */
  gstEstimate?: boolean;
  /** core-10 (R-D6): the sealed notice block's words and marker (default: version 1's words, no marker, as every proforma sealed before core-10). */
  proformaNotice?: { notice: string; noticeV?: 2 };
  /**
   * T4 (rt2): a tax or export invoice for a payment received (`header.advance` sealed and frozen). Without `signature` it is an invoice issued before the rule (an
   * older staging document), frozen past the 0055 trigger.
   */
  advance?: boolean;
  /** T10 (rt2): the Udyam block the issuer froze (only a tax invoice is ever issued with one; a test may freeze one elsewhere to prove the refusal). */
  udyam?: { number: string; category: "micro" | "small" | "medium" } | unknown;
  /**
   * M6.2 (early check 2, finding 6): the issuer block of the automatic tax invoice for a proforma paid online (`gateway_auto`): the company itself sends it
   * (`sender.staffId` "system", the trade name; the care-billing pattern), and the row has no `issued_by`.
   */
  systemSender?: boolean;
};

/** Makes a client and a draft tax invoice, then issues it through the real issue statements. */
export async function seedIssuedInvoice(o: InvoiceSeedOptions = {}): Promise<SeededInvoice> {
  const n = next();
  const now = o.now ?? Date.now();
  const clientId = `cli-inv-${n}`;
  const docId = `doc-inv-${n}`;
  const staffId = "usr-inv-owner";
  const sessionId = `sess-inv-${n}`;
  const type = o.type ?? "tax_invoice";
  const isExport = type === "export_invoice";
  const mode = o.exportMode ?? "lut";
  const currency = isExport ? "USD" : "INR";
  const series = type === "export_invoice" ? "export" : type === "proforma" ? "proforma" : "invoice";
  const fx = isExport ? { rateMicros: 83_123_400, date: "2026-10-27", source: "FBIL reference rate" } : null;

  await env.DB.batch([
    env.DB.prepare(
      "INSERT OR IGNORE INTO staff_users (id, email, name, role, status) VALUES (?1, 'inv-owner@example.test', 'Sample Owner', 'owner', 'active')",
    ).bind(staffId),
    env.DB.prepare(
      "INSERT INTO staff_sessions (id, user_id, last_seen_at, idle_expires_at, abs_expires_at, step_up_until) VALUES (?1, ?2, ?3, ?4, ?4, ?4)",
    ).bind(sessionId, staffId, now, now + 3_600_000),
    isExport
      ? env.DB.prepare(
          "INSERT INTO clients (id, code, legal_name, display_name, type, country, gst_status, state_code, currency, updated_at) VALUES (?1, ?2, ?3, ?3, 'business', 'US', 'overseas', NULL, 'USD', 5000)",
        ).bind(clientId, `INV${n}`, `Sample Invoice Client ${n}`)
      : env.DB.prepare(
          "INSERT INTO clients (id, code, legal_name, display_name, type, country, gst_status, state_code, currency, updated_at) VALUES (?1, ?2, ?3, ?3, 'business', 'IN', 'unregistered', '19', 'INR', 5000)",
        ).bind(clientId, `INV${n}`, `Sample Invoice Client ${n}`),
  ]);

  let termsId: string | null = null;
  let termsRef: { id: string; version: number; sha256: string } | null = null;
  if (o.terms) {
    termsId = `trm-inv-${n}`;
    const body = `Sample invoice notes ${n}.\n\n1. Payment is due on the due date.`;
    const sha = await textHex(body);
    termsRef = { id: termsId, version: 2000 + n, sha256: sha };
    await env.DB.prepare(
      "INSERT INTO terms_versions (id, kind, version, body_md, sha256) VALUES (?1, 'invoice', ?2, ?3, ?4)",
    )
      .bind(termsId, 2000 + n, body, sha)
      .run();
  }

  const lineCount = o.lines ?? 2;
  const draft: DraftContent = {
    type,
    clientId,
    contactId: null,
    title: null,
    currency,
    validityDays: null,
    termsVersionId: null,
    discountKind: null,
    discountValue: null,
    exportMode: isExport ? mode : null,
    ...(fx ? { fx } : {}),
    lines: Array.from({ length: lineCount }, (_, i) => ({
      catalogueItemId: null,
      description: `Sample invoice line ${i + 1}`,
      detail: i === 0 ? "A sample detail" : null,
      sac: "998314",
      qtyMilli: 1000,
      unit: "item",
      rateMinor: 100_000 + i * 5_000,
      discountKind: null,
      discountValue: null,
      gstRateBp: 1800,
      catalogueRateMinor: null,
      catalogueLine: null,
    })),
    sections: [],
    schedule: [],
  };
  const issueInstant = istDate(now);
  const result = computeDocument(
    {
      currency,
      documentDate: issueInstant,
      recipient: isExport
        ? { gstStatus: "overseas", country: "US" }
        : { gstStatus: "unregistered", country: "IN", stateCode: "19" },
      ...(isExport ? { exportMode: mode } : {}),
      ...(fx ? { fx: { rateMicros: fx.rateMicros } } : {}),
      lines: draft.lines.map((l) => ({ sac: l.sac, qtyMilli: l.qtyMilli, rateMinor: l.rateMinor })),
    },
    {
      tax: SETTINGS_DEFAULTS.tax,
      supplierStateCode: "19" as const,
      luts: isExport && mode === "lut" ? [{ fy: "2627", arn: SAMPLE_ARN }] : [],
    },
  );
  if (!result.ok) throw new Error(`seed: ${JSON.stringify(result.errors)}`);
  const computed = result.value;
  const contentSha = await contentHash(draft, computed);
  const updatedAt = now - 1000;

  const stmts: D1PreparedStatement[] = [
    env.DB.prepare(
      `INSERT INTO documents (id, type, status, client_id, currency, content_sha256, created_at, updated_at, export_mode, fx_rate_micros, fx_date, fx_source)
       VALUES (?1, ?5, 'draft', ?2, ?6, ?3, ?4, ?4, ?7, ?8, ?9, ?10)`,
    ).bind(
      docId,
      clientId,
      contentSha,
      updatedAt,
      type,
      currency,
      isExport ? mode : null,
      fx?.rateMicros ?? null,
      fx?.date ?? null,
      fx?.source ?? null,
    ),
  ];
  draft.lines.forEach((l, i) => {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO document_lines (id, document_id, position, description, detail, sac, qty_milli, unit, rate_minor, taxable_minor, gst_rate_bp, line_total_minor)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 0, ?10, 0)`,
      ).bind(
        `${docId}-l${i}`,
        docId,
        i,
        l.description,
        l.detail,
        l.sac,
        l.qtyMilli,
        l.unit,
        l.rateMinor,
        l.gstRateBp,
      ),
    );
  });
  await env.DB.batch(stmts);

  let signatureKey: string | null = null;
  let signatureBytes: Uint8Array | null = null;
  let signatureRef: InvoiceIssuerSnapshot["signature"] = null;
  if (o.signature) {
    signatureBytes = o.signature.bytes === undefined ? PNG_BYTES : o.signature.bytes;
    const frozenHash = await hexOf(PNG_BYTES); // what the issue froze: the bytes the Settings route stored
    signatureKey = o.signature.key ?? `settings/signature-${frozenHash.slice(0, 16)}.png`;
    signatureRef = { key: signatureKey, sha256: frozenHash, mime: o.signature.mime ?? "image/png" };
    if (signatureBytes !== null) await env.DOCS.put(signatureKey, signatureBytes);
  }

  const recipient: RecipientSnapshot = isExport
    ? {
        legalName: `Sample Invoice Client ${n}`,
        displayName: `Sample Invoice Client ${n}`,
        country: "US",
        clientType: "business",
        gstStatus: "overseas",
        address: { line1: "1 Sample Avenue", city: "Springfield", country: "US" },
      }
    : {
        legalName: `Sample Invoice Client ${n}`,
        displayName: `Sample Invoice Client ${n}`,
        country: "IN",
        clientType: "business",
        gstStatus: "unregistered",
        stateCode: "19",
      };
  const issuer: InvoiceIssuerSnapshot = {
    company: {
      tradeName: "TecHaust Technologies",
      legalName: "Sample Proprietor",
      address: "1 Sample Road, Balurghat",
      gstin: "19ABCDE1234F1ZX", // SAMPLE: not TecHaust's GSTIN
      stateCode: "19",
      logo: "logo-primary-color.svg",
      principalPlace: "2 Sample Office Lane, Balurghat",
      ...(o.udyam !== undefined ? { udyam: o.udyam as { number: string; category: "micro" } } : {}),
    },
    bank: isExport
      ? {
          inr: null,
          swift: {
            accountName: "Sample Proprietor",
            accountNo: "SAMPLEUSD0001",
            swift: "SAMPINBBXXX",
            bankName: "SAMPLE BANK",
            branch: "Sample branch",
            bankAddress: "3 Sample Bank Street, Kolkata",
            intermediary: null,
            purposeCode: "P0802",
          },
        }
      : {
          inr: o.bank
            ? {
                accountName: "Sample Proprietor",
                accountNo: "SAMPLE0001",
                ifsc: "SAMP0000001",
                bankName: "SAMPLE BANK",
                branch: null,
              }
            : null,
        },
    signature: signatureRef,
    ...(o.signatoryOff ? { signatory: false as const } : {}),
    reverseChargeText: SETTINGS_DEFAULTS.tax.reverseChargeText,
    sender: o.systemSender
      ? { staffId: "system", name: "TecHaust Technologies", email: "billing@example.test" }
      : { staffId, name: "Sample Owner", email: "inv-owner@example.test" },
  };
  const issueDate = toIsoDate(issueInstant);
  const dueDate = "2999-01-01";
  // What the real issue route seals and freezes in `header_extras` (LD37): the endorsement, the LUT letter and the country; or the notice.
  const typeExtras: Pick<InvoiceHeaderExtras, "export" | "proforma"> = isExport
    ? {
        export: {
          mode,
          endorsement: LITERAL_ENDORSEMENT[mode],
          lut: mode === "lut" ? { fy: "2627", arn: SAMPLE_ARN } : null,
          countryCode: "US",
          countryName: "United States",
          declarationRef: null,
        },
      }
    : type === "proforma"
      ? {
          proforma: {
            notice: o.proformaNotice?.notice ?? LITERAL_PROFORMA_NOTICE,
            ...(o.gstEstimate ? { gstEstimate: true as const } : {}),
            ...(o.proformaNotice?.noticeV ? { noticeV: o.proformaNotice.noticeV } : {}),
          },
        }
      : {};
  const extras: Pick<InvoiceHeaderExtras, "export" | "proforma" | "advance"> = {
    ...typeExtras,
    ...(o.advance
      ? {
          advance: {
            proformaId: "doc_proforma_sample",
            proformaNumber: "TH/PI/2627/0003",
            proformaIssueDate: "2026-10-20",
            receivedOn: issueDate,
            receiptId: `rcp_sample_${n}`,
          },
        }
      : {}),
  };
  const seal = await invoiceSealOf({
    document: {
      type,
      clientId,
      currency,
      issueDate,
      dueDate,
      contentSha256: contentSha,
      termsRef,
      exportMode: isExport ? mode : null,
    },
    computed,
    recipient,
    issuer,
    ...extras,
    ...(fx ? { fx } : {}),
  });
  const numbering = sqlPrintfPattern(SETTINGS_DEFAULTS.numbering[series]);
  const version = async (key: string) =>
    (
      await env.DB.prepare("SELECT version FROM settings WHERE key = ?1")
        .bind(key)
        .first<{ version: number }>()
    )?.version ?? null;
  const bank = await env.DB.prepare("SELECT max(updated_at) AS m FROM bank_accounts WHERE active = 1").first<{
    m: number | null;
  }>();
  const batch = invoiceIssueStatements(env.DB, {
    documentId: docId,
    type,
    series,
    fy: "2627",
    pattern: numbering.pattern,
    argOrder: numbering.argOrder,
    maxNumber: 9999,
    now,
    issueDate,
    dueDate,
    recipient,
    issuer,
    computedJson: seal.computedJson,
    snapshotSha256: seal.snapshotSha256,
    issuedBy: o.systemSender ? null : staffId,
    termsVersionId: termsId,
    headerExtras: o.dropFrozenExtras ? null : headerExtrasJson(extras),
    expected: {
      updatedAt,
      contentSha256: contentSha,
      numberingVersion: await version("numbering"),
      companyVersion: await version("company"),
      taxVersion: await version("tax"),
      paymentTermsVersion: await version("payment_terms"),
      bankStamp: bank?.m ?? null,
      clientUpdatedAt: 5000,
      contact: null,
    },
    authority: { kind: "owner", sessionId },
    bell: { clientName: `Sample Invoice Client ${n}`, linkPrefix: "/invoices/" },
  });
  if (o.advance && !o.signature)
    await withoutSignatureTrigger(() => env.DB.batch([...batch.main, ...batch.postAudit]));
  else await env.DB.batch([...batch.main, ...batch.postAudit]);
  const row = await env.DB.prepare("SELECT number, number_display, fy FROM documents WHERE id = ?1")
    .bind(docId)
    .first<{ number: number; number_display: string; fy: string }>();
  if (!row) throw new Error("seed: the invoice is gone");
  return {
    id: docId,
    type,
    clientId,
    number: row.number,
    numberDisplay: row.number_display,
    fy: row.fy,
    signatureKey,
    signatureBytes,
  };
}
