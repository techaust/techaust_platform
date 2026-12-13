// M6.5 (ADM-PAY-09, JOB-PDF-01; run file D, L4): the receipt's view from its sealed `receiptOf` (core `receiptHeaderOf`): the issuer's legal or trade name and
// the lines it has, the client, the amount and words in its currency, how it was paid, the invoices it is on and the credit it leaves. The layout itself is the
// builder's placeholder (`RECEIPT_LAYOUT_PLACEHOLDER`), designed and tested by the designer. Invented test data.
import { type ReceiptOfV1, receiptHeaderOf } from "@techaust/core/receipts";
import { describe, expect, it } from "vitest";
import { receiptView } from "../src/receipt-view.ts";

const header = (o: {
  currency?: "INR" | "USD";
  amountMinor?: number;
  provider?: string;
  mode?: string | null;
  legalName?: string | null;
  address?: string | null;
  gstin?: string | null;
  email?: string | null;
  clientGstin?: string | null;
  allocations?: {
    documentId: string;
    number: string;
    type: string;
    amountMinor: number;
    balanceMinor?: number;
  }[];
  refundedMinor?: number;
}) => {
  const h = receiptHeaderOf({
    payment: {
      id: "pay-1",
      currency: o.currency ?? "INR",
      amountMinor: o.amountMinor ?? 150_000,
      receivedOn: "2026-11-01",
      provider: o.provider ?? "manual",
      mode: o.mode === undefined ? "neft" : o.mode,
      referenceNorm: "UTR12345",
      refundedMinor: o.refundedMinor ?? 0,
    },
    allocations: (o.allocations ?? []).map((l) => ({ ...l, balanceMinor: l.balanceMinor ?? 0 })),
    client: { name: "Example Client Pvt Ltd", gstin: o.clientGstin ?? null },
    issuer: {
      tradeName: "Example Trade",
      legalName: o.legalName === undefined ? "Example Legal" : o.legalName,
      address: o.address === undefined ? "1 Example Road, Example Town" : o.address,
      gstin: o.gstin === undefined ? "19ABCDE1234F1Z5" : o.gstin,
      email: o.email === undefined ? "billing@example.test" : o.email,
    },
    issuedOn: "2026-11-03",
  });
  if (!h.ok) throw new Error(h.code);
  return h.value;
};

describe("receiptView [ADM-PAY-09]", () => {
  it("core-10 X43: a receipt-2 maps each invoice still due to its line's number and amount; a settled one has none", () => {
    const v = receiptView(
      header({
        allocations: [
          {
            documentId: "d1",
            number: "TH/INV/2627/0001",
            type: "tax_invoice",
            amountMinor: 100_000,
            balanceMinor: 0,
          },
          {
            documentId: "d2",
            number: "TH/INV/2627/0002",
            type: "tax_invoice",
            amountMinor: 50_000,
            balanceMinor: 5_90_000,
          },
        ],
      }),
      "TH/RCT/2627/0001",
    );
    expect(v.remaining).toEqual([
      { number: "TH/INV/2627/0002", amount: expect.stringContaining("5,900.00") },
    ]);
    expect(v.remaining?.[0]?.amount).toContain("₹");
  });

  it("core-10 X43: a receipt sealed as receipt-1 (before the balance data) prints no balance line", () => {
    const h = header({
      allocations: [
        {
          documentId: "d1",
          number: "TH/INV/2627/0001",
          type: "tax_invoice",
          amountMinor: 100_000,
          balanceMinor: 7_00,
        },
      ],
    });
    const { remaining: _gone, v: _v, layout: _l, ...rest } = h;
    const old: ReceiptOfV1 = { ...rest, v: 1, layout: "receipt-1" };
    expect(receiptView(old, "TH/RCT/2627/0001").remaining).toEqual([]);
    expect(receiptView(h, "TH/RCT/2627/0001").remaining).toHaveLength(1);
  });

  it("an INR bank transfer put whole on one invoice: the trade name, then the proprietor and every issuer line, no credit left", () => {
    const v = receiptView(
      header({
        allocations: [
          { documentId: "d1", number: "TH/INV/2627/0001", type: "tax_invoice", amountMinor: 150_000 },
        ],
      }),
      "TH/RCT/2627/0001",
    );
    expect(v.number).toBe("TH/RCT/2627/0001");
    // portal-10 R-D5 (D-C13): named as the invoices name the supplier
    expect(v.issuer).toEqual({
      name: "Example Trade",
      lines: [
        "Proprietor: Example Legal",
        "1 Example Road, Example Town",
        "GSTIN 19ABCDE1234F1Z5",
        "billing@example.test",
      ],
    });
    expect(v.receivedFrom).toEqual({ name: "Example Client Pvt Ltd", gstin: null });
    expect(v.amount).toContain("₹");
    expect(v.amount).toContain("1,500.00");
    expect(v.appliedTo).toEqual([
      { number: "TH/INV/2627/0001", amount: expect.stringContaining("1,500.00") },
    ]);
    expect(v.appliedMore).toBe(0);
    expect(v.heldAsCredit).toBeNull();
    expect(v.paidBy).toContain("Bank transfer");
    expect(v.reference).toBe("UTR12345");
    expect(v.issuedOn).toBeTruthy();
    expect(v.receivedOn).toBeTruthy();
  });

  it("a USD PayPal payment of a client with a GSTIN, nothing applied: the trade name with no missing lines, all of it held as credit", () => {
    const v = receiptView(
      header({
        currency: "USD",
        amountMinor: 50_000,
        provider: "paypal",
        mode: "paypal",
        legalName: null,
        address: null,
        gstin: null,
        email: "",
        clientGstin: "29ABCDE1234F1Z5",
      }),
      "TH/RCT/2627/0002",
    );
    expect(v.issuer).toEqual({ name: "Example Trade", lines: [] });
    expect(v.receivedFrom.gstin).toBe("29ABCDE1234F1Z5");
    expect(v.amount).toContain("$");
    expect(v.heldAsCredit).toContain("500.00");
    expect(v.paidBy).toContain("PayPal");
    expect(v.appliedTo).toEqual([]);
  });

  it("portal-10 R-D5: a legal name equal to the trade name, or blank, prints no proprietor line; the trade name always heads", () => {
    expect(
      receiptView(header({ legalName: "Example Trade" }), "TH/RCT/2627/0003").issuer.lines,
    ).not.toContain("Proprietor: Example Trade");
    const blank = receiptView(header({ legalName: "  " }), "TH/RCT/2627/0004").issuer;
    expect(blank.name).toBe("Example Trade");
    expect(blank.lines.some((l) => l.startsWith("Proprietor"))).toBe(false);
  });

  it("part on an invoice and a refund that succeeded: the credit left is the rest", () => {
    const v = receiptView(
      header({
        amountMinor: 200_000,
        mode: "upi",
        provider: "razorpay",
        allocations: [
          { documentId: "d2", number: "TH/INV/2627/0002", type: "tax_invoice", amountMinor: 118_000 },
        ],
        refundedMinor: 2_000,
      }),
      "TH/RCT/2627/0003",
    );
    expect(v.heldAsCredit).toContain("800.00");
    expect(v.paidBy).toContain("UPI");
  });
});
