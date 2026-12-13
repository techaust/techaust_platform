// The statement of account's view and content hash [ADM-CLI-04, JOB-PDF-01; M5.5b, LD79; Researched 2026-10-28, s.31 CGST Act, Rule 46 (08-C RA-28) for what a statement lists]: pure formatting from integers into the designer's layout contract
// (`StatementLayoutView`), a content hash that ignores the day it was made but not the data or the layout, and the page the designer's layout makes from it. All names, numbers and amounts are invented.
import { STATEMENT_REFUND_RETURNED_NOTE } from "@techaust/core/copy-zu";
import { AGEING_BUCKETS } from "@techaust/core/reports";
import { describe, expect, it } from "vitest";
import { STATEMENT_PDF_COPY } from "../src/layout/copy.ts";
import { renderStatementHtml, statementViewSha256 } from "../src/render.ts";
import {
  STATEMENT_LAYOUT_ID,
  type StatementView,
  type StatementViewInput,
  statementView,
} from "../src/statement-view.ts";

const input = (over: Partial<StatementViewInput> = {}): StatementViewInput => ({
  company: {
    tradeName: "TecHaust Technologies",
    legalName: "TecHaust Technologies (Sample)",
    address: "1 Sample Road, Balurghat, West Bengal",
    gstin: "19AAAAA0000A1Z5",
    stateCode: "19",
    logo: "logo-primary-color.svg",
  },
  client: {
    code: "T0042",
    legalName: "Sample Client Private Limited",
    address: {
      line1: "12 Test Street",
      city: "Kolkata",
      state: "West Bengal",
      postalCode: "700001",
      country: "IN",
    },
    gstin: "19BBBBB1111B1Z5",
  },
  currency: "INR",
  from: "2026-10-01",
  to: "2026-10-31",
  openingMinor: 5_000_00,
  entries: [
    {
      kind: "tax_invoice",
      date: "2026-10-05",
      number: "TH/INV/2627/0001",
      amountMinor: 11_800_00,
      debitMinor: 11_800_00,
      creditMinor: 0,
      balanceMinor: 16_800_00,
    },
    {
      kind: "credit_note",
      date: "2026-10-12",
      number: "TH/CN/2627/0001",
      amountMinor: 1_180_00,
      debitMinor: 0,
      creditMinor: 1_180_00,
      balanceMinor: 15_620_00,
      againstNumber: "TH/INV/2627/0001",
    },
  ],
  debitMinor: 11_800_00,
  creditMinor: 1_180_00,
  closingMinor: 15_620_00,
  billingEmail: "billing@example.test",
  generatedOn: "2026-10-28",
  ...over,
});

describe("statementView", () => {
  it("formats every amount from its integer, in the statement's currency, and leaves the empty side null", () => {
    const v: StatementView = statementView(input());
    expect(v.opening).toBe("₹5,000.00");
    expect(v.closing).toBe("₹15,620.00");
    expect(v.debits).toBe("₹11,800.00");
    expect(v.credits).toBe("₹1,180.00");
    expect(v.amountDue).toBe("₹15,620.00");
    expect(v.entries.map((e) => [e.date, e.number, e.kind, e.debit, e.credit, e.balance])).toEqual([
      ["05 Oct 26", "TH/INV/2627/0001", "tax_invoice", "₹11,800.00", null, "₹16,800.00"],
      ["12 Oct 26", "TH/CN/2627/0001", "credit_note", null, "₹1,180.00", "₹15,620.00"],
    ]);
    // 07-V §6: the credit note names the invoice it is against
    expect(v.entries[1]?.againstNumber).toBe("TH/INV/2627/0001");
    expect(v.entries[0]?.againstNumber).toBeNull();
    expect(v.period).toEqual({ from: "01 Oct 26", to: "31 Oct 26" });
    expect(v.generatedOn).toBe("28 Oct 26");
    expect(v.title).toBe("Statement of account T0042 01 Oct 26 to 31 Oct 26");
    expect(v.clientCode).toBe("T0042");
    expect(v.email).toBe("billing@example.test");
    expect(v.footerBrand).toBe("TecHaust Technologies · techaust.com · billing@example.test");
    expect(v.logo).toBe("logo-primary-color.svg");
    // portal-10 R-D5 (D-C13): the trade name heads the block, the legal name labelled as the invoices label it
    expect(v.company.name).toBe("TecHaust Technologies");
    expect(v.company.lines).toEqual([
      "Proprietor: TecHaust Technologies (Sample)",
      "1 Sample Road, Balurghat, West Bengal",
      "GSTIN 19AAAAA0000A1Z5",
      "State West Bengal (19)",
      "billing@example.test",
    ]);
    expect(v.client.lines).toEqual([
      "12 Test Street",
      "Kolkata, West Bengal, 700001",
      "India",
      "GSTIN 19BBBBB1111B1Z5",
    ]);
  });

  it("a USD statement is in dollars, and a closing balance of zero or below has no amount due", () => {
    const usd = statementView(input({ currency: "USD", closingMinor: 0 }));
    expect(usd.opening).toBe("$5,000.00");
    expect(usd.amountDue).toBeNull();
    expect(statementView(input({ closingMinor: -1_00 })).amountDue).toBeNull();
    // 07-ZX X38: a balance in credit reads "{amount} (in credit)", never with a minus sign
    expect(statementView(input({ closingMinor: -1_00 })).closing).toBe("₹1.00 (in credit)");
  });

  it("07-ZX X38: every balance below zero (opening, entries, closing) reads in credit; zero and above keep their figure", () => {
    const v = statementView(input({ openingMinor: -2_500_00, closingMinor: -1_00 }));
    expect(v.opening).toBe("₹2,500.00 (in credit)");
    expect(v.closing).toBe("₹1.00 (in credit)");
    expect(JSON.stringify(v)).not.toContain("−");
    expect(statementView(input({ closingMinor: 0 })).closing).toBe("₹0.00");
  });

  it("07-ZX X46 to X51 (Q8 C): the ageing summary is five figures in core AGEING_BUCKETS order, formatted by core, printed only while something is due", () => {
    // the view's tuple, the layout's columns and core's buckets keep one order
    expect(AGEING_BUCKETS).toEqual(["not_due", "d1_30", "d31_60", "d61_90", "d90_plus"]);
    expect(STATEMENT_PDF_COPY.ageing.columns).toHaveLength(AGEING_BUCKETS.length);
    const ageingMinor = { not_due: 1_00, d1_30: 10_000_00, d31_60: 5_000_00, d61_90: 2_00, d90_plus: 3_00 };
    const due = statementView(input({ closingMinor: 15_006_00, ageingMinor }));
    expect(due.ageing).toEqual(["₹1.00", "₹10,000.00", "₹5,000.00", "₹2.00", "₹3.00"]);
    expect(statementView(input({ currency: "USD", closingMinor: 15_006_00, ageingMinor })).ageing?.[1]).toBe(
      "$10,000.00",
    );
    const none = { not_due: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90_plus: 0 };
    expect(statementView(input({ closingMinor: 0, ageingMinor: none })).ageing).toBeNull();
    expect(statementView(input({ closingMinor: -1_00, ageingMinor: none })).ageing).toBeNull();
    expect(statementView(input({ closingMinor: 15_000_00 })).ageing).toBeNull();
    expect(statementView(input({ closingMinor: 15_000_00, ageingMinor: null })).ageing).toBeNull();
  });

  it("a company without a separate legal name, address or GSTIN prints only what it has; a client without an address prints none", () => {
    const v = statementView(
      input({
        company: {
          tradeName: "TecHaust",
          legalName: "TecHaust",
          address: null,
          gstin: null,
          stateCode: "19",
          logo: "x.svg",
        },
        client: { code: "T1", legalName: "A", address: null, gstin: null },
      }),
    );
    expect(v.company.lines).toEqual(["State West Bengal (19)", "billing@example.test"]);
    expect(v.client.lines).toEqual([]);
  });

  it("an amount that is not a whole number of minor units is refused, never rounded", () => {
    expect(() => statementView(input({ closingMinor: 1.5 }))).toThrow();
  });
});

describe("statementViewSha256", () => {
  it("depends on the IST day it was made (finding 5), the data and the address", async () => {
    const a = await statementViewSha256(statementView(input()));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    // the same day: the same hash; another day: another one (a later request renders afresh)
    expect(await statementViewSha256(statementView(input({ generatedOn: "2026-10-28" })))).toBe(a);
    expect(await statementViewSha256(statementView(input({ generatedOn: "2026-11-30" })))).not.toBe(a);
    expect(await statementViewSha256(statementView(input({ closingMinor: 15_621_00 })))).not.toBe(a);
    expect(await statementViewSha256(statementView(input({ billingEmail: "other@example.test" })))).not.toBe(
      a,
    );
  });

  it("the layout id is part of the hash: the same view under another layout id would be another object", async () => {
    // core-10 (D-V13): receipt numbers on receipt lines
    expect(STATEMENT_LAYOUT_ID).toBe("statement-7");
    const v = statementView(input());
    const content = v;
    const { canonicalJson, sha256Hex } = await import("../src/hash.ts");
    expect(await statementViewSha256(v)).toBe(
      await sha256Hex(canonicalJson({ layout: "statement-7", ...content })),
    );
    expect(await statementViewSha256(v)).not.toBe(
      await sha256Hex(canonicalJson({ layout: "statement-6", ...content })),
    );
    expect(await statementViewSha256(v)).not.toBe(
      await sha256Hex(canonicalJson({ layout: "statement-1", ...content })),
    );
  });
});

describe("core-10 (D-V13): the view carries a receipt line's receipt number", () => {
  it("a receipt line keeps its receipt number; any other kind never carries one; none given reads null", () => {
    const receipt = {
      kind: "receipt" as const,
      date: "2026-10-20",
      number: "UTRSAMPLE0001",
      amountMinor: 1_000_00,
      debitMinor: 0,
      creditMinor: 1_000_00,
      balanceMinor: 14_620_00,
    };
    const v = statementView(
      input({
        entries: [
          { ...receipt, receiptNumber: "TH/RCT/2627/0001" },
          { ...receipt, receiptNumber: null },
          { ...receipt },
          { ...receipt, kind: "tds", number: "TH/INV/2627/0001", receiptNumber: "TH/RCT/2627/0009" },
        ],
      }),
    );
    expect(v.entries.map((e) => [e.number, e.receiptNumber])).toEqual([
      ["UTRSAMPLE0001", "TH/RCT/2627/0001"],
      ["UTRSAMPLE0001", null],
      ["UTRSAMPLE0001", null],
      ["TH/INV/2627/0001", null],
    ]);
    const html = renderStatementHtml(v);
    expect(html).toContain("TH/RCT/2627/0001");
    expect(html).not.toContain("TH/RCT/2627/0009");
  });
});

describe("the page the designer's layout makes from the view", () => {
  it("prints the view: the credit note names its invoice, the amount due, the billing address and the day it was made", () => {
    const html = renderStatementHtml(statementView(input()));
    const body = html.replace(/<style>[\s\S]*?<\/style>/, "");
    expect(body).toContain("Statement of account");
    expect(body).toContain("Credit note against TH/INV/2627/0001");
    expect(body).toContain("TH/CN/2627/0001");
    expect(body).toContain("Write to billing@example.test.");
    expect(body).toContain("Generated on 28 Oct 26.");
    expect((body.match(/data-testid="entry"/g) ?? []).length).toBe(2);
    expect(body).toContain('data-testid="amount-due"');
  });

  it("a settled statement has no amount due line", () => {
    const html = renderStatementHtml(statementView(input({ closingMinor: 0 })));
    expect(html).not.toContain('data-testid="amount-due"');
  });

  it("M6.1 (07-ZH line 19; early check A1): a receipt with no number (SQL gives '', never NULL) and a TDS line, which reads 'TDS deducted'", () => {
    const view = statementView(
      input({
        entries: [
          {
            kind: "receipt",
            date: "2026-10-06",
            number: "",
            amountMinor: 5_000_00,
            debitMinor: 0,
            creditMinor: 5_000_00,
            balanceMinor: 0,
          },
          {
            kind: "tds",
            date: "2026-10-07",
            number: "TH/INV/2627/0001",
            amountMinor: 1_000_00,
            debitMinor: 0,
            creditMinor: 1_000_00,
            balanceMinor: -1_000_00,
          },
        ],
        debitMinor: 0,
        creditMinor: 6_000_00,
        closingMinor: -1_000_00,
      }),
    );
    const body = renderStatementHtml(view).replace(/<style>[\s\S]*?<\/style>/, "");
    expect(body).toContain("Payment received");
    expect(body).toContain("TDS deducted");
    expect(body).not.toContain("null");
    expect((body.match(/data-testid="entry"/g) ?? []).length).toBe(2);
  });
});

// AU45 (07-ZU): a refund of ₹200 that went out on 03 Nov and came back on 05 Dec, then a second one that came back too. Made-up refund ids.
describe("AU45: a refund that came back", () => {
  const refundPair = (id: string, out: string, back: string, before: number) =>
    [
      {
        kind: "refund",
        date: out,
        number: id,
        amountMinor: 200_00,
        debitMinor: 200_00,
        creditMinor: 0,
        balanceMinor: before + 200_00,
      },
      {
        kind: "refund_returned",
        date: back,
        number: id,
        amountMinor: 200_00,
        debitMinor: 0,
        creditMinor: 200_00,
        balanceMinor: before,
      },
    ] as const;
  const returned = (entries: StatementViewInput["entries"]) =>
    statementView(
      input({
        from: "2026-11-01",
        to: "2026-12-31",
        openingMinor: -500_00,
        entries,
        debitMinor: entries.reduce((a, e) => a + e.debitMinor, 0),
        creditMinor: entries.reduce((a, e) => a + e.creditMinor, 0),
        closingMinor: -500_00,
      }),
    );

  it("sets U2 once, only when an entry is a refund that came back (two such lines: still one note)", () => {
    const one = returned(refundPair("rfnd_SAMPLE0001", "2026-11-03", "2026-12-05", -500_00));
    expect(one.returnedNote).toBe(STATEMENT_REFUND_RETURNED_NOTE);
    const two = returned([
      ...refundPair("rfnd_SAMPLE0001", "2026-11-03", "2026-12-05", -500_00),
      ...refundPair("rfnd_SAMPLE0002", "2026-11-04", "2026-12-06", -500_00),
    ]);
    expect(two.returnedNote).toBe(STATEMENT_REFUND_RETURNED_NOTE);
    const html = renderStatementHtml(two).replace(/<style>[\s\S]*?<\/style>/, "");
    expect(html.split(STATEMENT_REFUND_RETURNED_NOTE).length - 1).toBe(1);
    expect(html.split("Refund came back").length - 1).toBe(2);
    // a refund that did not come back (in this range): no note
    const outOnly = returned(refundPair("rfnd_SAMPLE0001", "2026-11-03", "2026-12-05", -500_00).slice(0, 1));
    expect(outOnly.returnedNote).toBeNull();
    expect(statementView(input()).returnedNote).toBeNull();
    expect(renderStatementHtml(outOnly)).not.toContain(STATEMENT_REFUND_RETURNED_NOTE);
  });

  it("the returned line is a credit dated the day it came back, under the refund's id; the note is part of the hash", async () => {
    const v = returned(refundPair("rfnd_SAMPLE0001", "2026-11-03", "2026-12-05", -500_00));
    expect(v.entries[1]).toEqual({
      date: "05 Dec 26",
      number: "rfnd_SAMPLE0001",
      kind: "refund_returned",
      againstNumber: null,
      receiptNumber: null,
      debit: null,
      credit: "₹200.00",
      balance: "₹500.00 (in credit)",
    });
    expect(v.entries[0]?.debit).toBe("₹200.00");
    expect(v.amountDue).toBeNull();
    expect(await statementViewSha256(v)).not.toBe(await statementViewSha256({ ...v, returnedNote: null }));
  });
});
