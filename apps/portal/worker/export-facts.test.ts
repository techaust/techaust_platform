// Q3 (owner 2026-12-12, option A; POR-06): an export invoice's sealed statutory facts reach the portal's answer word for word as the PDF prints them, read
// from the frozen `header_extras.export` with the PDF's own shape rules. Null on every other type and on a damaged block. Invented data only.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { exportFactsOf, inrValueOf, listItemOf, type SummaryRow } from "./invoice-summary.ts";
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
  type Fx = {
    micros: number | null;
    date: string | null;
    source: string | null;
    computed: string | null;
    currency?: string;
  };
  async function overseas(headerExtras: string | null, type = "export_invoice", fx?: Fx) {
    const clientId = crypto.randomUUID();
    const k = ++n;
    const inr = fx?.currency === "INR";
    await env.DB.prepare(
      "INSERT INTO clients (id, code, legal_name, display_name, type, country, gst_status, state_code, currency) VALUES (?1, ?2, 'Overseas Buyer Inc', 'Overseas Buyer', 'business', ?3, ?4, ?5, ?6)",
    )
      .bind(
        clientId,
        `XF${k}`,
        inr ? "IN" : "US",
        inr ? "unregistered" : "overseas",
        inr ? "19" : null,
        inr ? "INR" : "USD",
      )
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
      "INSERT INTO documents (id, type, status, client_id, currency, series, fy, number, number_display, frozen_at, subtotal_minor, taxable_minor, total_minor, balance_minor, header_extras, fx_rate_micros, fx_date, fx_source, computed) VALUES (?1, ?6, 'issued', ?2, ?12, ?13, '2627', ?3, ?4, ?5, 50000, 50000, 50000, 50000, ?7, ?8, ?9, ?10, ?11)",
    )
      .bind(
        id,
        clientId,
        k,
        `TH/EXP/2627/${k}`,
        Date.now() - 1000,
        type,
        headerExtras,
        fx?.micros ?? null,
        fx?.date ?? null,
        fx?.source ?? null,
        fx?.computed ?? null,
        fx?.currency ?? "USD",
        type === "tax_invoice" ? "invoice" : "export",
      )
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

  // Designer P follow-up 1: `inr` from the frozen columns, through the real route and SQL
  const inrOf = async (fx: Fx, headerExtras: string | null = extras(lutBlock)) => {
    const { contact, id } = await overseas(
      headerExtras,
      fx.currency === "INR" ? "tax_invoice" : "export_invoice",
      fx,
    );
    const { cookie } = await sessionFor(contact);
    const res = await call(`/invoices/${id}`, { cookie });
    expect(res.status).toBe(200);
    return ((await res.json()) as { document: { inr: unknown } }).document.inr;
  };
  const computed = (supply: string, igst: number) =>
    JSON.stringify({
      supply: { type: supply },
      inr: {
        taxableMinor: 41_56_170,
        igstMinor: igst,
        cgstMinor: 0,
        sgstMinor: 0,
        roundOffMinor: 0,
        totalMinor: 41_56_170 + igst,
      },
    });
  const RATE = { micros: 83_123_400, date: "2026-12-01", source: "RBI reference rate" };

  it("inr: the LUT route (no IGST row), the IGST route (its IGST in INR), null for a missing rate or an INR document", async () => {
    expect(await inrOf({ ...RATE, computed: computed("export_lut", 0) })).toEqual({
      rate: "83.1234",
      source: "RBI reference rate",
      date: "2026-12-01",
      taxableMinor: 41_56_170,
      igstMinor: null,
    });
    expect(await inrOf({ ...RATE, computed: computed("export_igst", 7_48_111) }, extras(igstBlock))).toEqual({
      rate: "83.1234",
      source: "RBI reference rate",
      date: "2026-12-01",
      taxableMinor: 41_56_170,
      igstMinor: 7_48_111,
    });
    // a USD document with no rate frozen
    expect(
      await inrOf({ micros: null, date: null, source: null, computed: computed("export_lut", 0) }),
    ).toBeNull();
    // computed that is not JSON never throws in SQL
    expect(await inrOf({ ...RATE, computed: "{not json" })).toBeNull();
    // an INR document: no rate, computed.inr null
    expect(
      await inrOf(
        {
          micros: null,
          date: null,
          source: null,
          computed: JSON.stringify({ supply: { type: "intra" }, inr: null }),
          currency: "INR",
        },
        null,
      ),
    ).toBeNull();
  });
});

// Designer P follow-up 1 (Q3 A, Tier A display): the PDF's "Value in INR" block reaches the portal from the frozen fx_* columns and computed.inr.
describe("inrValueOf: the value in INR as the PDF prints it [POR-06, Q3]", () => {
  const base = {
    type: "export_invoice",
    fx_rate_micros: 83_123_400,
    fx_date: "2026-12-01",
    fx_source: "RBI reference rate",
    inr_taxable_minor: 41_56_170,
    inr_igst_minor: 0,
    computed_supply: "export_lut",
  } as unknown as SummaryRow;
  const at = (over: Record<string, unknown>) => inrValueOf({ ...base, ...over } as SummaryRow);

  it("an LUT export: the rate as the PDF prints it, its source and day, the taxable value in INR; no IGST row", () => {
    expect(inrValueOf(base)).toEqual({
      rate: "83.1234",
      source: "RBI reference rate",
      date: "2026-12-01",
      taxableMinor: 41_56_170,
      igstMinor: null,
    });
  });

  it("the IGST route adds the IGST in INR (the PDF's 'IGST in INR' row)", () => {
    expect(at({ computed_supply: "export_igst", inr_igst_minor: 7_48_111 })?.igstMinor).toBe(7_48_111);
    // an IGST route whose IGST figure is missing or damaged shows nothing rather than half the block
    expect(at({ computed_supply: "export_igst", inr_igst_minor: null })).toBeNull();
  });

  it("null when the PDF prints no block: an INR document, a missing rate, a proforma, damaged figures", () => {
    // an INR document: no rate and no computed.inr
    expect(at({ fx_rate_micros: null, fx_date: null, fx_source: null, inr_taxable_minor: null })).toBeNull();
    // a missing rate (any of the three columns), or no computed.inr
    expect(at({ fx_rate_micros: null })).toBeNull();
    expect(at({ fx_date: null })).toBeNull();
    expect(at({ fx_source: null })).toBeNull();
    expect(at({ inr_taxable_minor: null })).toBeNull();
    // a proforma's seal carries no rate (the PDF prints none)
    expect(at({ type: "proforma" })).toBeNull();
    for (const bad of [0, -1, 1.5, 2 ** 53]) expect(at({ fx_rate_micros: bad }), String(bad)).toBeNull();
    expect(at({ inr_taxable_minor: 1.5 })).toBeNull();
    // columns absent altogether (an older row shape)
    expect(inrValueOf({ type: "export_invoice" } as unknown as SummaryRow)).toBeNull();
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
