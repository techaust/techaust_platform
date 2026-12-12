// perf-10 (NFR-2, ADM-LEAD-01; lead's decision 1, 2026-12-13): GET /leads/board keeps its whole count of the live leads by stage. It reads every lead once
// through the covering `leads_stage_activity` (no temporary b-tree), then the first 26 of each stage by the same index; live leads are bounded by the 12-month
// `lead.purge` plus converted leads. Measured with D1's own `meta.rows_read` at 1,000 leads and pinned, so a lost index or a b-tree that comes back fails here.
// Invented test data only.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { call, sessionFor, withDb } from "./test-helpers.ts";

const COUNTS_SQL = "SELECT stage, count(*) AS n FROM leads GROUP BY stage";
const LEADS = 1_000;

/** A DB that records `meta.rows_read` of every statement of every batch (the board is one batch). */
function reading() {
  const reads: { sql: string; rows: number }[] = [];
  const db = {
    prepare: (q: string) => env.DB.prepare(q),
    batch: async (stmts: D1PreparedStatement[]) => {
      const r = await env.DB.batch(stmts);
      r.forEach((x, i) => {
        const sql = Reflect.get(stmts[i] as object, "statement");
        reads.push({ sql: typeof sql === "string" ? sql : "", rows: x.meta.rows_read ?? 0 });
      });
      return r;
    },
  } as unknown as D1Database;
  return { db, reads };
}

describe("GET /leads/board at 1,000 leads: rows read (perf-10 decision 1)", () => {
  it("the counts read each lead once through the covering index; the whole board stays within its pin", async () => {
    await env.DB.prepare(
      `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${LEADS})
       INSERT INTO leads (id, ref, source, contact_name, contact_email, stage, lost_reason, created_at, last_activity_at)
       SELECT 'bld' || printf('%05d', i), 'L-B' || i, 'manual', 'N', 'b' || i || '@example.test',
         CASE i % 5 WHEN 0 THEN 'new' WHEN 1 THEN 'qualified' WHEN 2 THEN 'proposal_sent' WHEN 3 THEN 'won' ELSE 'lost' END,
         CASE WHEN i % 5 = 4 THEN 'price' END, 1000 + i, 2000 + i FROM n`,
    ).run();
    expect(await env.DB.prepare("SELECT count(*) AS n FROM leads").first()).toEqual({ n: LEADS });

    const plan = (await env.DB.prepare(`EXPLAIN QUERY PLAN ${COUNTS_SQL}`).all<{ detail: string }>()).results
      .map((r) => r.detail)
      .join("\n");
    expect(plan, plan).toMatch(/SCAN leads USING COVERING INDEX leads_stage_activity/);
    expect(plan, plan).not.toContain("TEMP B-TREE");

    const s = await sessionFor("sales");
    const { db, reads } = reading();
    const res = await call("/leads/board", { cookie: s.cookie }, withDb(db));
    expect(res.status, await res.clone().text()).toBe(200);
    const board = (await res.json()) as { stages: { stage: string; count: number; leads: unknown[] }[] };
    expect(board.stages.reduce((a, x) => a + x.count, 0)).toBe(LEADS);

    const counts = reads.find((r) => r.sql === COUNTS_SQL);
    const total = reads.reduce((a, r) => a + r.rows, 0);
    console.log(
      `perf-10 leads board at ${LEADS} leads: counts ${counts?.rows}, whole board ${total} (${reads.length} statements)`,
    );
    // the counts: one index entry a lead (measured 1,000 at 1,000 leads)
    expect(counts?.rows, JSON.stringify(reads)).toBe(LEADS);
    // the board: the counts plus the first 26 of each of the five stages (measured 1,130 at 1,000 leads)
    expect(total, JSON.stringify(reads)).toBeLessThanOrEqual(LEADS + 5 * 26);
  });
});
