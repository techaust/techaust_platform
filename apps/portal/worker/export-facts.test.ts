// Q3 (owner 2026-12-12, option A; POR-06): an export invoice's sealed statutory facts reach the portal's answer word for word as the PDF prints them, read
// from the frozen `header_extras.export` with the PDF's own shape rules. Null on every other type and on a damaged block. Invented data only.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { exportFactsOf, listItemOf } from "./invoice-summary.ts";
import { call, sessionFor } from "./test-helpers.ts";

const LUT_ENDORSEMENT =
  "SUPPLY MEANT FOR EXPORT UNDER BOND OR LETTER OF UNDERTAKING WITHOUT PAYMENT OF INTEGRATED TAX";
const IGST_ENDORSEMENT = "SUPPLY MEANT FOR EXPORT ON PAYMENT OF INTEGRATED TAX";
const lutBlock = {
  mode: "lut",
  endorsement: LUT_ENDORSEMENT,
  countryCode: "US",
  countryName: "United States",
  lut: { fy: "2627", arn: "AD1904260000000" },
  declarationRef: null,
};
const igstBlock = { ...lutBlock, mode: "igst_paid", endorsement: IGST_ENDORSEMENT, lut: null };
const extras = (exp: unknown) => JSON.stringify({ export: exp });

describe("exportFactsOf [POR-06, Q3]", () => {
  it("an LUT export: the sealed endorsement byte for byte, the LUT's ARN and year label, the country", () => {
    expect(exportFactsOf("export_invoice", extras(lutBlock))).toEqual({
      mode: "lut",
      endorsement: LUT_ENDORSEMENT,
      lut: { arn: "AD1904260000000", fyLabel: "2026-27" },
      countryName: "United States",
    });
  });

  it("the IGST route has no LUT", () => {
    expect(exportFactsOf("export_invoice", extras(igstBlock))).toEqual({
      mode: "igst_paid",
      endorsement: IGST_ENDORSEMENT,
      lut: null,
      countryName: "United States",
    });
  });

  it("a pinned declaration travels with its frozen text (the PDF's rule); either half alone is damaged", () => {
    const ref = { id: "n1", version: 2, sha256: "a".repeat(64) };
    expect(
      exportFactsOf("export_invoice", extras({ ...lutBlock, declarationRef: ref, declarationText: "Note" })),
    ).not.toBeNull();
    expect(exportFactsOf("export_invoice", extras({ ...lutBlock, declarationRef: ref }))).toBeNull();
    expect(exportFactsOf("export_invoice", extras({ ...lutBlock, declarationText: "Note" }))).toBeNull();
  });

  it("every other type, and a missing or malformed block, is null (never a throw)", () => {
    for (const type of ["tax_invoice", "proforma", "credit_note", "debit_note"])
      expect(exportFactsOf(type, extras(lutBlock)), type).toBeNull();
    for (const bad of [
      null,
      "",
      "{",
      "[]",
      JSON.stringify({}),
      JSON.stringify({ export: "x" }),
      extras({ ...lutBlock, mode: "zero" }),
      extras({ ...lutBlock, endorsement: 7 }),
      extras({ ...lutBlock, countryCode: undefined }),
      extras({ ...lutBlock, countryName: null }),
      extras({ ...lutBlock, lut: { fy: "2627" } }),
      extras({ ...lutBlock, lut: "AD1904260000000" }),
      extras({ ...lutBlock, declarationRef: undefined }),
    ])
      expect(exportFactsOf("export_invoice", bad), String(bad)).toBeNull();
  });

  it("a year token the helper can't read is printed as stored (the PDF's fallback)", () => {
    expect(
      exportFactsOf("export_invoice", extras({ ...lutBlock, lut: { fy: "26-27", arn: "A1" } }))?.lut,
    ).toEqual({
      arn: "A1",
      fyLabel: "26-27",
    });
  });
});

describe("GET /invoices/:id carries exportFacts [POR-06, Q3]", () => {
  let n = 9600;
  async function overseas(headerExtras: string | null, type = "export_invoice") {
    const clientId = crypto.randomUUID();
    const k = ++n;
    await env.DB.prepare(
      "INSERT INTO clients (id, code, legal_name, display_name, type, country, gst_status, state_code, currency) VALUES (?1, ?2, 'Overseas Buyer Inc', 'Overseas Buyer', 'business', 'US', 'overseas', NULL, 'USD')",
    )
      .bind(clientId, `XF${k}`)
      .run();
    const contact = {
      id: crypto.randomUUID(),
      clientId,
      email: `finance-xf${k}@example.test`,
      name: "Finance XF",
      finance: true,
    };
    await env.DB.prepare(
      "INSERT INTO contacts (id, client_id, name, email, portal_access, can_see_finance) VALUES (?1, ?2, ?3, ?4, 1, 1)",
    )
      .bind(contact.id, clientId, contact.name, contact.email)
      .run();
    const id = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO documents (id, type, status, client_id, currency, series, fy, number, number_display, frozen_at, subtotal_minor, taxable_minor, total_minor, balance_minor, header_extras) VALUES (?1, ?6, 'issued', ?2, 'USD', 'export', '2627', ?3, ?4, ?5, 50000, 50000, 50000, 50000, ?7)",
    )
      .bind(id, clientId, k, `TH/EXP/2627/${k}`, Date.now() - 1000, type, headerExtras)
      .run();
    return { contact, id };
  }
  const factsOf = async (headerExtras: string | null) => {
    const { contact, id } = await overseas(headerExtras);
    const { cookie } = await sessionFor(contact);
    const res = await call(`/invoices/${id}`, { cookie });
    expect(res.status).toBe(200);
    return ((await res.json()) as { document: { exportFacts: unknown } }).document.exportFacts;
  };

  it("an LUT export answers its sealed facts; the IGST route has lut null; a damaged block is null", async () => {
    expect(await factsOf(extras(lutBlock))).toEqual({
      mode: "lut",
      endorsement: LUT_ENDORSEMENT,
      lut: { arn: "AD1904260000000", fyLabel: "2026-27" },
      countryName: "United States",
    });
    expect(((await factsOf(extras(igstBlock))) as { lut: unknown }).lut).toBeNull();
    expect(await factsOf("{not json")).toBeNull();
    expect(await factsOf(null)).toBeNull();
  });
});

describe("listItemOf: the list rows' money-on-its-way flags [POR-06, Q4]", () => {
  const row = {
    id: "d1",
    type: "proforma",
    status: "issued",
    number_display: "TH/PRO/2627/0001",
    issue_date: "2026-12-01",
    due_date: "2026-12-08",
    currency: "INR",
    total_minor: 1000,
    balance_minor: 1000,
    voided_at: null,
  };
  it("maps the two columns to booleans; absent columns read false", () => {
    expect(listItemOf({ ...row, payment_pending: 1, proforma_pending: 0 }).online).toEqual({
      paymentPending: true,
      proformaPending: false,
    });
    expect(listItemOf({ ...row, payment_pending: 0, proforma_pending: 1 }).online).toEqual({
      paymentPending: false,
      proformaPending: true,
    });
    expect(listItemOf(row).online).toEqual({ paymentPending: false, proformaPending: false });
  });
  it("a withdrawn proforma carries none (as every payment field)", () => {
    expect(
      listItemOf({
        ...row,
        status: "void",
        voided_at: 1_800_000_000_000,
        payment_pending: 1,
        proforma_pending: 1,
      }).online,
    ).toBeNull();
  });
});
