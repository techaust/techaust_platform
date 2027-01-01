// M6.5 in the jobs Worker [ADM-PAY-08, -09, -10, JOB-HOOK-01, JOB-PDF-01; run file D, L3, L34, L37]: the receipt messages on the PDF queue (`receipt.issue` to
// BillingJobs over RPC, the sweep), the refund family on the leads queue (`refund.check` and `recon.fetch` over RPC, the next page, the refund sweep), and a dead
// `refund.check` that becomes a `refund_stuck` item. The RPC entrypoints are fakes; no gateway is reached. Invented test data.
import { env as realEnv } from "cloudflare:workers";
import { uuidv7 } from "@techaust/core";
import { canonicalJson, sha256Hex } from "@techaust/core/hash";
import { RECEIPT_PDF_PENDING_SQL } from "@techaust/db/receipts";
import { describe, expect, it, vi } from "vitest";
import { handleQueue } from "../src/queue.ts";
import {
  processReceipt,
  processReceiptDeadLetter,
  receiptCopyGate,
  receiptPlan,
  receiptRow,
} from "../src/receipts.ts";
import { processRefundDeadLetter, processRefundFamily } from "../src/refunds.ts";
import { browserAtOnce, storedOnce } from "./at-once.ts";
import {
  clientNameOf,
  fakes,
  logs,
  makeEnv,
  mkClient,
  mkContact,
  mkDoc,
  staff,
  useFakes,
} from "./billing-fixtures.ts";

useFakes();

describe("early check 2, finding 4: a void receipt is never rendered or emailed [L10]", () => {
  it("a receipt voided (its payment withdrawn) before its PDF: the render is skipped, nothing stored or sent, and the sweep never lists it", async () => {
    const now = Date.now();
    const owner = await staff("owner");
    const clientId = await mkClient();
    const paymentId = uuidv7();
    await realEnv.DB.prepare(
      `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, received_on, mode, reference_norm, recorded_by, recorded_at, verified_by, verified_at)
       VALUES (?1, ?2, 'payment', 'manual', 'confirmed', 'INR', 70000, '2026-11-01', 'neft', ?3, ?4, ?5, ?4, ?5)`,
    )
      .bind(paymentId, clientId, `UTRVOID${now}`, owner.id, now - 60_000)
      .run();
    const receiptId = `rct_${paymentId}`;
    const n = String((now % 9_000) + 1).padStart(4, "0");
    await realEnv.DB.prepare(
      `INSERT INTO documents (id, type, status, client_id, currency, series, fy, number, number_display, frozen_at, issue_date, subtotal_minor, taxable_minor, total_minor,
         balance_minor, content_sha256, updated_at)
       VALUES (?1, 'receipt', 'issued', ?2, 'INR', 'receipt', '9998', ?3, ?4, ?5, '2026-11-01', 70000, 0, 70000, 0, ?6, ?5)`,
    )
      .bind(receiptId, clientId, Number(n), `TH/RCT/9998/${n}`, now - 30_000, "h".repeat(64))
      .run();
    await realEnv.DB.prepare(
      "UPDATE payments SET status = 'withdrawn', withdrawn_by = ?2, withdrawn_at = ?3, withdraw_reason = 'Entered twice' WHERE id = ?1",
    )
      .bind(paymentId, owner.id, now - 20_000)
      .run();
    await realEnv.DB.prepare(
      "UPDATE documents SET status = 'void', voided_at = ?2, void_reason = 'payment_withdrawn', updated_at = updated_at + 1 WHERE id = ?1",
    )
      .bind(receiptId, now - 10_000)
      .run();
    const env = makeEnv();
    expect(await processReceipt(env, { v: 1, kind: "receipt.render", receiptId, hop: 0 })).toBe("skipped");
    expect(logs.some((l) => l.includes("receipt.render_skipped") && l.includes("not_issued"))).toBe(true);
    expect(fakes.email).toEqual([]);
    expect(await processReceipt(env, { v: 1, kind: "receipt.sweep", asOf: now })).toBe("swept");
    expect(JSON.stringify(fakes.pdf)).not.toContain(receiptId);
  });
});

// ---- review part 1, findings 4, 5 and 7 ----------------------------------------------------------------------------------------------------------------------

let rseq = 0;
/**
 * core-10 (early check L2): a receipt sealed as `receipt-1` before core-10, held as a LITERAL with its seal computed by main's `canonicalJson` + SHA-256
 * (2026-12-13): a change to what a `receipt-1` seal covers fails the pin below.
 */
const RECEIPT_1_SAMPLE = {
  v: 1,
  layout: "receipt-1",
  paymentId: "pay-core10-l2",
  issuedOn: "2026-11-03",
  receivedOn: "2026-11-01",
  currency: "INR",
  amountMinor: 42000,
  amountWords: "Rupees Four Hundred Twenty Only",
  provider: "manual",
  mode: "neft",
  reference: "UTRSAMPLE0001",
  receivedFrom: { name: "Sample Client Pvt Ltd", gstin: null },
  issuer: {
    tradeName: "Sample Trade",
    legalName: null,
    address: null,
    gstin: null,
    email: "billing@example.test",
  },
  appliedTo: [
    { documentId: "doc-sample-1", number: "TH/INV/2627/0001", type: "tax_invoice", amountMinor: 30000 },
  ],
  appliedMore: 0,
  heldAsCreditMinor: 12000,
} as const;
const RECEIPT_1_SEAL = "ddccc2cd4b327747537555f664224b178714324e4f36a68e841d15f72b84b7c8";

/** A confirmed manual payment and its issued receipt with a sealed `receiptOf` (frozen `ageMs` ago), as the invoices Worker leaves them. */
async function sealedReceipt(
  clientId: string,
  ownerId: string,
  ageMs: number,
  o: { tampered?: boolean; receiptOf?: unknown } = {},
) {
  const now = Date.now();
  const paymentId = uuidv7();
  await realEnv.DB.prepare(
    `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, received_on, mode, reference_norm, recorded_by, recorded_at, verified_by, verified_at)
     VALUES (?1, ?2, 'payment', 'manual', 'confirmed', 'INR', 42000, '2026-11-01', 'neft', ?3, ?4, ?5, ?4, ?5)`,
  )
    .bind(paymentId, clientId, `UTRR1${now}${++rseq}`, ownerId, now - ageMs - 60_000)
    .run();
  const receiptOf = o.receiptOf ?? RECEIPT_1_SAMPLE;
  const id = `rct_${paymentId}`;
  const n = 8_000 + rseq;
  await realEnv.DB.prepare(
    `INSERT INTO documents (id, type, status, client_id, currency, series, fy, number, number_display, frozen_at, issue_date, subtotal_minor, taxable_minor, total_minor,
       balance_minor, content_sha256, snapshot_sha256, header_extras, updated_at)
     VALUES (?1, 'receipt', 'issued', ?2, 'INR', 'receipt', '9899', ?3, ?4, ?5, '2026-11-01', 42000, 0, 42000, 0, ?6, ?7, ?8, ?5)`,
  )
    .bind(
      id,
      clientId,
      n,
      `TH/RCT/9899/${n}`,
      now - ageMs,
      "h".repeat(64),
      // a tampered receipt: the stored seal is not the hash of its sealed values (the render refuses it)
      o.tampered ? "0".repeat(64) : await sha256Hex(canonicalJson(receiptOf)),
      JSON.stringify({ receiptOf }),
    )
    .run();
  await realEnv.DB.prepare("UPDATE payments SET receipt_document_id = ?2 WHERE id = ?1")
    .bind(paymentId, id)
    .run();
  return id;
}
const pdfOf = (id: string) =>
  realEnv.DB.prepare("SELECT pdf_sha256 FROM documents WHERE id = ?1")
    .bind(id)
    .first<{ pdf_sha256: string | null }>();
const storedDocs = () => ({
  get: async () => ({ arrayBuffer: async () => new Uint8Array([37, 80, 68, 70]).buffer }),
});

describe("review part 1, finding 4: the receipt sweep is bounded like M4.4's [L3, JOB-PDF-01]", () => {
  it("only receipts older than 10 minutes, never one failed on 3 days or refused; each pick noted; a dead render counts a day and the third rings the owners once", async () => {
    const owner = await staff("owner");
    const clientId = await mkClient();
    const old = await sealedReceipt(clientId, owner.id, 30 * 60_000);
    const fresh = await sealedReceipt(clientId, owner.id, 60_000);
    const failedThrice = await sealedReceipt(clientId, owner.id, 40 * 60_000);
    const refused = await sealedReceipt(clientId, owner.id, 50 * 60_000);
    await realEnv.DB.prepare(
      "INSERT INTO pdf_failures (document_id, nights, last_failed_day, last_attempt_at) VALUES (?1, 3, '2026-11-01', 5)",
    )
      .bind(failedThrice)
      .run();
    await realEnv.DB.prepare(
      "INSERT INTO notifications (id, user_id, kind, entity_type, entity_id, title, link) VALUES (?1, ?2, 'pdf.refused', 'document', ?3, 'x', '/payments')",
    )
      .bind(uuidv7(), owner.id, refused)
      .run();
    const env = makeEnv();
    const asOf = Date.now();
    expect(await processReceipt(env, { v: 1, kind: "receipt.sweep", asOf })).toBe("swept");
    const rendered = fakes.pdf
      .map((s) => s.body as { kind: string; receiptId?: string })
      .filter((b) => b.kind === "receipt.render")
      .map((b) => b.receiptId);
    expect(rendered).toContain(old);
    for (const left of [fresh, failedThrice, refused]) expect(rendered).not.toContain(left);
    expect(
      await realEnv.DB.prepare("SELECT nights, last_attempt_at FROM pdf_failures WHERE document_id = ?1")
        .bind(old)
        .first(),
    ).toEqual({ nights: 0, last_attempt_at: asOf });
    // three dead renders on three IST days: three nights, one bell per owner, and the sweep leaves it out
    const day = 86_400_000;
    const dead = { v: 1, kind: "receipt.render", receiptId: old, hop: 0 };
    // routed from the PDF dead-letter queue (today), then a second on the same day (no extra night), then two later days
    const { acks, batch } = batchOf("techaust-local-pdf-dlq", dead);
    await handleQueue(batch, env);
    expect(acks).toEqual(["ack"]);
    expect(
      await realEnv.DB.prepare("SELECT nights FROM pdf_failures WHERE document_id = ?1").bind(old).first(),
    ).toEqual({ nights: 1 });
    for (const d of [0, 1, 2]) await processReceiptDeadLetter(env, dead, Date.now() + d * day);
    expect(
      await realEnv.DB.prepare("SELECT nights FROM pdf_failures WHERE document_id = ?1").bind(old).first(),
    ).toEqual({ nights: 3 });
    const bells = await realEnv.DB.prepare(
      "SELECT count(*) AS n FROM notifications WHERE kind = 'pdf.refused' AND entity_id = ?1 AND user_id = ?2",
    )
      .bind(old, owner.id)
      .first<{ n: number }>();
    expect(bells?.n).toBe(1);
    fakes.pdf.length = 0;
    await processReceipt(env, { v: 1, kind: "receipt.sweep", asOf: asOf + 3 * day });
    expect(JSON.stringify(fakes.pdf)).not.toContain(old);
  });
});

describe("two messages for one receipt at once (the queue runs 3) [JOB-PDF-01]", () => {
  it("one stored PDF that the row names; a redelivery does nothing", async () => {
    const owner = await staff("owner");
    const id = await sealedReceipt(await mkClient(), owner.id, 30 * 60_000);
    const env = makeEnv({
      DOCS: realEnv.DOCS,
      PDF_RENDERER: "browser",
      PDF_MIN_SPACING_MS: "0",
      BROWSER: browserAtOnce().binding,
    });
    const message = { v: 1, kind: "receipt.render", receiptId: id, hop: 0 };
    const both = () => Promise.all([0, 1].map(() => processReceipt(env, message)));
    expect(await both()).toEqual(["rendered", "rendered"]);
    const row = () =>
      realEnv.DB.prepare("SELECT pdf_r2_key, pdf_sha256 FROM documents WHERE id = ?1")
        .bind(id)
        .first<{ pdf_r2_key: string; pdf_sha256: string }>();
    const saved = await row();
    expect(saved?.pdf_sha256).toBe(await storedOnce(realEnv.DOCS, saved?.pdf_r2_key as string));
    expect(await both()).toEqual(["skipped", "skipped"]);
    expect(await row()).toEqual(saved);
  });
});

describe("core-10 (early check L1, L2): only a receipt version ever written is printed [X43, JOB-PDF-01]", () => {
  it("L2: a receipt sealed as receipt-1 before core-10 keeps its pinned seal, renders, and prints no balance line", async () => {
    expect(await sha256Hex(canonicalJson(RECEIPT_1_SAMPLE))).toBe(RECEIPT_1_SEAL);
    const owner = await staff("owner");
    const clientId = await mkClient();
    const id = await sealedReceipt(clientId, owner.id, 30 * 60_000);
    expect(
      (await realEnv.DB.prepare("SELECT snapshot_sha256 FROM documents WHERE id = ?1").bind(id).first())
        ?.snapshot_sha256,
    ).toBe(RECEIPT_1_SEAL);
    const row = await receiptRow(makeEnv(), id);
    if (!row) throw new Error("no row");
    const plan = await receiptPlan(makeEnv(), row);
    if (!plan.ok) throw new Error(plan.code);
    const html = plan.page().html;
    expect(html).toContain("TH/INV/2627/0001");
    expect(html).not.toContain("receipt-remaining");
    expect(html).not.toContain("Balance remaining");
  });

  it("L1: a matching hash over an unknown version, a v1 object named receipt-2, or a receipt-2 without its list is refused as receipt_seal", async () => {
    const owner = await staff("owner");
    const clientId = await mkClient();
    const cases: [string, unknown][] = [
      ["no version", { amountMinor: 42_000, currency: "INR", receivedOn: "2026-11-01" }],
      ["v1 named receipt-2", { ...RECEIPT_1_SAMPLE, layout: "receipt-2" }],
      ["v2 named receipt-1", { ...RECEIPT_1_SAMPLE, v: 2, remaining: [] }],
      ["receipt-2 without remaining", { ...RECEIPT_1_SAMPLE, v: 2, layout: "receipt-2" }],
      [
        "receipt-2 with a remaining object",
        { ...RECEIPT_1_SAMPLE, v: 2, layout: "receipt-2", remaining: {} },
      ],
      ["v3", { ...RECEIPT_1_SAMPLE, v: 3, layout: "receipt-3", remaining: [] }],
    ];
    for (const [label, receiptOf] of cases) {
      const id = await sealedReceipt(clientId, owner.id, 30 * 60_000, { receiptOf });
      const row = await receiptRow(makeEnv(), id);
      if (!row) throw new Error("no row");
      expect(await receiptPlan(makeEnv(), row), label).toEqual({
        ok: false,
        code: "receipt_seal",
        skip: false,
      });
    }
    // a receipt-2 with its list is printed
    const ok = await sealedReceipt(clientId, owner.id, 30 * 60_000, {
      receiptOf: {
        ...RECEIPT_1_SAMPLE,
        v: 2,
        layout: "receipt-2",
        remaining: [{ documentId: "doc-sample-1", number: "TH/INV/2627/0001", amountMinor: 88_000 }],
      },
    });
    const row = await receiptRow(makeEnv(), ok);
    if (!row) throw new Error("no row");
    const plan = await receiptPlan(makeEnv(), row);
    if (!plan.ok) throw new Error(plan.code);
    expect(plan.page().html).toContain("receipt-remaining");
  });
});

describe("review part 1, findings 5 and 7: no unapproved words stored outside local; the email before the PDF is marked made", () => {
  it("staging while 07-ZO is unapproved: skipped, nothing stored, sent or counted; once approved: a failed email send leaves the PDF unmarked, the retry mails and marks it", async () => {
    const owner = await staff("owner");
    const clientId = await mkClient();
    await mkContact(clientId);
    const id = await sealedReceipt(clientId, owner.id, 30_000);
    const staging = makeEnv({ ENVIRONMENT: "staging", DOCS: storedDocs() } as never);
    // 07-ZO is approved (2026-11-03); the gate is set to "unapproved" here to keep the guard's own behaviour tested
    vi.spyOn(receiptCopyGate, "approved").mockReturnValue(false);
    expect(await processReceipt(staging, { v: 1, kind: "receipt.render", receiptId: id, hop: 0 })).toBe(
      "skipped",
    );
    expect(logs.some((l) => l.includes("copy_unapproved"))).toBe(true);
    expect(fakes.email).toEqual([]);
    expect(await pdfOf(id)).toEqual({ pdf_sha256: null });
    expect(
      await realEnv.DB.prepare("SELECT count(*) AS n FROM pdf_failures WHERE document_id = ?1")
        .bind(id)
        .first(),
    ).toEqual({ n: 0 });
    // the switch flipped: the stored PDF is adopted; the email queue fails first
    const gate = vi.spyOn(receiptCopyGate, "approved").mockReturnValue(true);
    try {
      const broken = makeEnv({
        ENVIRONMENT: "staging",
        DOCS: storedDocs(),
        EMAIL_QUEUE: {
          send: async () => {
            throw new Error("queue down");
          },
          sendBatch: async () => {
            throw new Error("queue down");
          },
        },
      } as never);
      await expect(
        processReceipt(broken, { v: 1, kind: "receipt.render", receiptId: id, hop: 0 }),
      ).rejects.toThrow("queue down");
      expect(await pdfOf(id)).toEqual({ pdf_sha256: null });
      expect(await processReceipt(staging, { v: 1, kind: "receipt.render", receiptId: id, hop: 0 })).toBe(
        "adopted",
      );
      expect(fakes.email.map((s) => (s.body as { template: string }).template)).toEqual(["receipt.sent"]);
      // full audit AU13 (B3 L1): the email's link opens the portal's receipts page
      expect((fakes.email[0]?.body as { data?: { url?: string } } | undefined)?.data?.url).toMatch(
        /\/receipts$/,
      );
      // core-10 (07-ZX X36): the client's display name, from the receipt's own row
      expect(
        (fakes.email[0]?.body as { data?: { client_name?: string } } | undefined)?.data?.client_name,
      ).toBe(await clientNameOf(clientId));
      expect((await pdfOf(id))?.pdf_sha256).toMatch(/^[0-9a-f]{64}$/);
    } finally {
      gate.mockRestore();
    }
  });
});

describe("second review, L5: outside local, the sweep asks for no receipt render while 07-ZO is unapproved", () => {
  it("staging: a receipt due for its PDF is neither queued nor noted; once approved, the sweep queues it and notes the pick", async () => {
    const owner = await staff("owner");
    const clientId = await mkClient();
    const id = await sealedReceipt(clientId, owner.id, 30 * 60_000);
    const staging = makeEnv({ ENVIRONMENT: "staging" } as never);
    const rendered = () =>
      fakes.pdf
        .map((s) => s.body as { kind: string; receiptId?: string })
        .filter((b) => b.kind === "receipt.render")
        .map((b) => b.receiptId);
    const noted = () =>
      realEnv.DB.prepare("SELECT count(*) AS n FROM pdf_failures WHERE document_id = ?1").bind(id).first();
    fakes.pdf.length = 0;
    // 07-ZO is approved (2026-11-03); the gate is set to "unapproved" here to keep the guard's own behaviour tested
    vi.spyOn(receiptCopyGate, "approved").mockReturnValue(false);
    expect(await processReceipt(staging, { v: 1, kind: "receipt.sweep", asOf: Date.now() })).toBe("swept");
    expect(rendered()).toEqual([]);
    expect(await noted()).toEqual({ n: 0 });
    const gate = vi.spyOn(receiptCopyGate, "approved").mockReturnValue(true);
    try {
      expect(await processReceipt(staging, { v: 1, kind: "receipt.sweep", asOf: Date.now() })).toBe("swept");
      expect(rendered()).toContain(id);
      expect(await noted()).toEqual({ n: 1 });
    } finally {
      gate.mockRestore();
      // the file's later tests share the database: this receipt's PDF counts as made
      await realEnv.DB.prepare("UPDATE documents SET pdf_r2_key = 'k', pdf_sha256 = ?2 WHERE id = ?1")
        .bind(id, "d".repeat(64))
        .run();
    }
  });
});

const batchOf = (queue: string, body: unknown) => {
  const acks: string[] = [];
  return {
    acks,
    batch: {
      queue,
      messages: [
        {
          id: "m1",
          body,
          attempts: 1,
          timestamp: new Date(),
          ack: () => acks.push("ack"),
          retry: (o?: { delaySeconds?: number }) => acks.push(`retry:${o?.delaySeconds ?? 0}`),
        },
      ],
      ackAll: () => undefined,
      retryAll: () => undefined,
    } as unknown as MessageBatch<unknown>,
  };
};

describe("receipts on the PDF queue [L3, L34]", () => {
  it("receipt.issue calls BillingJobs.issueReceipt with the payment's id; a malformed body never reaches the RPC", async () => {
    const seen: unknown[] = [];
    const env = makeEnv({
      ADMIN_JOBS: {
        draftCarePlan: async () => ({}),
        issueCareDraft: async () => ({}),
        issueReceipt: async (a: unknown) => {
          seen.push(a);
          return { result: "issued", number: "TH/RCT/2627/0001" };
        },
      },
    } as never);
    const { acks, batch } = batchOf("techaust-local-pdf", {
      v: 1,
      kind: "receipt.issue",
      paymentId: "pay-1",
    });
    await handleQueue(batch, env);
    expect(acks).toEqual(["ack"]);
    expect(seen).toEqual([{ paymentId: "pay-1" }]);
    expect(await processReceipt(env, { v: 1, kind: "receipt.issue", paymentId: "" })).toBe("skipped");
    expect(seen).toHaveLength(1);
  });

  it("receipt.sweep reads D1 in the consumer and queues issues and renders on the PDF queue (no issue here: no confirmed payment lacks its receipt)", async () => {
    const env = makeEnv();
    expect(await processReceipt(env, { v: 1, kind: "receipt.sweep", asOf: Date.now() })).toBe("swept");
    // receipts sealed by the tests above may be due for their PDF (07-ZO approved): only renders, never an issue
    expect(fakes.pdf.filter((m) => (m.body as { kind: string }).kind !== "receipt.render")).toEqual([]);
  });
});

describe("refunds and settlements on the leads queue [L37, L11]", () => {
  it("refund.check asks GatewayEvents.checkRefund; a retry answer comes back later; recon.fetch queues the next page", async () => {
    const asked: unknown[] = [];
    let check = { result: "retry" };
    const env = makeEnv({
      ADMIN_GATEWAY: {
        processEvent: async () => ({ result: "processed" }),
        checkRefund: async (a: unknown) => {
          asked.push(a);
          return check;
        },
        fetchSettlements: async (a: unknown) => {
          asked.push(a);
          return { result: "stored", next: { skip: 100 } };
        },
      },
    } as never);
    const refundId = uuidv7();
    expect(await processRefundFamily(env, { kind: "refund.check", refundId } as never, 1)).toEqual({
      retry: 60,
    });
    check = { result: "succeeded" };
    expect(await processRefundFamily(env, { kind: "refund.check", refundId } as never, 2)).toBe("ack");
    expect(
      await processRefundFamily(
        env,
        { kind: "recon.fetch", provider: "razorpay", day: "2026-11-02", skip: 0 } as never,
        1,
      ),
    ).toBe("ack");
    expect(asked).toEqual([{ refundId }, { refundId }, { provider: "razorpay", day: "2026-11-02", skip: 0 }]);
    expect(fakes.leads.map((s) => s.body)).toEqual([
      { kind: "recon.fetch", provider: "razorpay", day: "2026-11-02", skip: 100 },
    ]);
    // routed before the lead fall-through: a refund body never becomes a lead
    const { acks, batch } = batchOf("techaust-local-leads", { kind: "refund.check", refundId });
    await handleQueue(batch, env);
    expect(acks).toEqual(["ack"]);
  });

  it("refund.sweep queues one check per idle open refund (none in an empty database); a dead check of an unknown refund only logs", async () => {
    const env = makeEnv();
    expect(await processRefundFamily(env, { kind: "refund.sweep", asOf: Date.now() } as never, 1)).toBe(
      "ack",
    );
    await processRefundDeadLetter(
      { DB: realEnv.DB } as never,
      { kind: "refund.check", refundId: uuidv7() } as never,
    );
    expect(
      await realEnv.DB.prepare("SELECT count(*) AS n FROM review_items WHERE kind = 'refund_stuck'").first<{
        n: number;
      }>(),
    ).toEqual({ n: 0 });
  });

  it("early check 2, finding 2: a refund still pending answers unchanged and is acknowledged; dead checks of one refund open ONE refund_stuck item and one bell", async () => {
    const env = makeEnv({
      ADMIN_GATEWAY: {
        processEvent: async () => ({ result: "processed" }),
        checkRefund: async () => ({ result: "unchanged" }),
      },
    } as never);
    expect(await processRefundFamily(env, { kind: "refund.check", refundId: uuidv7() } as never, 1)).toBe(
      "ack",
    );
    // an open Razorpay refund (L33: a pending payment refunded in full through its gateway), written straight in
    const now = Date.now();
    const owner = await staff("owner");
    const clientId = await mkClient();
    const doc = await mkDoc(clientId, null);
    const checkoutId = `co-dlq-${now}`;
    await realEnv.DB.prepare(
      `INSERT INTO checkout_sessions (id, provider, document_id, client_id, created_by, source, currency, amount_minor, status, expires_at, created_at, updated_at)
       VALUES (?1, 'razorpay', ?2, ?3, ?6, 'staff', 'INR', 50000, 'creating', ?4, ?5, ?5)`,
    )
      .bind(checkoutId, doc.id, clientId, now + 86_400_000, now - 30 * 60_000, owner.id)
      .run();
    await realEnv.DB.prepare(
      "UPDATE checkout_sessions SET status = 'live', provider_link_id = ?2, short_url = 'https://rzp.io/i/x', updated_at = ?3 WHERE id = ?1",
    )
      .bind(checkoutId, `plink_DLQ${now}`, now - 29 * 60_000)
      .run();
    const paymentId = `rzp_pay_DLQ${now}`;
    await realEnv.DB.prepare(
      `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, charges_minor, received_on, mode, reference_norm, recorded_by, recorded_at,
         provider_payment_id, checkout_id, fee_tax_minor, refetched_at)
       VALUES (?1, ?2, 'payment', 'razorpay', 'pending_verification', 'INR', 50000, 0, '2026-10-28', 'upi', ?3, NULL, ?4, ?5, ?6, 0, ?4)`,
    )
      .bind(paymentId, clientId, `PAY-DLQ${now}`, now - 60_000, `pay_DLQ${now}`, checkoutId)
      .run();
    const refundId = uuidv7();
    await realEnv.DB.prepare(
      `INSERT INTO payment_refunds (id, payment_id, client_id, provider, origin, status, paid_to, reason_code, currency, amount_minor, requested_by, requested_at, updated_at)
       VALUES (?1, ?2, ?3, 'razorpay', 'owner', 'requested', 'original', 'duplicate', 'INR', 50000, ?4, ?5, ?5)`,
    )
      .bind(refundId, paymentId, clientId, owner.id, now)
      .run();
    for (let i = 0; i < 3; i++)
      await processRefundDeadLetter({ DB: realEnv.DB } as never, { kind: "refund.check", refundId } as never);
    expect(
      await realEnv.DB.prepare(
        "SELECT count(*) AS n FROM review_items WHERE kind = 'refund_stuck' AND json_extract(facts, '$.refundId') = ?1",
      )
        .bind(refundId)
        .first<{ n: number }>(),
    ).toEqual({ n: 1 });
    const item = await realEnv.DB.prepare(
      "SELECT id FROM review_items WHERE kind = 'refund_stuck' AND json_extract(facts, '$.refundId') = ?1",
    )
      .bind(refundId)
      .first<{ id: string }>();
    expect(
      await realEnv.DB.prepare(
        "SELECT count(*) AS n FROM notifications WHERE entity_type = 'review_item' AND entity_id = ?1 AND user_id = ?2",
      )
        .bind(item?.id, owner.id)
        .first<{ n: number }>(),
    ).toEqual({ n: 1 });
  });
});

// ---- portal-10 D-C8: a refused or stopped receipt is marked in pdf_failures (the pdf.ts pattern, AU10) -----------------------------------------------------

/** `refused_at` of a document's `pdf_failures` row (undefined: no row). */
const refusedAt = async (id: string) =>
  (
    await realEnv.DB.prepare("SELECT refused_at FROM pdf_failures WHERE document_id = ?1")
      .bind(id)
      .first<{ refused_at: number | null }>()
  )?.refused_at;
/** Whether the receipt sweep's own query still picks the receipt. */
const pending = async (id: string, asOf: number) =>
  (await realEnv.DB.prepare(RECEIPT_PDF_PENDING_SQL).bind(asOf, 3).all<{ id: string }>()).results.some(
    (r) => r.id === id,
  );
// The sweep's query reads the mark (#231, `RECEIPT_PDF_PENDING_SQL` in @techaust/db/receipts), so a marked receipt is never re-queued.

describe("portal-10 D-C8: a refused or stopped receipt is marked, bell or no bell [JOB-PDF-01]", () => {
  it("a tampered seal: the refusal batch rings the owners and marks the receipt refused, once (a second refusal keeps the first time)", async () => {
    const owner = await staff("owner");
    const clientId = await mkClient();
    const id = await sealedReceipt(clientId, owner.id, 30 * 60_000, { tampered: true });
    const env = makeEnv();
    const t = Date.now();
    expect(await processReceipt(env, { v: 1, kind: "receipt.render", receiptId: id, hop: 0 }, t)).toBe(
      "refused",
    );
    expect(await refusedAt(id)).toBe(t);
    expect(
      await realEnv.DB.prepare(
        "SELECT count(*) AS n FROM notifications WHERE kind = 'pdf.refused' AND entity_id = ?1 AND user_id = ?2",
      )
        .bind(id, owner.id)
        .first<{ n: number }>(),
    ).toEqual({ n: 1 });
    expect(
      await processReceipt(env, { v: 1, kind: "receipt.render", receiptId: id, hop: 0 }, t + 1_000),
    ).toBe("refused");
    expect(await refusedAt(id)).toBe(t);
  });

  it("a dead render of a receipt another copy of the message made (the queue runs 3) counts no failed day", async () => {
    const owner = await staff("owner");
    const id = await sealedReceipt(await mkClient(), owner.id, 30 * 60_000);
    await realEnv.DB.prepare("UPDATE documents SET pdf_r2_key = 'k', pdf_sha256 = 'h' WHERE id = ?1")
      .bind(id)
      .run();
    const dead = { v: 1, kind: "receipt.render", receiptId: id, hop: 0 };
    for (const d of [0, 1, 2]) await processReceiptDeadLetter(makeEnv(), dead, Date.now() + d * 86_400_000);
    for (const sql of [
      "SELECT 1 FROM pdf_failures WHERE document_id = ?1",
      "SELECT 1 FROM notifications WHERE entity_id = ?1",
    ])
      expect(await realEnv.DB.prepare(sql).bind(id).first(), sql).toBeNull();
  });

  it("a dead render on the third IST day marks the receipt stopped with its bell; before the third, no mark", async () => {
    const owner = await staff("owner");
    const clientId = await mkClient();
    const id = await sealedReceipt(clientId, owner.id, 30 * 60_000);
    const env = makeEnv();
    const dead = { v: 1, kind: "receipt.render", receiptId: id, hop: 0 };
    const day = 86_400_000;
    const t = Date.now();
    await processReceiptDeadLetter(env, dead, t);
    await processReceiptDeadLetter(env, dead, t + day);
    expect(await refusedAt(id)).toBeNull();
    await processReceiptDeadLetter(env, dead, t + 2 * day);
    expect(await refusedAt(id)).toBe(t + 2 * day);
    // the bell came first (it reads the mark as still unset), then the mark; a fourth day changes neither
    expect(
      await realEnv.DB.prepare(
        "SELECT count(*) AS n FROM notifications WHERE kind = 'pdf.refused' AND entity_id = ?1 AND user_id = ?2",
      )
        .bind(id, owner.id)
        .first<{ n: number }>(),
    ).toEqual({ n: 1 });
    await processReceiptDeadLetter(env, dead, t + 3 * day);
    expect(await refusedAt(id)).toBe(t + 2 * day);
  });

  it("once the bells are cleaned away (bell retention), the marks stay; once the sweep reads the mark, neither receipt is picked again", async () => {
    // (a database with no active owner can't exist: a trigger keeps one, so a cleaned bell is the case that re-queued a refused receipt)
    const owner = await staff("owner");
    const clientId = await mkClient();
    const refused = await sealedReceipt(clientId, owner.id, 30 * 60_000, { tampered: true });
    const stopped = await sealedReceipt(clientId, owner.id, 30 * 60_000);
    const env = makeEnv();
    const t = Date.now();
    expect(await processReceipt(env, { v: 1, kind: "receipt.render", receiptId: refused, hop: 0 }, t)).toBe(
      "refused",
    );
    const dead = { v: 1, kind: "receipt.render", receiptId: stopped, hop: 0 };
    for (const d of [0, 1, 2]) await processReceiptDeadLetter(env, dead, t + d * 86_400_000);
    for (const id of [refused, stopped])
      await realEnv.DB.prepare("DELETE FROM notifications WHERE kind = 'pdf.refused' AND entity_id = ?1")
        .bind(id)
        .run();
    for (const id of [refused, stopped]) expect(await refusedAt(id)).toBeTypeOf("number");
    // the stopped one is left out by its three nights already; the refused one only by the mark, which the PC's RECEIPT_PDF_PENDING_SQL reads
    expect(await pending(stopped, t + 3 * 86_400_000)).toBe(false);
    expect(await pending(refused, t + 60_000)).toBe(false);
  });
});
