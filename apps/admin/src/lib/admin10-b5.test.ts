// admin-10 (project-10 stream A), fix step b5 after review 1 [ADM-G-03]: R4 (a USD refund's INR figure in rupees), and the steps that follow in this file.
import { describe, expect, it } from "vitest";
import { auditCsv, readSummary } from "./audit.ts";

describe("R4: the audit log shows a refund's INR figure in rupees", () => {
  it("refund.inr on a USD refund: the bank's INR debit reads as rupees, never dollars", () => {
    const r = readSummary({
      refundId: "01a26a01-0000-4000-8000-000000000001",
      paymentId: "01a26a01-0000-4000-8000-000000000002",
      currency: "USD",
      inrMinor: 8_300_000,
    });
    expect(r.facts).toEqual([
      { field: "Currency", value: "USD" },
      { field: "INR amount", value: "₹83,000.00" },
    ]);
  });

  it("any key ending in InrMinor is INR too; the summary's other money keeps its own currency", () => {
    const r = readSummary({ currency: "USD", amountMinor: 100_000, bankInrMinor: 8_312_345 });
    expect(r.facts).toEqual([
      { field: "Currency", value: "USD" },
      { field: "Amount", value: "$1,000.00" },
      { field: "Bank inr", value: "₹83,123.45" },
    ]);
  });

  it("an INR figure reads as rupees even when the summary names no currency", () => {
    expect(readSummary({ inrMinor: 50_000 }).facts).toEqual([{ field: "INR amount", value: "₹500.00" }]);
  });

  it("the CSV carries the same rupee figure", () => {
    const csv = auditCsv([
      {
        id: "a1",
        at: Date.UTC(2026, 11, 12, 6, 0),
        actorType: "staff",
        actorId: null,
        actorName: null,
        role: "owner",
        action: "refund.inr",
        entityType: "refund",
        entityId: "r1",
        summary: { currency: "USD", inrMinor: 8_300_000 },
        ip: null,
        userAgent: null,
      },
    ]);
    expect(csv).toContain("INR amount: ₹83,000.00");
    expect(csv).not.toContain("$83,000.00");
  });
});
