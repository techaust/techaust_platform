// The statement PDF consumer and the cache purge of M5.5b stage B [JOB-PDF-01, ADM-CLI-04, LD79; Q57; Researched 2026-10-28, s.31 CGST Act, Rule 46 (08-C RA-28)]: read, view, content hash, adopt or render, store once, the M4.4 error table (rate, quota,
// failures), a client anonymised in between, the dead letter, the routing, and the purge (30 days and anonymised clients, the shared object, object first then row, pages of 50). Browser Run is a fake binding; the clock
// is the `now` passed in. All names, numbers and amounts are invented.
import { env as realEnv } from "cloudflare:workers";
import { uuidv7 } from "@techaust/core";
import { STATEMENT_REFUND_RETURNED_NOTE, STATEMENT_REFUND_RETURNED_WORD } from "@techaust/core/copy-zu";
import { AGEING_BUCKETS, ageingBucket } from "@techaust/core/reports";
import { STATEMENT_PDF_MAX_ENTRIES } from "@techaust/core/statement";
import { recomputeStatement } from "@techaust/db/ledger";
import { refundReverseStatement } from "@techaust/db/refunds";
import { describe, expect, it, vi } from "vitest";
import { budgetProblems, invocation, takeInvocations } from "../../../packages/testing/src/budget.ts";
import { stubPdf } from "../src/browser.ts";
import worker from "../src/index.ts";
import type { Clock } from "../src/pacer.ts";
import {
  enqueueStatementPurge,
  PURGE_CRON,
  processStatementPurge,
  STATEMENT_KEEP_MS,
  STATEMENT_PURGE_PAGE,
} from "../src/purge.ts";
import { handleQueue } from "../src/queue.ts";
import {
  billingEmailOf,
  companyOfIssuer,
  DEFAULT_BILLING_EMAIL,
  processStatementDeadLetter,
  processStatementPdf,
  STATEMENT_AGEING_SQL,
  STATEMENT_BELL_COPY,
  statementAgeing,
} from "../src/statement-pdf.ts";
import { browserAtOnce, storedOnce } from "./at-once.ts";
import {
  all,
  db,
  fakes,
  logs,
  makeEnv,
  mkClient,
  mkDoc,
  one,
  run,
  staff,
  useFakes,
} from "./billing-fixtures.ts";

useFakes();

const NOW = Date.UTC(2026, 10, 2, 6, 0, 0); // 2026-11-02 11:30 IST
const DAY = 86_400_000;
const clock: Clock = { now: () => NOW, sleep: async () => undefined };

const pdfResponse = () =>
  new Response(stubPdf(), {
    status: 200,
    headers: { "content-type": "application/pdf", "x-browser-ms-used": "1200" },
  });

/** A Browser Run fake that records the pages it was asked to print. */
function browser(answer: (n: number) => Response | Error = () => pdfResponse()) {
  const pages: string[] = [];
  return {
    pages,
    binding: {
      quickAction: async (_a: "pdf", options: { html: string }) => {
        pages.push(options.html);
        const r = answer(pages.length);
        if (r instanceof Error) throw r;
        return r;
      },
    },
  };
}

const mkEnv = (b = browser(), extra: Record<string, unknown> = {}) =>
  makeEnv({
    DOCS: realEnv.DOCS,
    PDF_RENDERER: "browser",
    PDF_MIN_SPACING_MS: "0",
    BROWSER: b.binding,
    ...extra,
  });

const COMPANY = {
  tradeName: "TecHaust",
  legalName: "TecHaust Technologies",
  address: "1 Sample Road, Balurghat",
  gstin: null,
  stateCode: "19",
  logo: "logo-primary-color.svg",
};

type Row = { id: string; clientId: string; requestedBy: string };
async function mkStatement(
  clientId: string,
  requestedBy: string,
  o: {
    from?: string;
    to?: string;
    currency?: "INR" | "USD";
    issuer?: string;
    createdAt?: number;
    key?: string | null;
    clientIdOnly?: boolean;
  } = {},
): Promise<Row> {
  const id = uuidv7();
  await run(
    `INSERT INTO statement_pdfs (id, client_id, currency, from_date, to_date, issuer, requested_by, created_at, pdf_r2_key, pdf_sha256, rendered_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`,
    id,
    clientId,
    o.currency ?? "INR",
    o.from ?? "2026-10-01",
    o.to ?? "2026-10-31",
    o.issuer ?? JSON.stringify({ company: COMPANY }),
    requestedBy,
    o.createdAt ?? NOW - 1_000,
    o.key ?? null,
    o.key ? "a".repeat(64) : null,
    o.key ? 5 : null,
  );
  return { id, clientId, requestedBy };
}

const message = (statementId: string, hop = 0) => ({
  v: 1 as const,
  kind: "pdf.statement" as const,
  statementId,
  hop,
});
const statementRow = (id: string) =>
  one<{
    view_sha256: string | null;
    pdf_r2_key: string | null;
    pdf_sha256: string | null;
    rendered_at: number | null;
    failed_at: number | null;
    fail_code: string | null;
  }>(
    "SELECT view_sha256, pdf_r2_key, pdf_sha256, rendered_at, failed_at, fail_code FROM statement_pdfs WHERE id = ?1",
    id,
  );
const bells = (kind: string, entity: string) =>
  all<{ user_id: string; title: string; link: string; entity_type: string }>(
    "SELECT user_id, title, link, entity_type FROM notifications WHERE kind = ?1 AND entity_id = ?2",
    kind,
    entity,
  );

/** A client with a few issued documents in October 2026 for the statement. */
async function seed() {
  const owner = await staff("owner");
  const clientId = await mkClient();
  const inv = await mkDoc(clientId, null, { issueDate: "2026-10-05", total: 118_000, balance: 118_000 });
  const cn = await mkDoc(clientId, null, {
    type: "credit_note",
    issueDate: "2026-10-12",
    parentId: inv.id,
    total: 11_800,
    balance: 0,
  });
  const code = (await one<{ code: string }>("SELECT code FROM clients WHERE id = ?1", clientId))?.code ?? "";
  return { owner, clientId, inv, cn, code };
}

describe("the statement PDF: read, view, content hash, render, store once", () => {
  it("renders the page from the stored lines, stores it once under the content hash, settles the row and rings the person who asked", async () => {
    const { owner, clientId, inv, cn, code } = await seed();
    const row = await mkStatement(clientId, owner.id);
    const b = browser();
    expect(await processStatementPdf(mkEnv(b), message(row.id), NOW, clock)).toBe("rendered");
    expect(b.pages).toHaveLength(1);
    const html = b.pages[0] as string;
    expect(html).toContain("Statement of account");
    expect(html).toContain(inv.numberDisplay);
    expect(html).toContain(`Credit note against ${inv.numberDisplay}`);
    expect(html).toContain(cn.numberDisplay);
    expect(html).toContain("Period: 01 Oct 26 to 31 Oct 26");
    expect(html).toContain(`Write to ${DEFAULT_BILLING_EMAIL}.`);
    expect(html).toContain("Generated on 02 Nov 26.");
    // 1,180.00 invoice (118,000 paise) less the 118.00 credit note: amount due ₹1,062.00
    expect(html).toContain("Amount due: ₹1,062.00");

    const saved = await statementRow(row.id);
    expect(saved?.pdf_r2_key).toMatch(new RegExp(`^statements/${clientId}/[0-9a-f]{64}\\.pdf$`));
    expect(saved?.pdf_r2_key).toBe(`statements/${clientId}/${saved?.view_sha256}.pdf`);
    expect(saved?.rendered_at).toBe(NOW);
    expect(saved?.failed_at).toBeNull();
    const obj = await realEnv.DOCS.get(saved?.pdf_r2_key as string);
    const bytes = new Uint8Array((await obj?.arrayBuffer()) as ArrayBuffer);
    expect(String.fromCharCode(...bytes.slice(0, 5))).toBe("%PDF-");
    expect(saved?.pdf_sha256).toMatch(/^[0-9a-f]{64}$/);

    const [bell] = await bells("statement.ready", row.id);
    expect(bell).toMatchObject({
      user_id: owner.id,
      title: STATEMENT_BELL_COPY.ready(code),
      link: `/clients/${clientId}?tab=statement&pdf=${row.id}`,
      entity_type: "statement",
    });
    expect(bell?.title).not.toContain("Sample Traders");
    const stats = await one<{ value: number }>(
      "SELECT value FROM stats_daily WHERE date = '2026-11-02' AND metric = 'pdf.renders'",
    );
    expect(stats?.value).toBeGreaterThanOrEqual(1);
    expect(logs.join("\n")).not.toContain(inv.numberDisplay);
  });

  it("two messages for one request at once (the queue runs 3): one stored PDF that the row names, one bell", async () => {
    const { owner, clientId } = await seed();
    const row = await mkStatement(clientId, owner.id);
    const env = mkEnv(browserAtOnce());
    const both = () => Promise.all([0, 1].map(() => processStatementPdf(env, message(row.id), NOW, clock)));
    expect(await both()).toEqual(["rendered", "rendered"]);
    const saved = await statementRow(row.id);
    expect(saved?.pdf_sha256).toBe(await storedOnce(realEnv.DOCS, saved?.pdf_r2_key as string));
    expect(await bells("statement.ready", row.id)).toHaveLength(1);
    expect(await both()).toEqual(["skipped", "skipped"]);
    expect(await statementRow(row.id)).toEqual(saved);
  });

  it("a copy that refuses after another copy stored the PDF leaves the row as it is and rings nothing", async () => {
    const owner = await staff("owner");
    const clientId = await mkClient(); // no documents: this copy finds the statement empty
    const row = await mkStatement(clientId, owner.id);
    let first = true;
    const DB = {
      prepare: (sql: string) => realEnv.DB.prepare(sql),
      batch: async (statements: D1PreparedStatement[]) => {
        const read = await realEnv.DB.batch(statements);
        if (first)
          await run(
            "UPDATE statement_pdfs SET pdf_r2_key = 'k', pdf_sha256 = 's', rendered_at = 1 WHERE id = ?1",
            row.id,
          );
        first = false;
        return read;
      },
    };
    expect(await processStatementPdf(mkEnv(browser(), { DB }), message(row.id), NOW, clock)).toBe("failed");
    expect(await statementRow(row.id)).toMatchObject({ pdf_r2_key: "k", failed_at: null, fail_code: null });
    expect(await bells("statement.failed", row.id)).toEqual([]);
  });

  it("FX-4 (A5 7): a debit note names the invoice it is against, as a credit note does", async () => {
    const owner = await staff("owner");
    const clientId = await mkClient();
    const inv = await mkDoc(clientId, null, { issueDate: "2026-10-05", total: 118_000, balance: 118_000 });
    const dn = await mkDoc(clientId, null, {
      type: "debit_note",
      issueDate: "2026-10-14",
      parentId: inv.id,
      total: 1_802,
      balance: 1_802,
    });
    const row = await mkStatement(clientId, owner.id);
    const b = browser();
    expect(await processStatementPdf(mkEnv(b), message(row.id), NOW, clock)).toBe("rendered");
    const html = b.pages[0] as string;
    expect(html).toContain(dn.numberDisplay);
    expect(html).toContain(`Debit note against ${inv.numberDisplay}`);
  });

  it("M6.1 (07-ZH line 19): a confirmed payment prints 'Payment received' and a TDS entry 'TDS deducted'; a payment with no number prints no 'null'", async () => {
    const owner = await staff("owner");
    const clientId = await mkClient();
    await run("UPDATE clients SET country = 'IN', gst_status = 'unregistered' WHERE id = ?1", clientId);
    const inv = await mkDoc(clientId, null, { issueDate: "2026-10-05", total: 118_000, balance: 118_000 });
    const pay = uuidv7();
    const tds = uuidv7();
    await run(
      `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, received_on, mode, reference_norm, recorded_by, recorded_at, verified_by, verified_at)
       VALUES (?1, ?2, 'payment', 'manual', 'confirmed', 'INR', 50000, '2026-10-10', 'neft', NULL, ?3, 1, ?3, 1)`,
      pay,
      clientId,
      owner.id,
    );
    await run(
      `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, received_on, tds_section, tds_rate_bp, recorded_by, recorded_at, verified_by, verified_at)
       VALUES (?1, ?2, 'tds', 'manual', 'confirmed', 'INR', 11800, '2026-10-12', 'as advised', 1000, ?3, 1, ?3, 1)`,
      tds,
      clientId,
      owner.id,
    );
    for (const [p, amount] of [
      [pay, 50_000],
      [tds, 11_800],
    ] as const)
      await run(
        "INSERT INTO payment_allocations (id, payment_id, document_id, amount_minor, kind, created_by, created_at) VALUES (?1, ?2, ?3, ?4, 'allocate', ?5, 1)",
        uuidv7(),
        p,
        inv.id,
        amount,
        owner.id,
      );
    await recomputeStatement(db, { paymentIds: [pay, tds] }, NOW).run();
    const row = await mkStatement(clientId, owner.id);
    const b = browser();
    expect(await processStatementPdf(mkEnv(b), message(row.id), NOW, clock)).toBe("rendered");
    const html = (b.pages[0] as string).replace(/<style>[\s\S]*?<\/style>/, "");
    expect(html).toContain("Payment received");
    expect(html).toContain("TDS deducted");
    expect(html).not.toContain("null");
  });

  it("core-10 (D-V13): a receipt line prints its receipt number in the Document column, the bank reference under it; a payment with no receipt prints the reference alone", async () => {
    const owner = await staff("owner");
    const clientId = await mkClient();
    await run("UPDATE clients SET country = 'IN', gst_status = 'unregistered' WHERE id = ?1", clientId);
    const inv = await mkDoc(clientId, null, { issueDate: "2026-10-05", total: 118_000, balance: 118_000 });
    const withReceipt = uuidv7();
    const without = uuidv7();
    for (const [id, ref, day] of [
      [withReceipt, "UTRCORE10A", "2026-10-10"],
      [without, "UTRCORE10B", "2026-10-11"],
    ] as const)
      await run(
        `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, received_on, mode, reference_norm, recorded_by, recorded_at, verified_by, verified_at)
         VALUES (?1, ?2, 'payment', 'manual', 'confirmed', 'INR', 20000, ?4, 'neft', ?5, ?3, 1, ?3, 1)`,
        id,
        clientId,
        owner.id,
        day,
        ref,
      );
    for (const p of [withReceipt, without])
      await run(
        "INSERT INTO payment_allocations (id, payment_id, document_id, amount_minor, kind, created_by, created_at) VALUES (?1, ?2, ?3, 20000, 'allocate', ?4, 1)",
        uuidv7(),
        p,
        inv.id,
        owner.id,
      );
    await recomputeStatement(db, { paymentIds: [withReceipt, without] }, NOW).run();
    const rct = `rct_${withReceipt}`;
    await run(
      `INSERT INTO documents (id, type, status, client_id, currency, series, fy, number, number_display, frozen_at, issue_date, subtotal_minor, taxable_minor, total_minor,
         balance_minor, content_sha256, snapshot_sha256, header_extras, updated_at)
       VALUES (?1, 'receipt', 'issued', ?2, 'INR', 'receipt', '9898', 7, 'TH/RCT/9898/0007', 1, '2026-10-10', 20000, 0, 20000, 0, ?3, ?3, '{}', 1)`,
      rct,
      clientId,
      "h".repeat(64),
    );
    await run("UPDATE payments SET receipt_document_id = ?2 WHERE id = ?1", withReceipt, rct);
    const row = await mkStatement(clientId, owner.id);
    const b = browser();
    expect(await processStatementPdf(mkEnv(b), message(row.id), NOW, clock)).toBe("rendered");
    const html = (b.pages[0] as string).replace(/<style>[\s\S]*?<\/style>/, "");
    expect(html).toContain(
      '<td class="c-doc">TH/RCT/9898/0007<span class="stm-doc-ref" data-testid="receipt-ref">UTRCORE10A</span></td>',
    );
    expect(html).toContain('<td class="c-doc">UTRCORE10B</td>');
    expect(html).not.toContain("null");
  });

  it("AU45: a refund and its return (a reversed gateway refund) print as a debit and a credit that agree with SQL: rendered, never totals_mismatch", async () => {
    const owner = await staff("owner");
    const clientId = await mkClient();
    await run("UPDATE clients SET country = 'IN', gst_status = 'unregistered' WHERE id = ?1", clientId);
    const inv = await mkDoc(clientId, null, { issueDate: "2026-10-05", total: 118_000, balance: 118_000 });
    const T = Date.parse("2026-10-10T05:00:00Z");
    const ck = uuidv7();
    await run(
      `INSERT INTO checkout_sessions (id, provider, document_id, client_id, created_by, source, currency, amount_minor, status, expires_at, created_at, updated_at)
       VALUES (?1, 'razorpay', ?2, ?3, ?4, 'staff', 'INR', 50000, 'creating', ?5, ?6, ?6)`,
      ck,
      inv.id,
      clientId,
      owner.id,
      T + DAY,
      T,
    );
    await run(
      "UPDATE checkout_sessions SET status = 'live', provider_link_id = ?2, short_url = 'https://rzp.io/i/x', updated_at = ?3 WHERE id = ?1",
      ck,
      `plink_AU45${ck.slice(-8)}`,
      T + 1,
    );
    const pay = uuidv7();
    await run(
      `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, charges_minor, fee_tax_minor, received_on, mode, reference_norm, recorded_at, provider_payment_id, checkout_id, refetched_at)
       VALUES (?1, ?2, 'payment', 'razorpay', 'pending_verification', 'INR', 50000, 0, 0, '2026-10-10', 'upi', ?3, ?4, ?3, ?5, ?4)`,
      pay,
      clientId,
      `pay_AU45${pay.slice(-8)}`,
      T,
      ck,
    );
    await run(
      "UPDATE payments SET status = 'confirmed', verified_by = ?2, verified_at = ?3 WHERE id = ?1",
      pay,
      owner.id,
      T + 5,
    );
    const refund = uuidv7();
    const ref = `rfnd_AU45${refund.slice(-8)}`;
    const settledAt = Date.parse("2026-10-12T06:00:00Z");
    await run(
      `INSERT INTO payment_refunds (id, payment_id, client_id, provider, origin, status, paid_to, reason_code, currency, amount_minor, provider_refund_id,
         requested_by, requested_at, settled_at, settled_on, updated_at)
       VALUES (?1, ?2, ?3, 'razorpay', 'outside', 'succeeded', 'original', 'duplicate', 'INR', 20000, ?4, ?5, ?6, ?6, '2026-10-12', ?6)`,
      refund,
      pay,
      clientId,
      ref,
      owner.id,
      settledAt,
    );
    // it came back at 10:00 IST on 20 Oct, through the app's own reversal statement (review low 5)
    const reversed = await refundReverseStatement(realEnv.DB, {
      refundId: refund,
      providerRefundId: ref,
      failureCode: "gateway_failed",
      providerStatus: "failed",
      now: Date.parse("2026-10-20T04:30:00Z"),
    }).run();
    expect(reversed.meta.changes).toBeGreaterThan(0);
    const row = await mkStatement(clientId, owner.id);
    const b = browser();
    expect(await processStatementPdf(mkEnv(b), message(row.id), NOW, clock)).toBe("rendered");
    expect(await statementRow(row.id)).toMatchObject({ failed_at: null, fail_code: null });
    const html = (b.pages[0] as string).replace(/<style>[\s\S]*?<\/style>/, "");
    // the refund id on both lines (the debit on 12 Oct, the credit on 20 Oct)
    expect(html.split(ref).length - 1).toBe(2);
    expect(html).not.toContain("null");
    // the credit reads 07-ZU U1, and U2 is printed once, in the last lines (since layout statement-5; statement-6 keeps it)
    expect(html).toContain(
      `<td class="c-doc">${ref}</td><td class="c-details">${STATEMENT_REFUND_RETURNED_WORD}</td>`,
    );
    expect(html.split(STATEMENT_REFUND_RETURNED_NOTE).length - 1).toBe(1);
    expect(html).toContain(
      `<p class="stm-note" data-testid="returned-note">${STATEMENT_REFUND_RETURNED_NOTE}</p>`,
    );
  });

  it("the same data asked for again on the same IST day is ADOPTED: no second render, the same object, the same view hash", async () => {
    const { owner, clientId } = await seed();
    const first = await mkStatement(clientId, owner.id);
    const b = browser();
    await processStatementPdf(mkEnv(b), message(first.id), NOW, clock);
    const second = await mkStatement(clientId, owner.id);
    expect(await processStatementPdf(mkEnv(b), message(second.id), NOW + 3_600_000, clock)).toBe("adopted");
    expect(b.pages).toHaveLength(1);
    const a = await statementRow(first.id);
    const c = await statementRow(second.id);
    expect(c?.pdf_r2_key).toBe(a?.pdf_r2_key);
    expect(c?.view_sha256).toBe(a?.view_sha256);
    expect(c?.pdf_sha256).toBe(a?.pdf_sha256);
    expect(await bells("statement.ready", second.id)).toHaveLength(1);
  });

  it("a request on a later IST day renders afresh: another object whose page prints its own date (finding 5)", async () => {
    const { owner, clientId } = await seed();
    const first = await mkStatement(clientId, owner.id);
    const b = browser();
    await processStatementPdf(mkEnv(b), message(first.id), NOW, clock);
    const second = await mkStatement(clientId, owner.id);
    expect(await processStatementPdf(mkEnv(b), message(second.id), NOW + DAY, clock)).toBe("rendered");
    expect(b.pages).toHaveLength(2);
    expect(b.pages[0]).toContain("Generated on 02 Nov 26");
    expect(b.pages[1]).toContain("Generated on 03 Nov 26");
    const a = await statementRow(first.id);
    const c = await statementRow(second.id);
    expect(c?.view_sha256).not.toBe(a?.view_sha256);
    expect(c?.pdf_r2_key).not.toBe(a?.pdf_r2_key);
  });

  it("different data (a new document in the range) is a different object", async () => {
    const { owner, clientId } = await seed();
    const first = await mkStatement(clientId, owner.id);
    const b = browser();
    await processStatementPdf(mkEnv(b), message(first.id), NOW, clock);
    await mkDoc(clientId, null, { issueDate: "2026-10-20", total: 50_000, balance: 50_000 });
    const second = await mkStatement(clientId, owner.id);
    expect(await processStatementPdf(mkEnv(b), message(second.id), NOW, clock)).toBe("rendered");
    expect((await statementRow(second.id))?.pdf_r2_key).not.toBe((await statementRow(first.id))?.pdf_r2_key);
    expect(b.pages).toHaveLength(2);
  });

  it("the footer address is Settings' billing sender when it looks like an address, else the default", async () => {
    expect(billingEmailOf(undefined)).toBe(DEFAULT_BILLING_EMAIL);
    expect(billingEmailOf("not json")).toBe(DEFAULT_BILLING_EMAIL);
    expect(billingEmailOf(JSON.stringify({ senders: { billing: "bills@example.test" } }))).toBe(
      "bills@example.test",
    );
    expect(billingEmailOf(JSON.stringify({ senders: { billing: 'a"b@x' } }))).toBe(DEFAULT_BILLING_EMAIL);
    expect(billingEmailOf(JSON.stringify({ senders: { billing: "no at sign" } }))).toBe(
      DEFAULT_BILLING_EMAIL,
    );
    const { owner, clientId } = await seed();
    await run(
      "INSERT INTO settings (key, value, version) VALUES ('email', ?1, 1) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      JSON.stringify({ senders: { billing: "bills@example.test" } }),
    );
    const row = await mkStatement(clientId, owner.id);
    const b = browser();
    await processStatementPdf(mkEnv(b), message(row.id), NOW, clock);
    expect(b.pages[0]).toContain("Write to bills@example.test.");
    await run("DELETE FROM settings WHERE key = 'email'");
  });

  it("the company block is read back from the row; a block that is not what the request wrote fails the row", async () => {
    expect(companyOfIssuer(JSON.stringify({ company: COMPANY }))).toMatchObject({
      tradeName: "TecHaust",
      stateCode: "19",
    });
    for (const bad of [
      "not json",
      "{}",
      JSON.stringify({ company: { tradeName: "x" } }),
      JSON.stringify({ company: [] }),
    ])
      expect(companyOfIssuer(bad), bad).toBeNull();
    const { owner, clientId } = await seed();
    const row = await mkStatement(clientId, owner.id, { issuer: "{}" });
    const b = browser();
    expect(await processStatementPdf(mkEnv(b), message(row.id), NOW, clock)).toBe("failed");
    expect((await statementRow(row.id))?.fail_code).toBe("issuer_invalid");
    expect(b.pages).toEqual([]);
    expect(await bells("statement.failed", row.id)).toHaveLength(1);
  });
});

// portal-10 (owner's Q8 C, 2026-12-12; 07-ZX X46 to X51): the amount due by days past the due date, by core `ageingBucket` as at the IST day the PDF is made.
describe("the ageing summary by days overdue [ADM-CLI-04; portal-10 Q8 C]", () => {
  const TODAY = "2026-11-02"; // NOW's IST day

  it("buckets each due date by core ageingBucket as at today (no due date and due today are not yet due); the five add up to the closing balance", () => {
    const rows = [
      { due: null, balance: 1 },
      { due: "2026-11-02", balance: 2 },
      { due: "2026-11-01", balance: 30 },
      { due: "2026-10-03", balance: 40 },
      { due: "2026-10-02", balance: 500 },
      { due: "2026-08-04", balance: 600 },
      { due: "2026-08-03", balance: 7_000 },
      { due: "2025-01-01", balance: 80_000 },
    ];
    const { ageing, why } = statementAgeing(rows, TODAY, 88_173);
    expect(why).toBeNull();
    expect(ageing).toEqual({ not_due: 3, d1_30: 70, d31_60: 500, d61_90: 600, d90_plus: 87_000 });
    // the same rule as core, row by row (no second rule)
    for (const r of rows)
      expect(ageingBucket(r.due, TODAY)).toBe(
        {
          1: "not_due",
          2: "not_due",
          30: "d1_30",
          40: "d1_30",
          500: "d31_60",
          600: "d61_90",
          7000: "d90_plus",
          80000: "d90_plus",
        }[r.balance],
      );
    // the five figures, in AGEING_BUCKETS order, sum to the closing balance
    expect(AGEING_BUCKETS.reduce((s, b) => s + (ageing?.[b] ?? 0), 0)).toBe(88_173);
  });

  it("prints nothing when nothing is due, when the five don't add up to the closing balance, or on an amount or date it can't read", () => {
    const rows = [{ due: "2026-10-01", balance: 10_000 }];
    expect(statementAgeing(rows, TODAY, 0)).toEqual({ ageing: null, why: "none_due" });
    expect(statementAgeing(rows, TODAY, -5_00)).toEqual({ ageing: null, why: "none_due" });
    // credit held (closing below the open balances) or a balance moved since the statement's last day
    expect(statementAgeing(rows, TODAY, 9_999)).toEqual({ ageing: null, why: "not_closing" });
    expect(statementAgeing(rows, TODAY, 10_001)).toEqual({ ageing: null, why: "not_closing" });
    expect(statementAgeing([], TODAY, 10_000)).toEqual({ ageing: null, why: "not_closing" });
    expect(statementAgeing([{ due: "2026-13-40", balance: 10_000 }], TODAY, 10_000)).toEqual({
      ageing: null,
      why: "invalid",
    });
    expect(statementAgeing([{ due: null, balance: 1.5 }], TODAY, 1)).toEqual({
      ageing: null,
      why: "invalid",
    });
    expect(statementAgeing([{ due: null, balance: 2 ** 53 }], TODAY, 1)).toEqual({
      ageing: null,
      why: "invalid",
    });
  });

  it("whenever it prints, the five figures sum exactly to the closing balance (any rows, any closing)", () => {
    let seed = 7;
    const rnd = (n: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2 ** 31;
      return seed % n;
    };
    for (let t = 0; t < 300; t++) {
      const rows = Array.from({ length: rnd(6) }, () => ({
        due:
          rnd(5) === 0
            ? null
            : `2026-${String(1 + rnd(12)).padStart(2, "0")}-${String(1 + rnd(28)).padStart(2, "0")}`,
        balance: 1 + rnd(1_00_00_000),
      }));
      const sum = rows.reduce((s, r) => s + r.balance, 0);
      for (const closing of [sum, sum + 1, sum - 1, 0]) {
        const { ageing } = statementAgeing(rows, TODAY, closing);
        if (ageing) {
          expect(closing).toBe(sum);
          expect(closing).toBeGreaterThan(0);
          expect(AGEING_BUCKETS.reduce((s, b) => s + ageing[b], 0)).toBe(closing);
        } else expect(closing !== sum || closing <= 0).toBe(true);
      }
    }
  });

  /** A client with open invoices due in each bucket; one paid in part through the ledger; a proforma and a void invoice that are never aged. */
  async function aged() {
    const owner = await staff("owner");
    const clientId = await mkClient();
    await run("UPDATE clients SET country = 'IN', gst_status = 'unregistered' WHERE id = ?1", clientId);
    const doc = (issueDate: string, dueDate: string, total: number, o: Record<string, unknown> = {}) =>
      mkDoc(clientId, null, { issueDate, dueDate, total, balance: total, ...o });
    await doc("2026-07-01", "2026-07-15", 10_000_00); // 110 days overdue
    await doc("2026-08-20", "2026-09-01", 20_000_00); // 62
    await doc("2026-09-10", "2026-09-25", 30_000_00); // 38
    const part = await doc("2026-10-05", "2026-10-20", 40_000_00); // 13
    await doc("2026-10-20", "2026-11-02", 50_000_00); // due today: not yet due
    await doc("2026-11-01", "2026-11-20", 60_000_00); // not yet due
    await doc("2026-10-10", "2026-09-01", 99_000_00, { type: "proforma" });
    await doc("2026-10-11", "2026-09-01", 98_000_00, { voided: true, status: "void" });
    // 25,000.00 received against the 40,000.00 invoice: its balance is 15,000.00 (debits less their credits)
    const pay = uuidv7();
    await run(
      `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, received_on, mode, reference_norm, recorded_by, recorded_at, verified_by, verified_at)
       VALUES (?1, ?2, 'payment', 'manual', 'confirmed', 'INR', 2500000, '2026-10-25', 'neft', 'UTRAGEING0001', ?3, 1, ?3, 1)`,
      pay,
      clientId,
      owner.id,
    );
    await run(
      "INSERT INTO payment_allocations (id, payment_id, document_id, amount_minor, kind, created_by, created_at) VALUES (?1, ?2, ?3, 2500000, 'allocate', ?4, 1)",
      uuidv7(),
      pay,
      part.id,
      owner.id,
    );
    await recomputeStatement(db, { paymentIds: [pay] }, NOW).run();
    return { owner, clientId, pay };
  }

  it("the PDF prints the five figures in the approved words under the figures; they add up to the amount due (statement to today)", async () => {
    const { owner, clientId } = await aged();
    const row = await mkStatement(clientId, owner.id, { from: "2026-07-01", to: TODAY });
    const b = browser();
    expect(await processStatementPdf(mkEnv(b), message(row.id), NOW, clock)).toBe("rendered");
    const html = (b.pages[0] as string).replace(/<style>[\s\S]*?<\/style>/, "");
    // 210,000.00 issued less 25,000.00 received
    expect(html).toContain("Amount due: ₹1,85,000.00");
    expect(html).toContain(
      '<h2 class="stm-ageing__title" id="stm-ageing-title">Amount due by days overdue</h2>',
    );
    for (const c of [
      "Not yet due",
      "1–30 days overdue",
      "31–60 days overdue",
      "61–90 days overdue",
      "Over 90 days overdue",
    ])
      expect(html).toContain(`<th scope="col" class="num">${c}</th>`);
    const cells = /stm-ageing__table"><thead>[\s\S]*?<tbody><tr>([\s\S]*?)<\/tr><\/tbody>/
      .exec(html)?.[1]
      ?.replace(/<[^>]+>/g, "|")
      .split("|")
      .filter((x) => x !== "");
    // not due 50,000 + 60,000; 1–30: the part-paid invoice's 15,000; 31–60: 30,000; 61–90: 20,000; over 90: 10,000
    expect(cells?.join("")).toBe("₹1,10,000.00₹15,000.00₹30,000.00₹20,000.00₹10,000.00");
    expect(logs.join("\n")).not.toContain("statement_ageing_omitted");
  });

  it("a client holding credit (a payment not allocated): the five would not add up to the amount due, so no summary is printed", async () => {
    const { owner, clientId } = await aged();
    await run(
      `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, received_on, mode, reference_norm, recorded_by, recorded_at, verified_by, verified_at)
       VALUES (?1, ?2, 'payment', 'manual', 'confirmed', 'INR', 500000, '2026-10-28', 'neft', 'UTRAGEING0002', ?3, 1, ?3, 1)`,
      uuidv7(),
      clientId,
      owner.id,
    );
    const row = await mkStatement(clientId, owner.id, { from: "2026-07-01", to: TODAY });
    const b = browser();
    expect(await processStatementPdf(mkEnv(b), message(row.id), NOW, clock)).toBe("rendered");
    const html = b.pages[0] as string;
    expect(html).toContain("Amount due: ₹1,80,000.00");
    expect(html).not.toContain('data-testid="ageing"');
    expect(logs.some((l) => l.includes("pdf.statement_ageing_omitted") && l.includes("not_closing"))).toBe(
      true,
    );
  });

  it("a statement that ends before a document was issued leaves that document out of the ageing too", async () => {
    const { owner, clientId } = await aged();
    // to 31 Oct: the 60,000.00 invoice of 1 Nov is neither a line nor aged; the 50,000.00 one (due 2 Nov) is, as not yet due today
    const row = await mkStatement(clientId, owner.id, { from: "2026-07-01", to: "2026-10-31" });
    const b = browser();
    expect(await processStatementPdf(mkEnv(b), message(row.id), NOW, clock)).toBe("rendered");
    const html = (b.pages[0] as string).replace(/<style>[\s\S]*?<\/style>/, "");
    expect(html).toContain("Amount due: ₹1,25,000.00");
    const cells = /stm-ageing__table"><thead>[\s\S]*?<tbody><tr>([\s\S]*?)<\/tr><\/tbody>/
      .exec(html)?.[1]
      ?.replace(/<[^>]+>/g, "|")
      .split("|")
      .filter((x) => x !== "");
    expect(cells?.join("")).toBe("₹50,000.00₹15,000.00₹30,000.00₹20,000.00₹10,000.00");
  });

  it("D1 budget: still three D1 calls (the ageing read rides the lines batch), 11 statements, no batch over 45; the read uses the client's index and reads only its open documents", async () => {
    const { owner, clientId } = await aged();
    const ageingRead = () => db.prepare(STATEMENT_AGEING_SQL).bind(clientId, "INR", TODAY).all();
    const alone = (await ageingRead()).meta.rows_read;
    // another client's many open invoices are never read
    const other = await mkClient();
    for (let i = 0; i < 30; i++)
      await mkDoc(other, null, { issueDate: "2026-10-01", total: 1_000, balance: 1_000 });
    const row = await mkStatement(clientId, owner.id, { from: "2026-07-01", to: TODAY });
    takeInvocations();
    expect(
      await invocation("queue pdf pdf.statement", () =>
        processStatementPdf(mkEnv(), message(row.id), NOW, clock),
      ),
    ).toBe("rendered");
    const [inv] = takeInvocations().filter((i) => i.label === "queue pdf pdf.statement");
    // the row and settings; the lines, balance, totals and ageing; the settle (row, bell, the unnamed file's row, two stats)
    expect(inv).toMatchObject({ d1: 3, statements: 11, maxBatch: 5 });
    expect(budgetProblems(inv ? [inv] : [])).toEqual([]);
    const plan = (
      await db
        .prepare(`EXPLAIN QUERY PLAN ${STATEMENT_AGEING_SQL}`)
        .bind(clientId, "INR", TODAY)
        .all<{ detail: string }>()
    ).results.map((r) => r.detail);
    expect(plan.join("\n")).toContain("USING INDEX documents_client_type_status");
    const read = await ageingRead();
    expect(read.results).toHaveLength(6);
    // rows read follow the client's six open invoices only (nine index probes, each open invoice's index entry and row): 22 measured locally; another
    // client's 30 open invoices add none
    expect(read.meta.rows_read).toBe(alone);
    expect(read.meta.rows_read).toBeLessThanOrEqual(24);
  });
});

describe("portal-10 D-C9: 'Statement ready' rings only for the row this run settled", () => {
  it("a row marked failed while its page was being made (the dead letter in between): the object is stored, the row stays failed, no ready bell", async () => {
    const { owner, clientId } = await seed();
    const row = await mkStatement(clientId, owner.id);
    const binding = {
      quickAction: async () => {
        await run(
          "UPDATE statement_pdfs SET failed_at = ?2, fail_code = 'render' WHERE id = ?1 AND failed_at IS NULL",
          row.id,
          NOW,
        );
        return pdfResponse();
      },
    };
    expect(await processStatementPdf(mkEnv({ pages: [], binding }), message(row.id), NOW, clock)).toBe(
      "rendered",
    );
    expect(await statementRow(row.id)).toMatchObject({
      failed_at: NOW,
      fail_code: "render",
      pdf_r2_key: null,
    });
    expect(await bells("statement.ready", row.id)).toEqual([]);
    // the same data asked again settles its own row and rings for it (the stored object adopted)
    const again = await mkStatement(clientId, owner.id);
    expect(await processStatementPdf(mkEnv(), message(again.id), NOW, clock)).toBe("adopted");
    expect(await bells("statement.ready", again.id)).toHaveLength(1);
  });
});

describe("what the consumer refuses", () => {
  it("a row that is gone, done or failed is skipped without a render", async () => {
    const { owner, clientId } = await seed();
    const b = browser();
    expect(await processStatementPdf(mkEnv(b), message(uuidv7()), NOW, clock)).toBe("skipped");
    const done = await mkStatement(clientId, owner.id, {
      key: `statements/${clientId}/${"a".repeat(64)}.pdf`,
    });
    expect(await processStatementPdf(mkEnv(b), message(done.id), NOW, clock)).toBe("skipped");
    const failed = await mkStatement(clientId, owner.id);
    await run("UPDATE statement_pdfs SET failed_at = 1, fail_code = 'queue' WHERE id = ?1", failed.id);
    expect(await processStatementPdf(mkEnv(b), message(failed.id), NOW, clock)).toBe("skipped");
    expect(b.pages).toEqual([]);
  });

  it("a client anonymised since the request: the row fails with client_anonymised, nothing is rendered or stored, no bell", async () => {
    const { owner, clientId } = await seed();
    const row = await mkStatement(clientId, owner.id);
    await run("UPDATE clients SET anonymised_at = 5 WHERE id = ?1", clientId);
    const b = browser();
    expect(await processStatementPdf(mkEnv(b), message(row.id), NOW, clock)).toBe("failed");
    expect(await statementRow(row.id)).toMatchObject({ fail_code: "client_anonymised", pdf_r2_key: null });
    expect(b.pages).toEqual([]);
    expect(await bells("statement.failed", row.id)).toEqual([]);
    expect(await bells("statement.ready", row.id)).toEqual([]);
  });

  it("more than 200 entries: statement_too_long, the bell, no render; an empty range: statement_empty", async () => {
    const owner = await staff("owner");
    const clientId = await mkClient();
    for (let i = 0; i < STATEMENT_PDF_MAX_ENTRIES + 1; i++)
      await mkDoc(clientId, null, { issueDate: "2026-09-10", total: 1_000, balance: 1_000 });
    const long = await mkStatement(clientId, owner.id, { from: "2026-09-01", to: "2026-09-30" });
    const b = browser();
    expect(await processStatementPdf(mkEnv(b), message(long.id), NOW, clock)).toBe("failed");
    expect((await statementRow(long.id))?.fail_code).toBe("statement_too_long");
    expect(await bells("statement.failed", long.id)).toHaveLength(1);
    const empty = await mkStatement(clientId, owner.id, { from: "2025-01-01", to: "2025-01-31" });
    expect(await processStatementPdf(mkEnv(b), message(empty.id), NOW, clock)).toBe("failed");
    expect((await statementRow(empty.id))?.fail_code).toBe("statement_empty");
    expect(b.pages).toEqual([]);
  }, 120_000);

  it("exactly 200 entries is printed", async () => {
    const owner = await staff("owner");
    const clientId = await mkClient();
    for (let i = 0; i < STATEMENT_PDF_MAX_ENTRIES; i++)
      await mkDoc(clientId, null, { issueDate: "2026-08-10", total: 1_000, balance: 1_000 });
    const row = await mkStatement(clientId, owner.id, { from: "2026-08-01", to: "2026-08-31" });
    const b = browser();
    expect(await processStatementPdf(mkEnv(b), message(row.id), NOW, clock)).toBe("rendered");
    expect((b.pages[0]?.match(/data-testid="entry"/g) ?? []).length).toBe(STATEMENT_PDF_MAX_ENTRIES);
  }, 120_000);
});

describe("the Browser Run error table (M4.4) and the dead letter", () => {
  it("a rate limit sends a delayed copy with hop + 1 and acknowledges; the row stays pending; a quota limit waits for the next UTC midnight", async () => {
    const { owner, clientId } = await seed();
    const row = await mkStatement(clientId, owner.id);
    const limited = browser(
      () => new Response("slow down", { status: 429, headers: { "retry-after": "25" } }),
    );
    expect(await processStatementPdf(mkEnv(limited), message(row.id, 3), NOW, clock)).toBe("delayed");
    expect(fakes.pdf).toHaveLength(1);
    expect(fakes.pdf[0]).toMatchObject({ body: message(row.id, 4), delaySeconds: 25 });
    expect((await statementRow(row.id))?.pdf_r2_key).toBeNull();
    fakes.pdf.length = 0;
    const quota = browser(() => new Response("Browser time limit exceeded for today", { status: 429 }));
    expect(await processStatementPdf(mkEnv(quota), message(row.id, 0), NOW, clock)).toBe("delayed");
    const delay = fakes.pdf[0]?.delaySeconds as number;
    expect(delay).toBeGreaterThan(0);
    expect(delay).toBeLessThanOrEqual(82_800);
  });

  it("the 31st hop is refused (the cap is 30): it throws, so the queue retries and the dead letter takes it", async () => {
    const { owner, clientId } = await seed();
    const row = await mkStatement(clientId, owner.id);
    const limited = browser(
      () => new Response("slow down", { status: 429, headers: { "retry-after": "10" } }),
    );
    await expect(processStatementPdf(mkEnv(limited), message(row.id, 30), NOW, clock)).rejects.toThrow();
  });

  it("a render that fails throws (the queue retries); the dead letter marks the row failed (render) and rings once, however often it is redelivered", async () => {
    const { owner, clientId, code } = await seed();
    const row = await mkStatement(clientId, owner.id);
    const broken = browser(() => new Response("boom", { status: 500 }));
    await expect(processStatementPdf(mkEnv(broken), message(row.id), NOW, clock)).rejects.toThrow();
    expect((await statementRow(row.id))?.failed_at).toBeNull();
    await processStatementDeadLetter(mkEnv(), message(row.id), NOW);
    await processStatementDeadLetter(mkEnv(), message(row.id), NOW + DAY);
    expect(await statementRow(row.id)).toMatchObject({ fail_code: "render", failed_at: NOW });
    const rung = await bells("statement.failed", row.id);
    expect(rung).toHaveLength(1);
    expect(rung[0]?.title).toBe(STATEMENT_BELL_COPY.failed(code));
    // a message that arrives after the row failed is skipped
    expect(await processStatementPdf(mkEnv(browser()), message(row.id), NOW, clock)).toBe("skipped");
  });

  it("the dead letter leaves a finished row alone, rings no bell for an anonymised client, and ignores other bodies", async () => {
    const { owner, clientId } = await seed();
    const done = await mkStatement(clientId, owner.id, {
      key: `statements/${clientId}/${"b".repeat(64)}.pdf`,
    });
    await processStatementDeadLetter(mkEnv(), message(done.id), NOW);
    expect((await statementRow(done.id))?.failed_at).toBeNull();
    const gone = await mkClient({ anonymised: true });
    const row = await mkStatement(gone, owner.id);
    await processStatementDeadLetter(mkEnv(), message(row.id), NOW);
    expect((await statementRow(row.id))?.fail_code).toBe("render");
    expect(await bells("statement.failed", row.id)).toEqual([]);
    await processStatementDeadLetter(mkEnv(), { v: 1, kind: "pdf.sweep", asOf: 1 }, NOW);
    await processStatementDeadLetter(mkEnv(), message(uuidv7()), NOW);
  });
});

describe("the queue routes pdf.statement", () => {
  const consume = async (queue: string, body: unknown, env = mkEnv(), attempts = 1) => {
    const out: string[] = [];
    await handleQueue(
      {
        queue,
        messages: [
          {
            id: uuidv7(),
            body,
            attempts,
            ack: () => out.push("ack"),
            retry: (o?: { delaySeconds?: number }) => out.push(`retry:${o?.delaySeconds}`),
          },
        ],
      } as never,
      env,
    );
    return out;
  };

  it("on the PDF queue a statement message is rendered and acknowledged; a failing render retries", async () => {
    const { owner, clientId } = await seed();
    const row = await mkStatement(clientId, owner.id);
    expect(await consume("techaust-staging-pdf", message(row.id))).toEqual(["ack"]);
    expect((await statementRow(row.id))?.pdf_r2_key).not.toBeNull();
    const row2 = await mkStatement(clientId, owner.id, { to: "2026-10-30" });
    const out = await consume(
      "techaust-staging-pdf",
      message(row2.id),
      mkEnv(browser(() => new Response("boom", { status: 500 }))),
    );
    expect(out).toHaveLength(1);
    expect(out[0]).toMatch(/^retry:/);
  });

  it("in the PDF dead-letter queue it marks the row failed and rings once", async () => {
    const { owner, clientId } = await seed();
    const row = await mkStatement(clientId, owner.id);
    expect(await consume("techaust-staging-pdf-dlq", message(row.id), mkEnv(), 5)).toEqual(["ack"]);
    expect((await statementRow(row.id))?.fail_code).toBe("render");
    expect(await bells("statement.failed", row.id)).toHaveLength(1);
  });
});

// ---- the purge ------------------------------------------------------------------------------------------------------------------------------------

describe("a file no row would name (redesign P0-A: the queue runs 3)", () => {
  const filesOf = async (clientId: string) =>
    (await realEnv.DOCS.list({ prefix: `statements/${clientId}/` })).objects.map((o) => o.key).sort();
  const rowsOf = (clientId: string) =>
    all<{ id: string; pdf_r2_key: string; failed_at: number | null; fail_code: string | null }>(
      "SELECT id, pdf_r2_key, failed_at, fail_code FROM statement_pdfs WHERE client_id = ?1 ORDER BY id",
      clientId,
    );
  const purge = (asOf: number) =>
    processStatementPurge(makeEnv({ DOCS: realEnv.DOCS }), { v: 1, kind: "statement.purge", asOf });

  /** Two copies of one message: the second reads the ledger after an invoice was added, while the first is still rendering. */
  async function overlapped() {
    const { owner, clientId } = await seed();
    const request = await mkStatement(clientId, owner.id);
    const b = browserAtOnce();
    const env = mkEnv(b);
    const copy = () => processStatementPdf(env, message(request.id), NOW, clock);
    const first = copy();
    await vi.waitFor(() => expect(b.pages).toHaveLength(1));
    await mkDoc(clientId, null, { issueDate: "2026-10-20", total: 50_000, balance: 50_000 });
    await Promise.all([first, copy()]);
    const rows = await rowsOf(clientId);
    const named = rows.find((r) => r.id === request.id);
    const spare = rows.find((r) => r.id !== request.id);
    if (!named || !spare) throw new Error("expected the request's row and one more");
    return { clientId, request, rows, named, spare };
  }

  it("the ledger changes between the two reads: two files, each named by a row, the second by a failed one; one bell; anonymising deletes both", async () => {
    const { clientId, request, rows, named, spare } = await overlapped();
    expect(rows).toHaveLength(2);
    expect(named).toMatchObject({ failed_at: null, fail_code: null });
    expect(spare).toMatchObject({ fail_code: "superseded" });
    expect(spare.failed_at).not.toBeNull();
    expect(await filesOf(clientId)).toEqual([named.pdf_r2_key, spare.pdf_r2_key].sort());
    expect(named.pdf_r2_key).not.toBe(spare.pdf_r2_key);
    expect(await bells("statement.ready", request.id)).toHaveLength(1);
    expect(await bells("statement.ready", spare.id)).toEqual([]);
    await run("UPDATE clients SET anonymised_at = 1 WHERE id = ?1", clientId);
    await purge(NOW);
    expect(await filesOf(clientId)).toEqual([]);
    expect(await rowsOf(clientId)).toEqual([]);
  });

  it("another message with the same data takes the spare file for its own row: the purge of the spare's row leaves the file", async () => {
    const { owner, clientId } = await seed();
    const request = await mkStatement(clientId, owner.id);
    // another copy settles the request's row, under another key, while this one renders
    const binding = {
      quickAction: async () => {
        await run("UPDATE statement_pdfs SET pdf_r2_key = 'k', pdf_sha256 = 's' WHERE id = ?1", request.id);
        return pdfResponse();
      },
    };
    await processStatementPdf(mkEnv({ pages: [], binding }), message(request.id), NOW, clock);
    const spare = (await rowsOf(clientId)).find((r) => r.id !== request.id);
    const again = await mkStatement(clientId, owner.id);
    expect(await processStatementPdf(mkEnv(), message(again.id), NOW, clock)).toBe("adopted");
    const mine = (await statementRow(again.id))?.pdf_r2_key as string;
    expect(mine).toBe(spare?.pdf_r2_key);
    await run(
      "UPDATE statement_pdfs SET created_at = ?1 WHERE id IN (?2, ?3)",
      NOW - 40 * DAY,
      request.id,
      spare?.id,
    );
    await purge(NOW);
    expect((await rowsOf(clientId)).map((r) => r.id)).toEqual([again.id]);
    expect(await filesOf(clientId)).toEqual([mine]);
  });

  it("a stored file is adopted while another copy settles the request: the file is named all the same", async () => {
    const { owner, clientId } = await seed();
    const first = await mkStatement(clientId, owner.id);
    await processStatementPdf(mkEnv(), message(first.id), NOW, clock);
    await run("DELETE FROM statement_pdfs WHERE id = ?1", first.id); // stored, its row lost
    const request = await mkStatement(clientId, owner.id);
    const docs = new Proxy(realEnv.DOCS, {
      get(target, key) {
        if (key === "get")
          return async (k: string) => {
            await run(
              "UPDATE statement_pdfs SET pdf_r2_key = 'k', pdf_sha256 = 's' WHERE id = ?1",
              request.id,
            );
            return target.get(k);
          };
        const v = Reflect.get(target, key);
        return typeof v === "function" ? v.bind(target) : v;
      },
    });
    const env = { ...mkEnv(), DOCS: docs };
    expect(await processStatementPdf(env, message(request.id), NOW, clock)).toBe("adopted");
    const spare = (await rowsOf(clientId)).filter((r) => r.id !== request.id);
    expect(spare).toHaveLength(1);
    expect(await filesOf(clientId)).toEqual([spare[0]?.pdf_r2_key]);
  });

  it("the request failed, or its row is gone, while its page was being made: the file is named all the same", async () => {
    for (const change of [
      "UPDATE statement_pdfs SET failed_at = 1, fail_code = 'render' WHERE id = ?1",
      "DELETE FROM statement_pdfs WHERE id = ?1",
    ]) {
      const { owner, clientId } = await seed();
      const request = await mkStatement(clientId, owner.id);
      const binding = {
        quickAction: async () => {
          await run(change, request.id);
          return pdfResponse();
        },
      };
      await processStatementPdf(mkEnv({ pages: [], binding }), message(request.id), NOW, clock);
      const spare = (await rowsOf(clientId)).filter((r) => r.id !== request.id);
      expect(spare, change).toHaveLength(1);
      expect(await filesOf(clientId), change).toEqual([spare[0]?.pdf_r2_key]);
    }
  });
});

describe("the statement cache purge [Q57]", () => {
  const putObject = async (key: string) => realEnv.DOCS.put(key, new Uint8Array([37, 80, 68, 70, 45]));
  const exists = async (key: string) => (await realEnv.DOCS.head(key)) !== null;
  const rowExists = async (id: string) =>
    (await one("SELECT 1 AS x FROM statement_pdfs WHERE id = ?1", id)) !== null;
  const purge = (asOf = NOW, after?: string, env = makeEnv({ DOCS: realEnv.DOCS })) =>
    processStatementPurge(env, { v: 1, kind: "statement.purge", asOf, ...(after ? { after } : {}) });

  it("the cron queues ONE message and reads nothing", async () => {
    const dead = new Proxy({}, { get: () => () => Promise.reject(new Error("D1 must not be read")) });
    await enqueueStatementPurge(makeEnv({ DB: dead }), NOW);
    expect(fakes.leads.map((s) => s.body)).toEqual([{ v: 1, kind: "statement.purge", asOf: NOW }]);
    fakes.leads.length = 0;
    await worker.scheduled?.(
      { cron: PURGE_CRON, scheduledTime: NOW } as ScheduledController,
      makeEnv(),
      {} as ExecutionContext,
    );
    expect(fakes.leads.map((s) => (s.body as { kind: string }).kind)).toContain("statement.purge");
  });

  it("rows older than 30 days go with their objects; younger rows and their objects stay; a pending row of that age goes too", async () => {
    const owner = await staff("owner");
    const client = await mkClient();
    const oldKey = `statements/${client}/${"1".repeat(64)}.pdf`;
    const youngKey = `statements/${client}/${"2".repeat(64)}.pdf`;
    await putObject(oldKey);
    await putObject(youngKey);
    const old = await mkStatement(client, owner.id, { createdAt: NOW - STATEMENT_KEEP_MS - 1, key: oldKey });
    const edge = await mkStatement(client, owner.id, { createdAt: NOW - STATEMENT_KEEP_MS, key: youngKey });
    const pending = await mkStatement(client, owner.id, { createdAt: NOW - 31 * DAY });
    const young = await mkStatement(client, owner.id, { createdAt: NOW - DAY });
    const r = await purge();
    expect(r).toMatchObject({ kind: "done", continued: false });
    expect(await rowExists(old.id)).toBe(false);
    expect(await rowExists(pending.id)).toBe(false);
    expect(await rowExists(edge.id)).toBe(true); // exactly 30 days is kept: the cutoff is "older than"
    expect(await rowExists(young.id)).toBe(true);
    expect(await exists(oldKey)).toBe(false);
    expect(await exists(youngKey)).toBe(true);
  });

  it("an object two rows share is deleted only when no row outside the page still points to it", async () => {
    const owner = await staff("owner");
    const client = await mkClient();
    const key = `statements/${client}/${"3".repeat(64)}.pdf`;
    await putObject(key);
    const old = await mkStatement(client, owner.id, { createdAt: NOW - 40 * DAY, key });
    const young = await mkStatement(client, owner.id, { createdAt: NOW - DAY, key });
    await purge();
    expect(await rowExists(old.id)).toBe(false);
    expect(await rowExists(young.id)).toBe(true);
    expect(await exists(key)).toBe(true);
    // once the young one is old too, the next run takes both
    await run("UPDATE statement_pdfs SET created_at = ?1 WHERE id = ?2", NOW - 40 * DAY, young.id);
    await purge();
    expect(await rowExists(young.id)).toBe(false);
    expect(await exists(key)).toBe(false);
    // two old rows on the same page: the object goes with them
    const key2 = `statements/${client}/${"4".repeat(64)}.pdf`;
    await putObject(key2);
    await mkStatement(client, owner.id, { createdAt: NOW - 40 * DAY, key: key2 });
    await mkStatement(client, owner.id, { createdAt: NOW - 41 * DAY, key: key2 });
    await purge();
    expect(await exists(key2)).toBe(false);
  });

  it("an anonymised client's rows and objects are deleted at once, whatever their age", async () => {
    const owner = await staff("owner");
    const gone = await mkClient({ anonymised: true });
    const keep = await mkClient();
    const goneKey = `statements/${gone}/${"5".repeat(64)}.pdf`;
    const keepKey = `statements/${keep}/${"6".repeat(64)}.pdf`;
    await putObject(goneKey);
    await putObject(keepKey);
    const a = await mkStatement(gone, owner.id, { createdAt: NOW - 1_000, key: goneKey });
    const b = await mkStatement(keep, owner.id, { createdAt: NOW - 1_000, key: keepKey });
    await purge();
    expect(await rowExists(a.id)).toBe(false);
    expect(await exists(goneKey)).toBe(false);
    expect(await rowExists(b.id)).toBe(true);
    expect(await exists(keepKey)).toBe(true);
  });

  it("the object goes FIRST: an R2 that fails leaves the rows (nothing is half done the wrong way) and the retry finishes", async () => {
    const owner = await staff("owner");
    const client = await mkClient();
    const key = `statements/${client}/${"7".repeat(64)}.pdf`;
    await putObject(key);
    const row = await mkStatement(client, owner.id, { createdAt: NOW - 40 * DAY, key });
    const broken = makeEnv({
      DOCS: {
        delete: async () => {
          throw new Error("r2 down");
        },
      },
    });
    await expect(purge(NOW, undefined, broken)).rejects.toThrow("r2 down");
    expect(await rowExists(row.id)).toBe(true);
    expect(await exists(key)).toBe(true);
    await purge();
    expect(await rowExists(row.id)).toBe(false);
    expect(await exists(key)).toBe(false);
  });

  it("a page is at most 50 rows by id: 51 old rows take two messages, the second after the first's last id", async () => {
    await run("DELETE FROM statement_pdfs");
    const owner = await staff("owner");
    const client = await mkClient();
    const ids: string[] = [];
    for (let i = 0; i < STATEMENT_PURGE_PAGE + 1; i++)
      ids.push((await mkStatement(client, owner.id, { createdAt: NOW - 40 * DAY })).id);
    ids.sort();
    const first = await purge();
    expect(first).toMatchObject({ kind: "done", rows: 50, continued: true });
    expect(fakes.leads).toHaveLength(1);
    const next = fakes.leads[0]?.body as { after: string };
    expect(next).toMatchObject({ v: 1, kind: "statement.purge", asOf: NOW, after: ids[49] });
    expect((await all("SELECT id FROM statement_pdfs")).length).toBe(1);
    const second = await purge(NOW, next.after);
    expect(second).toMatchObject({ kind: "done", rows: 1, continued: false });
    expect(await all("SELECT id FROM statement_pdfs")).toEqual([]);
  });

  it("the scan uses the primary key and reads clients by it, never a table scan of documents; an unreadable message is logged", async () => {
    const plan = (
      await all<{ detail: string }>(
        "EXPLAIN QUERY PLAN SELECT s.id FROM statement_pdfs s WHERE s.id > ?1 AND (s.created_at < ?2 OR EXISTS (SELECT 1 FROM clients z WHERE z.id = s.client_id AND z.anonymised_at IS NOT NULL)) ORDER BY s.id LIMIT 51",
        "",
        1,
      )
    )
      .map((r) => r.detail)
      .join("\n");
    expect(plan).toMatch(/statement_pdfs/);
    expect(plan).not.toMatch(/SCAN documents/);
    expect(await processStatementPurge(makeEnv(), { v: 1, kind: "statement.purge" })).toEqual({
      kind: "invalid_message",
    });
    expect(logs.join("\n")).toContain("statement.purge_invalid_message");
  });

  it("the purge never touches the leads' or the documents' own objects: only keys of statement rows are deleted", async () => {
    const owner = await staff("owner");
    const client = await mkClient();
    await putObject("docs/tax_invoice/2026-27/9999-v1.pdf");
    await mkStatement(client, owner.id, { createdAt: NOW - 40 * DAY });
    await purge();
    expect(await exists("docs/tax_invoice/2026-27/9999-v1.pdf")).toBe(true);
  });
});
