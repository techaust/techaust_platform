// core-10 (07-ZX X43; ADM-PAY-09, JOB-PDF-01): the receipt's sealed balance lines. `issueReceipt` reads each invoice's balance with the allocations in its own
// read batch and seals it as `receiptOf.remaining` (`receipt-2`); a settled invoice has no line, and a later payment never moves a sealed receipt. Invented test data.
import { env } from "cloudflare:workers";
import { RECEIPT_LAYOUT_ID, type ReceiptOf, receiptSealOf } from "@techaust/core/receipts";
import { RECEIPT_ISSUE_MAX_FAILURES, RECEIPTS_DUE_SQL } from "@techaust/db/receipts";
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

  it("early check (option (b)): a payment confirmed on the same invoice between the read and the issue is `changed`, not counted (final-sweep-10 S-L2), nothing written; the next issue seals the new balance", async () => {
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
    ).toEqual({ receipt_failures: 0, receipt_fail_reason: null, receipt_document_id: null });
    // the sweep's next try reads the ledger again and seals the balance as it now is
    expect((await issueReceipt(env, first.id as string)).result).toBe("issued");
    const { receiptOf } = await sealedOf(first.id as string);
    expect(receiptOf.v === 2 && receiptOf.remaining).toEqual([
      { documentId: inv.id, number: inv.number, amountMinor: TOTAL - 18_000 - 20_000 },
    ]);
  });

  it("final-sweep-10 S-L2: three `changed` refusals never take the payment out of the sweep and ring no bell; only the try's time moves", async () => {
    const o = await owner();
    const clientId = await mkReportClient("INR");
    const inv = await addDoc({ clientId, issueDate: "2026-10-05" });
    const first = await recorded(
      o,
      recordBody(clientId, 8_000, [{ documentId: inv.id, amountMinor: 8_000 }]),
    );
    const pid = first.id as string;
    // a later failure under another FY or numbering version would start again at 1; a race leaves an earlier real failure's count as it is
    await env.DB.prepare(
      "UPDATE payments SET receipt_failures = 1, receipt_fail_reason = 'allocation_invalid', receipt_fail_version = (SELECT version FROM settings WHERE key = 'numbering'), receipt_tried_at = ?2 WHERE id = ?1",
    )
      .bind(pid, Date.now() - 1_000)
      .run();
    const before = await one<{ receipt_tried_at: number }>(
      "SELECT receipt_tried_at FROM payments WHERE id = ?",
      pid,
    );
    for (let i = 0; i < RECEIPT_ISSUE_MAX_FAILURES; i++) {
      let fired = 0;
      const racing = beforeBatchHolding("INSERT INTO doc_counters", async () => {
        if (fired++ > 0) return;
        await recorded(o, recordBody(clientId, 1_000, [{ documentId: inv.id, amountMinor: 1_000 }]));
      });
      expect(await issueReceipt(racing, pid)).toEqual({ result: "not_eligible", why: "changed" });
      expect(fired).toBe(1);
    }
    const row = await one<{
      receipt_failures: number;
      receipt_fail_reason: string;
      receipt_tried_at: number;
    }>("SELECT receipt_failures, receipt_fail_reason, receipt_tried_at FROM payments WHERE id = ?", pid);
    expect(row).toMatchObject({ receipt_failures: 1, receipt_fail_reason: "allocation_invalid" });
    expect(row?.receipt_tried_at).toBeGreaterThan(before?.receipt_tried_at ?? 0);
    // still due: the sweep's own query (cut-off in the future, so the fresh confirmation is in) lists it
    const due = await env.DB.prepare(RECEIPTS_DUE_SQL)
      .bind(Date.now() + 60_000)
      .all<{ id: string }>();
    expect(due.results.map((r) => r.id)).toContain(pid);
    expect(
      await one(
        "SELECT count(*) AS n FROM notifications WHERE kind = 'receipt.blocked' AND entity_id = ?",
        pid,
      ),
    ).toEqual({ n: 0 });
    // the next try issues it
    expect((await issueReceipt(env, pid)).result).toBe("issued");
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

describe("final-sweep-10 re-check 2: a lasting refusal is counted", () => {
  it("a number already taken is `number_taken`, counted; after three tries the payment leaves the sweep with the owners' bell", async () => {
    const o = await owner();
    const clientId = await mkReportClient("INR");
    const inv = await addDoc({ clientId, issueDate: "2026-10-05" });
    const p = await recorded(o, recordBody(clientId, 6_000, [{ documentId: inv.id, amountMinor: 6_000 }]));
    const pid = p.id as string;
    // the issue batch fails as D1 words a number_display clash (it can't be a race: D1 batches run one at a time)
    const taken = beforeBatchHolding("INSERT INTO doc_counters", async () => {
      throw new Error("D1_ERROR: UNIQUE constraint failed: documents.number_display: SQLITE_CONSTRAINT");
    });
    for (let i = 0; i < RECEIPT_ISSUE_MAX_FAILURES; i++)
      expect(await issueReceipt(taken, pid, Date.now() + i)).toEqual({
        result: "not_eligible",
        why: "number_taken",
      });
    expect(await one("SELECT receipt_failures, receipt_fail_reason FROM payments WHERE id = ?", pid)).toEqual(
      {
        receipt_failures: RECEIPT_ISSUE_MAX_FAILURES,
        receipt_fail_reason: "number_taken",
      },
    );
    const due = await env.DB.prepare(RECEIPTS_DUE_SQL)
      .bind(Date.now() + 60_000)
      .all<{ id: string }>();
    expect(due.results.map((r) => r.id)).not.toContain(pid);
    const bells = await one<{ n: number }>(
      "SELECT count(*) AS n FROM notifications WHERE kind = 'receipt.blocked' AND entity_id = ?",
      pid,
    );
    expect(bells?.n ?? 0).toBeGreaterThan(0);
  });
});
