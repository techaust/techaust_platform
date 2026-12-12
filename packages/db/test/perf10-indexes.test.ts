// perf-10 (NFR-2; ADM-DASH-01, ADM-REP-02, ADM-REP-07): the two partial indexes of 0090 and the reads that use them. `documents_export_open` with the two arms
// of `openExportArms` (the dashboard's export stage counts and next five, the realisation list's "open" page) and `documents_owed_client` (the ageing walk)
// give exactly what today's text gives (the reference twins), on every case the analyst's plan names, for a set of days and across keyset pages; they read
// what the plan says; and their rows read follow the open exports and the owing clients, never every export or client ever (measured with D1's own
// `meta.rows_read`). The rows written by an issue and a payment confirm are recorded with and without the indexes (not pinned). The two scale cases run first, each on a ledger of its own fixture alone (the ageing's runs before any export exists).
// All names and amounts are invented test data.
import { env } from "cloudflare:workers";
import { defaultFormat, sqlPrintfPattern, uuidv7 } from "@techaust/core";
import { describe, expect, it } from "vitest";
import { invoiceIssueStatements } from "../src/issue.ts";
import { allocationStatements, recomputeStatement, verifyPaymentStatement } from "../src/ledger.ts";
import { proofMissingSql, proofMissingWalkSql } from "../src/realisation.ts";
import {
  AGEING_PAGE_SQL,
  AGEING_PAGE_WALK_SQL,
  EXPORT_NEXT_FULL_SQL,
  EXPORT_NEXT_SQL,
  EXPORT_STAGE_COUNTS_GROUPED_SQL,
  EXPORT_STAGE_COUNTS_SQL,
  OWED_SQL,
  openExportArms,
  owedRow,
  REALISATION_OPEN_FULL_SQL,
  REALISATION_PAGE_SQL,
} from "../src/reports.ts";
import { paymentHasAdviceSql } from "../src/sql-rules.ts";
import { mkMember } from "./billing-helpers.ts";
import { all, first, run } from "./helpers.ts";
import {
  allocate,
  bulkCardPaidExports,
  bulkClients,
  bulkExports,
  bulkInvoices,
  proofAwaitedPayment,
  proofOnFile,
  rowsRead,
} from "./perf10-helpers.ts";
import { addDoc, computeFor, line, mkOwner, mkReportClient } from "./reports-helpers.ts";

const plan = async (sql: string, ...binds: unknown[]): Promise<string> =>
  (await all<{ detail: string }>(`EXPLAIN QUERY PLAN ${sql}`, ...binds)).map((r) => r.detail).join("\n");
const indexSql = async (name: string): Promise<string> =>
  (await first<{ sql: string }>("SELECT sql FROM sqlite_master WHERE type = 'index' AND name = ?1", name))
    ?.sql ?? "";

/** Days on and around the fixture's deadlines, before everything and after everything. */
const TODAYS = [
  "2020-01-01",
  "2025-07-01",
  "2026-03-15",
  "2026-06-02",
  "2026-09-15",
  "2026-12-13",
  "2027-06-01",
  "2028-02-01",
  "2035-01-01",
];

/** Every page of the realisation list's "open" view, through `sql` (keyset: the last row's issue date and id). */
async function openPages(sql: (after: boolean) => string): Promise<string[][]> {
  const pages: string[][] = [];
  let cursor: { issue_date: string; id: string } | null = null;
  for (let guard = 0; guard < 50; guard++) {
    const rows: { id: string; issue_date: string }[] = cursor
      ? await all(sql(true), cursor.issue_date, cursor.id)
      : await all(sql(false));
    const page = rows.slice(0, 50);
    pages.push(page.map((r) => JSON.stringify(r)));
    if (rows.length <= 50) return pages;
    const last = page.at(-1);
    cursor = last ? { issue_date: last.issue_date, id: last.id } : null;
  }
  throw new Error("the open pages never ended");
}

/** Every page of the ageing (`?1` today; keyset: the 50th client's id, as the route pages), each page's rows of its first 50 clients as JSON text. */
async function ageingPages(sql: (after: boolean) => string, today: string): Promise<string[][]> {
  const pages: string[][] = [];
  let cursor: string | null = null;
  for (let guard = 0; guard < 50; guard++) {
    const rows: { client_id: string }[] = cursor
      ? await all(sql(true), today, cursor)
      : await all(sql(false), today);
    const ids = [...new Set(rows.map((r) => r.client_id))];
    pages.push(rows.filter((r) => ids.indexOf(r.client_id) < 50).map((r) => JSON.stringify(r)));
    if (ids.length <= 50) return pages;
    cursor = ids[49] as string;
  }
  throw new Error("the ageing pages never ended");
}

/** The next-five statement with every row (its `LIMIT 5` lifted), for a fuller twin check. */
const unlimited = (sql: string): string => {
  expect(sql).toMatch(/ LIMIT 5$/);
  return sql.replace(/ LIMIT 5$/, " LIMIT -1");
};

/** Each new statement against its reference twin, on every day (and every keyset page). */
async function twins(): Promise<{ stages: number; next: number; open: number; ageing: number }> {
  let stages = 0;
  let next = 0;
  let ageing = 0;
  for (const today of TODAYS) {
    const counts = await all(EXPORT_STAGE_COUNTS_SQL, today);
    expect(counts, today).toEqual(
      [...(await all<{ stage: string }>(EXPORT_STAGE_COUNTS_GROUPED_SQL, today))].sort((a, b) =>
        a.stage.localeCompare(b.stage),
      ),
    );
    stages += counts.length;
    const n = await all(EXPORT_NEXT_SQL, today);
    expect(n, today).toEqual(await all(EXPORT_NEXT_FULL_SQL, today));
    // and every export in an alert stage, not only the first five (the same statements without their LIMIT)
    expect(await all(unlimited(EXPORT_NEXT_SQL), today), today).toEqual(
      await all(unlimited(EXPORT_NEXT_FULL_SQL), today),
    );
    next += n.length;
    const a = await ageingPages(AGEING_PAGE_SQL, today);
    expect(a, today).toEqual(await ageingPages(AGEING_PAGE_WALK_SQL, today));
    ageing += a.flat().length;
  }
  // F1: the allocation-driven proof test equals the walk of `payments_proof_awaited` it replaced, on every export
  const pm = await all<{ id: string; a: number; b: number }>(
    `SELECT d.id, ${proofMissingSql("d")} AS a, ${proofMissingWalkSql("d")} AS b FROM documents d WHERE d.type = 'export_invoice'`,
  );
  for (const r of pm) expect(r.a, r.id).toBe(r.b);
  const o = await openPages((after) => REALISATION_PAGE_SQL("open", after));
  expect(o).toEqual(await openPages(REALISATION_OPEN_FULL_SQL));
  return { stages, next, open: o.flat().length, ageing };
}

let n = 0;
/** One issued export of `clientId` (USD) on `issueDate`, by the reports helper (LUT unless said), with overrides on the row. */
const exportDoc = (clientId: string, issueDate: string, over: Record<string, unknown> = {}, igst = false) =>
  addDoc({
    clientId,
    currency: "USD",
    issueDate,
    lines: [line(1_000_00)],
    exportMode: igst ? "igst_paid" : "lut",
    number: 900 + ++n,
    dueDate: issueDate,
    over,
  });

describe("0090: the two partial indexes", () => {
  it("are installed as the schema writes them, and the ageing index's IN lists are `owedRow`'s (DEBIT_DOCS, OPEN_STATUSES)", async () => {
    const open = await indexSql("documents_export_open");
    expect(open).toContain("ON `documents` (`issue_date`,`id`)");
    expect(open).toContain(
      `"documents"."frozen_at" is not null and "documents"."type" = 'export_invoice' and "documents"."voided_at" is null and ("documents"."balance_minor" > 0 or "documents"."paid_minor" < "documents"."total_minor")`,
    );
    const owed = await indexSql("documents_owed_client");
    expect(owed).toContain("ON `documents` (`client_id`)");
    const lists = (sql: string) => [...sql.matchAll(/in \(([^)]*)\)/gi)].map((m) => m[1]);
    // the index's lists, in order, are the reader's (SQLite matches a partial index's IN term only when the lists are the same)
    expect(lists(owed)).toEqual(lists(owedRow("o")));
    expect(lists(owedRow("o"))).toEqual([
      "'tax_invoice', 'export_invoice', 'debit_note'",
      "'issued', 'partially_paid', 'partially_credited'",
    ]);
    // `OWED_SQL` (the dashboard's tile and the ageing totals) reads the same set
    expect(lists(OWED_SQL).sort()).toEqual(expect.arrayContaining(lists(owedRow("o")).sort()));
    expect(owed).toMatch(/"balance_minor" > 0 and "documents"\."voided_at" is null;?$/);
  });

  it("an empty ledger: every new statement and its twin give nothing", async () => {
    expect(await twins()).toEqual({ stages: 0, next: 0, open: 0, ageing: 0 });
  });
});
describe("rows read: the ageing follows the owing clients, never every client (D1's meta.rows_read)", () => {
  const TODAY = "2026-12-13";

  // runs on a ledger with only these clients and documents (the plan's fixture alone)
  it("ageing: 2,000 clients with 20 owing; 2,000 more idle clients change the page's rows read by at most 5", {
    timeout: 120_000,
  }, async () => {
    await bulkClients("ac", 2000, "INR");
    await bulkInvoices({
      prefix: "ap",
      count: 200,
      clientPrefix: "ac",
      firstClient: 1,
      due: "2026-05-01",
      owed: false,
    });
    await bulkInvoices({
      prefix: "ao",
      count: 20,
      clientPrefix: "ac",
      firstClient: 500,
      due: "2026-05-01",
      owed: true,
    });
    const a = await rowsRead(AGEING_PAGE_SQL(false), TODAY);
    const aTwin = await rowsRead(AGEING_PAGE_WALK_SQL(false), TODAY);
    await bulkClients("ad", 2000, "INR");
    const b = await rowsRead(AGEING_PAGE_SQL(false), TODAY);
    const bTwin = await rowsRead(AGEING_PAGE_WALK_SQL(false), TODAY);
    console.log(`perf-10 ageing: 2,000 clients ${a} (twin ${aTwin}); 4,000 clients ${b} (twin ${bTwin})`);
    expect(Math.abs(b - a), `${a} then ${b}`).toBeLessThanOrEqual(5);
    expect(bTwin - aTwin).toBeGreaterThanOrEqual(2000);
  });
});

describe("rows read: the export reads follow the open exports, never the export history (D1's meta.rows_read)", () => {
  const TODAY = "2026-12-13";

  it("export history: 1,000 settled exports (half LUT), 50 open, 5 proof-awaited; after, a second 1,000 settled changes nothing", {
    timeout: 120_000,
  }, async () => {
    await bulkClients("xc", 50, "USD");
    await bulkExports({
      prefix: "xs",
      count: 1000,
      clientPrefix: "xc",
      clients: 50,
      firstDay: "2025-04-01",
      settled: true,
      lut: "half",
    });
    await bulkExports({
      prefix: "xo",
      count: 50,
      clientPrefix: "xc",
      clients: 50,
      firstDay: "2026-06-01",
      settled: false,
      lut: "half",
    });
    await bulkExports({
      prefix: "xp",
      count: 5,
      clientPrefix: "xc",
      clients: 50,
      firstDay: "2025-06-01",
      settled: false,
      lut: "all",
    });
    for (let i = 1; i <= 5; i++) {
      const id = `xp${String(i).padStart(5, "0")}`;
      const d = await first<{ client_id: string; total_minor: number }>(
        "SELECT client_id, total_minor FROM documents WHERE id = ?1",
        id,
      );
      await proofAwaitedPayment(id, d?.client_id ?? "", d?.total_minor ?? 0);
    }
    const measure = async () => ({
      counts: await rowsRead(EXPORT_STAGE_COUNTS_SQL, TODAY),
      countsTwin: await rowsRead(EXPORT_STAGE_COUNTS_GROUPED_SQL, TODAY),
      next: await rowsRead(EXPORT_NEXT_SQL, TODAY),
      nextTwin: await rowsRead(EXPORT_NEXT_FULL_SQL, TODAY),
      open: await rowsRead(REALISATION_PAGE_SQL("open", false)),
      openTwin: await rowsRead(REALISATION_OPEN_FULL_SQL(false)),
    });
    const a = await measure();
    await bulkExports({
      prefix: "xt",
      count: 1000,
      clientPrefix: "xc",
      clients: 50,
      firstDay: "2025-04-01",
      settled: true,
      lut: "half",
    });
    const b = await measure();
    console.log(
      `perf-10 export history: 1,000 settled ${JSON.stringify(a)}; 2,000 settled ${JSON.stringify(b)}`,
    );
    // after: the same reads whatever the settled count (the plan's "independent of the settled count")
    expect(b.counts, JSON.stringify({ a, b })).toBe(a.counts);
    expect(b.next, JSON.stringify({ a, b })).toBe(a.next);
    expect(b.open, JSON.stringify({ a, b })).toBe(a.open);
    // before: the twins read every export ever issued (each 1,000 settled added about 1,000 rows or more)
    expect(b.countsTwin - a.countsTwin).toBeGreaterThanOrEqual(1000);
    expect(b.nextTwin - a.nextTwin).toBeGreaterThanOrEqual(1000);
    // and the new reads are a fraction of the twins' at 2,000 settled
    for (const k of ["counts", "next"] as const)
      expect(b[k], JSON.stringify(b)).toBeLessThan(b[`${k}Twin`] / 3);
    // the open page computes the full columns of up to 51 rows per arm (the plan's choice, so arm 1 stops at 51): below the twin, and flat
    expect(b.open, JSON.stringify(b)).toBeLessThan(b.openTwin);
  });

  it("F1: card payments proven by a remittance advice alone (they stay in `payments_proof_awaited`): each one added costs at most 4 rows a read", {
    timeout: 120_000,
  }, async () => {
    await bulkClients("fc", 30, "USD");
    // 300 settled LUT exports, each paid by its own Stripe payment with no proof file and an active advice; 5 more without an advice (unproven: arm 2)
    await bulkCardPaidExports({
      prefix: "fa",
      count: 300,
      clientPrefix: "fc",
      clients: 30,
      firstDay: "2025-04-01",
      advised: true,
    });
    await bulkCardPaidExports({
      prefix: "fu",
      count: 5,
      clientPrefix: "fc",
      clients: 30,
      firstDay: "2025-06-01",
      advised: false,
    });
    // the text before perf-10 (the walk of `payments_proof_awaited` per export; `documents_export_issued`) and part 1's (the walk, no advice test in arm 2)
    const walk = (sql: string) => {
      expect(sql).toContain(proofMissingSql("d"));
      return sql.replaceAll(proofMissingSql("d"), proofMissingWalkSql("d"));
    };
    const advisedArm = ` AND NOT ${paymentHasAdviceSql("rp")} AND pa.kind = 'allocate'`;
    const part1 = (sql: string) => {
      expect(sql).toContain(advisedArm);
      return walk(sql).replaceAll(advisedArm, " AND pa.kind = 'allocate'");
    };
    const measure = async () => ({
      counts: await rowsRead(EXPORT_STAGE_COUNTS_SQL, TODAY),
      next: await rowsRead(EXPORT_NEXT_SQL, TODAY),
      open: await rowsRead(REALISATION_PAGE_SQL("open", false)),
      countsPart1: await rowsRead(part1(EXPORT_STAGE_COUNTS_SQL), TODAY),
      nextPart1: await rowsRead(part1(EXPORT_NEXT_SQL), TODAY),
      openPart1: await rowsRead(part1(REALISATION_PAGE_SQL("open", false))),
      countsBefore: await rowsRead(walk(EXPORT_STAGE_COUNTS_GROUPED_SQL), TODAY),
      nextBefore: await rowsRead(walk(EXPORT_NEXT_FULL_SQL), TODAY),
      openBefore: await rowsRead(walk(REALISATION_OPEN_FULL_SQL(false))),
    });
    const a = await measure();
    // the same answers from all three texts
    expect(await all(EXPORT_STAGE_COUNTS_SQL, TODAY)).toEqual(
      await all(part1(EXPORT_STAGE_COUNTS_SQL), TODAY),
    );
    expect(await all(EXPORT_NEXT_SQL, TODAY)).toEqual(await all(walk(EXPORT_NEXT_FULL_SQL), TODAY));
    expect(await all(REALISATION_PAGE_SQL("open", false))).toEqual(
      await all(walk(REALISATION_OPEN_FULL_SQL(false))),
    );
    await bulkCardPaidExports({
      prefix: "fb",
      count: 300,
      clientPrefix: "fc",
      clients: 30,
      firstDay: "2025-04-01",
      advised: true,
    });
    const b = await measure();
    console.log(`perf-10 F1 advised card payments: 300 ${JSON.stringify(a)}; 600 ${JSON.stringify(b)}`);
    for (const k of ["counts", "next", "open"] as const)
      expect(b[k] - a[k], `${k}: ${JSON.stringify({ a, b })}`).toBeLessThanOrEqual(4 * 300);
  });
});

describe("the new reads equal today's text (the reference twins) on every case of the plan", () => {
  it("open, settled, proof-awaited, proven, released, credited short, reduced, voided, refunded after settlement, debit notes, paid-only clients", async () => {
    const owner = await mkMember("owner");
    const usd = await mkReportClient("USD");
    const usd2 = await mkReportClient("USD");
    const inr = await mkReportClient("INR");
    const paidOnly = await mkReportClient("INR");
    // 1. open exports, both routes, one a year back
    await exportDoc(usd, "2026-06-01");
    const igst = await exportDoc(usd, "2025-06-01", {}, true);
    // and the AD bank's extension of its FEMA period, so the next five's due date moves by it in both forms (the derived table must not be aliased `x`:
    // `femaDueSql` reads `realisation_extensions x`)
    await run(
      "INSERT INTO realisation_extensions (id, document_id, extended_to, bank_ref, recorded_by) VALUES (?1, ?2, '2026-09-30', 'BANK-X', ?3)",
      uuidv7(),
      igst.id,
      owner,
    );
    // 2. a settled LUT export with a proof-awaited card payment (arm 2): its GST stages run on its dates
    const awaited = await exportDoc(usd, "2025-06-01");
    await proofAwaitedPayment(awaited.id, usd, awaited.computed.totalMinor);
    // 3. the same with the proof on file: realised, in no arm's output
    const proven = await exportDoc(usd2, "2025-07-01");
    const provenPay = await proofAwaitedPayment(proven.id, usd2, proven.computed.totalMinor);
    await proofOnFile(provenPay);
    // 4. the same with the payment released: a credit note for the whole total leaves the card payment as excess, released back to credit; the payment then
    //    holds nothing on it (paid 0, short of the total: arm 1)
    const released = await exportDoc(usd2, "2025-08-01");
    const relTotal = released.computed.totalMinor;
    const relPay = await proofAwaitedPayment(released.id, usd2, relTotal);
    await run(
      "UPDATE documents SET credited_minor = ?2, status = 'credited' WHERE id = ?1",
      released.id,
      relTotal,
    );
    await allocate(relPay, released.id, relTotal, "release");
    await recomputeStatement(env.DB, { documentIds: [released.id] }, Date.now()).run();
    // 4b. a settled LUT export whose card payment has no proof file but a remittance advice linked: still in `payments_proof_awaited` (linking an advice sets
    //     no proof file), yet realised (the advice is its proof), so in no arm and no output (early check F1: arm 2 skips an advised payment)
    const advised = await exportDoc(usd2, "2025-08-15");
    const advPay = await proofAwaitedPayment(advised.id, usd2, advised.computed.totalMinor);
    const advice = uuidv7();
    await run(
      "INSERT INTO realisation_advices (id, provider, kind, advice_ref, issued_on, recorded_by) VALUES (?1, 'stripe', 'efira', 'R-1', '2025-09-02', ?2)",
      advice,
      owner,
    );
    await run(
      "INSERT INTO realisation_advice_payments (id, advice_id, payment_id, created_by) VALUES (?1, ?2, ?3, ?4)",
      uuidv7(),
      advice,
      advPay,
      owner,
    );
    // 4c. the same, then the advice link taken off by the Owner: the payment is unproven again, so the export comes back (arm 2, a GST stage)
    const unlinked = await exportDoc(usd2, "2025-08-20");
    const unlinkedPay = await proofAwaitedPayment(unlinked.id, usd2, unlinked.computed.totalMinor);
    const advice2 = uuidv7();
    await run(
      "INSERT INTO realisation_advices (id, provider, kind, advice_ref, issued_on, recorded_by) VALUES (?1, 'stripe', 'efira', 'R-2', '2025-09-03', ?2)",
      advice2,
      owner,
    );
    const link2 = uuidv7();
    await run(
      "INSERT INTO realisation_advice_payments (id, advice_id, payment_id, created_by) VALUES (?1, ?2, ?3, ?4)",
      link2,
      advice2,
      unlinkedPay,
      owner,
    );
    const unlinkedOpen = async () =>
      (await all<{ id: string }>(REALISATION_PAGE_SQL("open", false))).some((r) => r.id === unlinked.id);
    expect(await unlinkedOpen()).toBe(false);
    await run(
      "UPDATE realisation_advice_payments SET removed_by = ?2, removed_at = ?3, remove_reason = 'Linked to the wrong advice' WHERE id = ?1",
      link2,
      owner,
      Date.now(),
    );
    expect(await unlinkedOpen()).toBe(true);
    // 4d. one export paid half by an advised card payment and half by one without its proof: still unproven (arm 2)
    const both = await exportDoc(usd2, "2025-08-25");
    const half = Math.floor(both.computed.totalMinor / 2);
    const bothAdvised = await proofAwaitedPayment(both.id, usd2, half);
    // (one open checkout per document: the first one ends before the second starts)
    await run(
      "UPDATE checkout_sessions SET status = 'failed' WHERE document_id = ?1 AND status = 'creating'",
      both.id,
    );
    await proofAwaitedPayment(both.id, usd2, both.computed.totalMinor - half);
    await run(
      "INSERT INTO realisation_advice_payments (id, advice_id, payment_id, created_by) VALUES (?1, ?2, ?3, ?4)",
      uuidv7(),
      advice,
      bothAdvised,
      owner,
    );
    // 5. a credited export short of its total (paid 60 %, credited 40 %): nothing outstanding, paid short (arm 1, reduction pending); an LUT one with an unproven
    //    card payment shows its GST stage instead
    const t = computeFor({
      clientId: usd,
      currency: "USD",
      issueDate: "x",
      lines: [line(1_000_00)],
      exportMode: "lut",
    }).totalMinor;
    const short = await exportDoc(usd, "2025-09-01", {
      status: "partially_credited",
      paid_minor: Math.floor(t * 0.6),
      credited_minor: t - Math.floor(t * 0.6),
      balance_minor: 0,
    });
    // 6. the same short export with a Reg. 6 reduction of the rest: realised
    const reduced = await exportDoc(usd, "2025-10-01", {
      status: "partially_credited",
      paid_minor: Math.floor(t * 0.6),
      credited_minor: t - Math.floor(t * 0.6),
      balance_minor: 0,
    });
    await run(
      "INSERT INTO realisation_reductions (id, document_id, currency, amount_minor, approved_on, bank_ref, recorded_by) VALUES (?1, ?2, 'USD', ?3, '2026-11-03', 'ADB/REG6/1', ?4)",
      uuidv7(),
      reduced.id,
      t - Math.floor(t * 0.6),
      owner,
    );
    // 7. a voided export (in no read)
    await exportDoc(usd, "2026-01-05", { status: "void", voided_at: 5, void_reason: "x" });
    // 8. an export settled by bank transfer, then refunded in part after settlement (RA-40: a credit note first, then the excess released to credit and paid back):
    //    nothing outstanding, paid short of the total (arm 1)
    const refunded = await exportDoc(usd2, "2025-11-01");
    const bank = uuidv7();
    await run(
      `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, received_on, mode, reference_norm, recorded_by, recorded_at, verified_by, verified_at)
       VALUES (?1, ?2, 'payment', 'manual', 'confirmed', 'USD', ?3, '2025-11-20', 'swift', 'SWIFT1', ?4, 1000, ?4, 1000)`,
      bank,
      usd2,
      refunded.computed.totalMinor,
      owner,
    );
    await allocate(bank, refunded.id, refunded.computed.totalMinor);
    await recomputeStatement(env.DB, { documentIds: [refunded.id] }, Date.now()).run();
    await run(
      "UPDATE documents SET credited_minor = ?2, status = 'partially_credited' WHERE id = ?1",
      refunded.id,
      10_00,
    );
    await allocate(bank, refunded.id, 10_00, "release");
    await recomputeStatement(env.DB, { documentIds: [refunded.id] }, Date.now()).run();
    // 9. INR: an open invoice, a debit note on it (open), a part-paid one; a client with only paid documents (in no ageing page)
    const inv = await addDoc({ clientId: inr, issueDate: "2026-04-10", dueDate: "2026-05-10" });
    await addDoc({
      type: "debit_note",
      clientId: inr,
      issueDate: "2026-05-01",
      parentId: inv.id,
      dueDate: "2026-12-01",
    });
    await addDoc({
      clientId: inr,
      issueDate: "2026-06-10",
      dueDate: "2027-01-10",
      status: "partially_paid",
      over: { paid_minor: 100_00 },
      balance: 50_00,
    });
    await addDoc({ clientId: paidOnly, issueDate: "2026-04-10", status: "paid", balance: 0 });

    // the facts the cases are about
    const stageOf = async (id: string, today: string) =>
      (await all<{ id: string; stage: string }>(unlimited(EXPORT_NEXT_FULL_SQL), today)).find(
        (r) => r.id === id,
      )?.stage;
    const openIds = async () =>
      (await all<{ id: string }>(REALISATION_PAGE_SQL("open", false))).map((r) => r.id);
    const ids = await openIds();
    expect(ids).toEqual(expect.arrayContaining([awaited.id, released.id, short.id, refunded.id]));
    for (const gone of [proven.id, reduced.id, advised.id]) expect(ids).not.toContain(gone);
    expect(ids).toEqual(expect.arrayContaining([unlinked.id, both.id]));
    expect(await stageOf(awaited.id, "2026-08-01")).toMatch(/^gst_/);
    // the extension: FEMA due 2026-03-01 by the standard date, 2026-09-30 by the bank's letter (the new statement reads the extension of its own row)
    const igstNext = (await all<{ id: string; due: string }>(unlimited(EXPORT_NEXT_SQL), "2026-09-15")).find(
      (r) => r.id === igst.id,
    );
    expect(igstNext?.due).toBe("2026-09-30");
    // the proof-awaited settled LUT export is in arm 2 only; the released one and the short ones in arm 1 only
    const armOf = async (id: string) =>
      (
        await all<{ arm: number }>(
          `SELECT arm FROM (${openExportArms((from, where) => `SELECT d.id, ${from.includes("documents_export_open") ? 1 : 2} AS arm FROM ${from} WHERE ${where}`)}) WHERE id = ?1`,
          id,
        )
      ).map((r) => r.arm);
    expect(await armOf(awaited.id)).toEqual([2]);
    for (const id of [released.id, short.id, reduced.id, refunded.id])
      expect(await armOf(id), id).toEqual([1]);
    expect(await armOf(proven.id)).toEqual([]);
    expect(await armOf(advised.id)).toEqual([]);
    expect(await armOf(unlinked.id)).toEqual([2]);
    expect(await armOf(both.id)).toEqual([2]);
    expect(await stageOf(both.id, "2026-09-15")).toMatch(/^gst_/);
    const r = await twins();
    expect(r.stages).toBeGreaterThan(0);
    expect(r.next).toBeGreaterThan(0);
    expect(r.open).toBeGreaterThanOrEqual(4);
    expect(r.ageing).toBeGreaterThan(0);
  });

  it("across keyset pages: 120 open exports and 60 owing clients, with proof-awaited exports between them", {
    timeout: 60_000,
  }, async () => {
    await bulkClients("kx", 7, "USD");
    await bulkExports({
      prefix: "kxo",
      count: 120,
      clientPrefix: "kx",
      clients: 7,
      firstDay: "2025-05-01",
      settled: false,
      lut: "half",
    });
    await bulkExports({
      prefix: "kxs",
      count: 40,
      clientPrefix: "kx",
      clients: 7,
      firstDay: "2025-05-01",
      settled: true,
      lut: "half",
    });
    // proof-awaited settled LUT exports on days inside the open ones' range (so arm 2 rows land on the first, second and third page)
    for (const [i, day] of ["2025-05-10", "2025-06-29", "2025-08-18"].entries()) {
      await bulkExports({
        prefix: `kxp${i}`,
        count: 1,
        clientPrefix: "kx",
        clients: 7,
        firstDay: day,
        settled: false,
        lut: "all",
      });
      const id = `kxp${i}00001`;
      const d = await first<{ client_id: string; total_minor: number }>(
        "SELECT client_id, total_minor FROM documents WHERE id = ?1",
        id,
      );
      await proofAwaitedPayment(id, d?.client_id ?? "", d?.total_minor ?? 0);
    }
    await bulkClients("ka", 90, "INR");
    await bulkInvoices({
      prefix: "kao",
      count: 60,
      clientPrefix: "ka",
      firstClient: 20,
      due: "2026-05-01",
      owed: true,
    });
    await bulkInvoices({
      prefix: "kap",
      count: 19,
      clientPrefix: "ka",
      firstClient: 1,
      due: "2026-05-01",
      owed: false,
    });
    const r = await twins();
    expect(r.open).toBeGreaterThan(120);
    expect((await openPages((after) => REALISATION_PAGE_SQL("open", after))).length).toBeGreaterThanOrEqual(
      3,
    );
    expect((await ageingPages(AGEING_PAGE_SQL, "2026-12-13")).length).toBeGreaterThanOrEqual(2);
  });
});
describe("how the new reads read (EXPLAIN QUERY PLAN)", () => {
  const TODAY = "2026-12-13";

  it("the export reads: arm 1 walks `documents_export_open`, arm 2 seeks documents by id from `payments_proof_awaited`; each arm reads documents once, no GROUP BY", async () => {
    for (const [name, sql, binds] of [
      ["counts", EXPORT_STAGE_COUNTS_SQL, [TODAY]],
      ["next", EXPORT_NEXT_SQL, [TODAY]],
      ["open", REALISATION_PAGE_SQL("open", false), []],
      ["open, next page", REALISATION_PAGE_SQL("open", true), ["2026-01-01", "x"]],
    ] as const) {
      const p = await plan(sql, ...binds);
      expect(p, `${name}\n${p}`).toMatch(/(SCAN|SEARCH) d USING INDEX documents_export_open\b/);
      expect(p, `${name}\n${p}`).toMatch(/SEARCH d USING INDEX sqlite_autoindex_documents_1 \(id=\?\)/);
      expect(p, `${name}\n${p}`).toMatch(/SCAN rp USING INDEX payments_proof_awaited/);
      expect(p, `${name}\n${p}`).toMatch(
        /SEARCH pa USING INDEX payment_allocations_payment \(payment_id=\?\)/,
      );
      expect(p, `${name}\n${p}`).not.toContain("documents_export_issued");
      // (the register columns' rates group each document's own lines; the stage readers have no GROUP BY at all)
      if (name === "counts" || name === "next") expect(p, `${name}\n${p}`).not.toContain("GROUP BY");
      // documents `d` read in exactly two places: one per arm
      expect(p.match(/\bd USING (?:COVERING )?INDEX/g)?.length, `${name}\n${p}`).toBe(2);
      expect(p, `${name}\n${p}`).not.toMatch(/SCAN (documents|d)\b(?! USING)/);
    }
    // the stage is worked out once per export: the counts' subquery is not flattened into the aggregate, and it seeks the extensions no more than the twin
    const st = await plan(EXPORT_STAGE_COUNTS_SQL, TODAY);
    expect(st, st).toMatch(/(CO-ROUTINE|MATERIALIZE) sg\b/);
    const ext = (p: string) => p.match(/realisation_extensions/g)?.length ?? 0;
    expect(ext(st), st).toBeLessThanOrEqual(2 * ext(await plan(EXPORT_STAGE_COUNTS_GROUPED_SQL, TODAY)));
    const nx = await plan(EXPORT_NEXT_SQL, TODAY);
    expect(nx, nx).toMatch(/(CO-ROUTINE|MATERIALIZE) nx\b/);
    expect(nx, nx).toMatch(/SEARCH c USING INDEX sqlite_autoindex_clients_1 \(id=\?\)/);
  });

  it("F1: the proof test of an export seeks its own allocations, then each payment by its key; no walk of the payments in a correlated subquery", async () => {
    const p = await plan(`SELECT d.id, ${proofMissingSql("d")} AS m FROM documents d WHERE d.id = ?1`, "x");
    expect(p, p).toMatch(
      /SEARCH pma USING (?:COVERING )?INDEX payment_allocations_document \(document_id=\?\)/,
    );
    expect(p, p).toMatch(/SEARCH rp USING INDEX sqlite_autoindex_payments_1 \(id=\?\)/);
    expect(p, p).not.toMatch(/SCAN rp\b/);
    // and in every export read, the only walk of `payments_proof_awaited` is arm 2's, outside any correlated subquery
    for (const [sql, binds] of [
      [EXPORT_STAGE_COUNTS_SQL, [TODAY]],
      [EXPORT_NEXT_SQL, [TODAY]],
      [REALISATION_PAGE_SQL("open", false), []],
    ] as const) {
      const q = await plan(sql, ...binds);
      const lines = q.split("\n");
      lines.forEach((l, i) => {
        if (/SCAN rp\b/.test(l)) expect(lines[i - 1], q).toBe("CO-ROUTINE pd");
      });
      expect(q, q).toMatch(
        /SEARCH pma USING (?:COVERING )?INDEX payment_allocations_document \(document_id=\?\)/,
      );
    }
  });

  it("the ageing walk: `documents_owed_client` gives the page's clients, each read from `clients` by its key; no client is scanned", async () => {
    for (const [sql, binds] of [
      [AGEING_PAGE_SQL(false), [TODAY]],
      [AGEING_PAGE_SQL(true), [TODAY, "x"]],
    ] as const) {
      const p = await plan(sql, ...binds);
      expect(p, p).toMatch(/(SCAN|SEARCH) o USING (COVERING )?INDEX documents_owed_client\b/);
      expect(p, p).toMatch(/SEARCH c USING INDEX sqlite_autoindex_clients_1 \(id=\?\)/);
      expect(p, p).not.toMatch(/SCAN c\b/);
    }
    expect(await plan(AGEING_PAGE_SQL(true), TODAY, "x")).toMatch(/documents_owed_client \(client_id>\?\)/);
  });
});
// ---- rows written (recorded, not pinned) ------------------------------------------------------------------------------------------------------------------

const PATTERNS = {
  invoice: sqlPrintfPattern(defaultFormat("invoice")),
  export: sqlPrintfPattern(defaultFormat("export")),
};

/** A draft ready to issue (tax invoice of an INR client, or an export of a USD one). */
async function draftFor(kind: "invoice" | "export") {
  const clientId =
    kind === "export"
      ? await mkReportClient("USD", { updated_at: 5_000 })
      : await mkReportClient("INR", { updated_at: 5_000 });
  const docId = uuidv7();
  await run(
    `INSERT INTO documents (id, type, status, client_id, currency, total_minor, taxable_minor, supply_type, place_of_supply_code, export_mode, fx_rate_micros, fx_date, fx_source, content_sha256, updated_at)
     VALUES (?1, ?2, 'draft', ?3, ?4, 118000, 100000, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 7000)`,
    docId,
    kind === "export" ? "export_invoice" : "tax_invoice",
    clientId,
    kind === "export" ? "USD" : "INR",
    kind === "export" ? "export_lut" : "intra",
    kind === "export" ? "96" : "19",
    kind === "export" ? "lut" : null,
    kind === "export" ? 83_123_400 : null,
    kind === "export" ? "2026-10-27" : null,
    kind === "export" ? "FBIL" : null,
    "h".repeat(64),
  );
  return { clientId, docId };
}

/** Issue the draft through the real batch; the rows written by the whole batch. */
async function issueWritten(
  kind: "invoice" | "export",
  fy: string,
): Promise<{ written: number; docId: string; clientId: string }> {
  const { clientId, docId } = await draftFor(kind);
  const { ownerId, sessionId } = await mkOwner();
  const s = invoiceIssueStatements(env.DB, {
    documentId: docId,
    type: kind === "export" ? "export_invoice" : "tax_invoice",
    series: kind,
    fy,
    pattern: PATTERNS[kind].pattern,
    argOrder: PATTERNS[kind].argOrder,
    maxNumber: 9999,
    now: Date.now(),
    issueDate: "2026-10-28",
    dueDate: "2026-11-04",
    recipient: { legalName: "L", country: kind === "export" ? "US" : "IN" },
    issuer: {
      company: {
        tradeName: "T",
        legalName: "L",
        address: "A",
        gstin: null,
        stateCode: "19",
        logo: "logo-primary-color.svg",
      },
      bank: { inr: null },
      signature: null,
      reverseChargeText: "Tax payable on reverse charge: No",
      sender: { staffId: ownerId, name: "N", email: "billing@example.com" },
    },
    computedJson: "{}",
    snapshotSha256: "s".repeat(64),
    issuedBy: ownerId,
    termsVersionId: null,
    expected: {
      updatedAt: 7_000,
      contentSha256: "h".repeat(64),
      numberingVersion: null,
      companyVersion: null,
      taxVersion: null,
      paymentTermsVersion: null,
      bankStamp: null,
      clientUpdatedAt: 5_000,
      contact: null,
    },
    authority: { kind: "owner", sessionId },
    bell: { clientName: "Test Co", linkPrefix: "/invoices/" },
  } as Parameters<typeof invoiceIssueStatements>[1]);
  const res = await env.DB.batch([...s.main, ...s.postAudit]);
  const issued = await first<{ status: string }>("SELECT status FROM documents WHERE id = ?1", docId);
  expect(issued?.status).toBe("issued");
  return { written: res.reduce((x, r) => x + (r.meta.rows_written ?? 0), 0), docId, clientId };
}

/** A pending bank payment for the whole of `docId`, confirmed by the Owner with its allocation and the recompute (the decision batch's money part). */
async function confirmWritten(docId: string, clientId: string, currency: "INR" | "USD"): Promise<number> {
  const { ownerId, sessionId } = await mkOwner();
  const paymentId = uuidv7();
  const total =
    (await first<{ t: number }>("SELECT total_minor AS t FROM documents WHERE id = ?1", docId))?.t ?? 0;
  await run(
    `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, received_on, mode, reference_norm, recorded_by, recorded_at)
     VALUES (?1, ?2, 'payment', 'manual', 'pending_verification', ?3, ?4, '2026-11-01', 'neft', ?5, ?6, 1000)`,
    paymentId,
    clientId,
    currency,
    total,
    `UTR${paymentId.slice(-10)}`,
    ownerId,
  );
  const now = Date.now();
  const res = await env.DB.batch([
    verifyPaymentStatement(env.DB, {
      paymentId,
      decision: "confirmed",
      now,
      sessionId,
      note: null,
      expectedRecordedAt: 1000,
    }),
    ...allocationStatements(
      env.DB,
      [{ id: uuidv7(), paymentId, documentId: docId, amountMinor: total, kind: "allocate" }],
      ownerId,
      now,
    ),
    recomputeStatement(env.DB, { paymentIds: [paymentId] }, now),
  ]);
  expect(
    (await first<{ balance_minor: number }>("SELECT balance_minor FROM documents WHERE id = ?1", docId))
      ?.balance_minor,
  ).toBe(0);
  return res.reduce((x, r) => x + (r.meta.rows_written ?? 0), 0);
}

describe("rows written by an issue and a payment confirm, with and without the two indexes (recorded, not pinned)", () => {
  it("measures each, drops the indexes, measures again, and puts them back", {
    timeout: 60_000,
  }, async () => {
    const measure = async (fy: string) => {
      const inv = await issueWritten("invoice", fy);
      const exp = await issueWritten("export", fy);
      return {
        invoiceIssue: inv.written,
        exportIssue: exp.written,
        exportConfirm: await confirmWritten(exp.docId, exp.clientId, "USD"),
        invoiceConfirm: await confirmWritten(inv.docId, inv.clientId, "INR"),
      };
    };
    const after = await measure("9001");
    const ddl = [await indexSql("documents_export_open"), await indexSql("documents_owed_client")];
    await run("DROP INDEX documents_export_open");
    await run("DROP INDEX documents_owed_client");
    let before: Awaited<ReturnType<typeof measure>>;
    try {
      before = await measure("9002");
    } finally {
      for (const sql of ddl) await run(sql);
    }
    console.log(
      `perf-10 rows written: with the indexes ${JSON.stringify(after)}; without ${JSON.stringify(before)}`,
    );
    expect(await indexSql("documents_export_open")).toBe(ddl[0]);
    // an index row costs a write: never fewer with the indexes
    for (const k of Object.keys(after) as (keyof typeof after)[])
      expect(after[k]).toBeGreaterThanOrEqual(before[k]);
  });
});
