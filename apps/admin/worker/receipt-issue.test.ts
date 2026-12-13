// core-10 (07-ZX X43; ADM-PAY-09, JOB-PDF-01): the receipt's sealed balance lines. `issueReceipt` reads each invoice's balance with the allocations in its own
// read batch and seals it as `receiptOf.remaining` (`receipt-2`); a settled invoice has no line, and a later payment never moves a sealed receipt. Invented test data.
import { env } from "cloudflare:workers";
import { RECEIPT_LAYOUT_ID, type ReceiptOf, receiptSealOf } from "@techaust/core/receipts";
import { beforeEach, describe, expect, it } from "vitest";
import { issueReceipt } from "./receipt-issue.ts";
import { one, sessionFor } from "./test-helpers.ts";
import { currentFy } from "./test-invoice-types.ts";
import { putCompany } from "./test-invoices.ts";
import { recordBody, recorded } from "./test-payments.ts";
import { beforeBatchHolding } from "./test-quotes.ts";
import { addDoc, mkReportClient } from "./test-reports.ts";

const owner = () => sessionFor("owner", { stepUp: true });
const TOTAL = 118_000; // addDoc's default line (100,000 taxable at 18 %)

beforeEach(async () => {
  await putCompany();
});

const sealedOf = async (paymentId: string) => {
  const row = await one<{ header_extras: string; snapshot_sha256: string }>(
    "SELECT header_extras, snapshot_sha256 FROM documents WHERE id = ?",
    `rct_${paymentId}`,
  );
  if (!row) throw new Error("no receipt");
  return {
    receiptOf: (JSON.parse(row.header_extras) as { receiptOf: ReceiptOf }).receiptOf,
    seal: row.snapshot_sha256,
  };
};

describe("X43: the balance remaining on a receipt (receipt-2) [ADM-PAY-09]", () => {
  it("seals the balance still due on each invoice the payment is on, from the issue's own read; a settled invoice has no line", async () => {
    const o = await owner();
    const clientId = await mkReportClient("INR");
    const settled = await addDoc({ clientId, issueDate: "2026-10-05" });
    const open = await addDoc({ clientId, issueDate: "2026-10-06" });
    const p = await recorded(
      o,
      recordBody(clientId, TOTAL + 50_000, [
        { documentId: settled.id, amountMinor: TOTAL },
        { documentId: open.id, amountMinor: 50_000 },
      ]),
    );
    expect((await issueReceipt(env, p.id as string)).result).toBe("issued");
    const { receiptOf, seal } = await sealedOf(p.id as string);
    expect(receiptOf).toMatchObject({ v: 2, layout: RECEIPT_LAYOUT_ID });
    if (receiptOf.v !== 2) throw new Error("not receipt-2");
    expect(receiptOf.remaining).toEqual([
      { documentId: open.id, number: open.number, amountMinor: TOTAL - 50_000 },
    ]);
    // the balance is part of the seal (the jobs Worker refuses a PDF whose seal does not match)
    expect(await receiptSealOf(receiptOf)).toBe(seal);
    // the applied lines carry no balance key
    expect(receiptOf.appliedTo.map((l) => Object.keys(l).sort())).toEqual([
      ["amountMinor", "documentId", "number", "type"],
      ["amountMinor", "documentId", "number", "type"],
    ]);
  });

  it("a later payment that settles the invoice never moves the sealed receipt; the new receipt has no balance line", async () => {
    const o = await owner();
    const clientId = await mkReportClient("INR");
    const inv = await addDoc({ clientId, issueDate: "2026-10-05" });
    const first = await recorded(
      o,
      recordBody(clientId, 18_000, [{ documentId: inv.id, amountMinor: 18_000 }]),
    );
    await issueReceipt(env, first.id as string);
    const before = await sealedOf(first.id as string);
    if (before.receiptOf.v !== 2) throw new Error("not receipt-2");
    expect(before.receiptOf.remaining).toEqual([
      { documentId: inv.id, number: inv.number, amountMinor: TOTAL - 18_000 },
    ]);
    const second = await recorded(
      o,
      recordBody(clientId, TOTAL - 18_000, [{ documentId: inv.id, amountMinor: TOTAL - 18_000 }]),
    );
    await issueReceipt(env, second.id as string);
    expect(await sealedOf(first.id as string)).toEqual(before);
    const after = await sealedOf(second.id as string);
    expect(after.receiptOf.v === 2 && after.receiptOf.remaining).toEqual([]);
  });

  it("early check (option (b)): a payment confirmed on the same invoice between the read and the issue is `changed`, counted once, nothing written; the next issue seals the new balance", async () => {
    const o = await owner();
    const clientId = await mkReportClient("INR");
    const inv = await addDoc({ clientId, issueDate: "2026-10-05" });
    const first = await recorded(
      o,
      recordBody(clientId, 18_000, [{ documentId: inv.id, amountMinor: 18_000 }]),
    );
    let fired = 0;
    const racing = beforeBatchHolding("INSERT INTO doc_counters", async () => {
      if (fired++ > 0) return;
      await recorded(o, recordBody(clientId, 20_000, [{ documentId: inv.id, amountMinor: 20_000 }]));
    });
    const counterBefore = await one<{ next_no: number }>(
      "SELECT next_no FROM doc_counters WHERE series = 'receipt' AND fy = ?",
      currentFy(),
    );
    expect(await issueReceipt(racing, first.id as string)).toEqual({
      result: "not_eligible",
      why: "changed",
    });
    expect(fired).toBe(1);
    expect(await one("SELECT id FROM documents WHERE id = ?", `rct_${first.id}`)).toBeNull();
    expect(
      await one<{ next_no: number }>(
        "SELECT next_no FROM doc_counters WHERE series = 'receipt' AND fy = ?",
        currentFy(),
      ),
    ).toEqual(counterBefore);
    expect(
      await one(
        "SELECT receipt_failures, receipt_fail_reason, receipt_document_id FROM payments WHERE id = ?",
        first.id,
      ),
    ).toEqual({ receipt_failures: 1, receipt_fail_reason: "changed", receipt_document_id: null });
    // the sweep's next try reads the ledger again and seals the balance as it now is
    expect((await issueReceipt(env, first.id as string)).result).toBe("issued");
    const { receiptOf } = await sealedOf(first.id as string);
    expect(receiptOf.v === 2 && receiptOf.remaining).toEqual([
      { documentId: inv.id, number: inv.number, amountMinor: TOTAL - 18_000 - 20_000 },
    ]);
  });

  it("review finding 2: a second payment on a document this payment holds nothing on, between the read and the issue, does not refuse it", async () => {
    const o = await owner();
    const clientId = await mkReportClient("INR");
    const inv = await addDoc({ clientId, issueDate: "2026-10-05" });
    const unrelated = await addDoc({ clientId, issueDate: "2026-10-06" });
    const first = await recorded(
      o,
      recordBody(clientId, 18_000, [{ documentId: inv.id, amountMinor: 18_000 }]),
    );
    let fired = 0;
    const racing = beforeBatchHolding("INSERT INTO doc_counters", async () => {
      if (fired++ > 0) return;
      await recorded(o, recordBody(clientId, 20_000, [{ documentId: unrelated.id, amountMinor: 20_000 }]));
    });
    expect((await issueReceipt(racing, first.id as string)).result).toBe("issued");
    expect(fired).toBe(1);
    expect(
      await one<{ balance_minor: number }>("SELECT balance_minor FROM documents WHERE id = ?", unrelated.id),
    ).toEqual({ balance_minor: TOTAL - 20_000 });
    expect(
      await one("SELECT receipt_failures, receipt_document_id FROM payments WHERE id = ?", first.id),
    ).toEqual({ receipt_failures: 0, receipt_document_id: `rct_${first.id}` });
    const { receiptOf } = await sealedOf(first.id as string);
    expect(receiptOf.v === 2 && receiptOf.remaining).toEqual([
      { documentId: inv.id, number: inv.number, amountMinor: TOTAL - 18_000 },
    ]);
  });

  it("money kept as credit only: no applied line, no balance line", async () => {
    const o = await owner();
    const clientId = await mkReportClient("INR");
    const p = await recorded(o, recordBody(clientId, 5_000));
    await issueReceipt(env, p.id as string);
    const { receiptOf } = await sealedOf(p.id as string);
    expect(receiptOf).toMatchObject({ v: 2, appliedTo: [], remaining: [], heldAsCreditMinor: 5_000 });
  });
});
