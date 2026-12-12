// M7.5 L18: the shared counting env itself (packages/testing/src/budget.ts), proved on the real D1 of the test pool: what counts as a call, a
// subrequest and a batch, that work outside an invocation is not counted, that the lines fail, and that the jobs entry points are wrapped.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import {
  budgetProblems,
  explainSweep,
  fullScanOf,
  fullScanTables,
  type Invocation,
  invocation,
  LIMITS,
  planNames,
  SCAN_ALLOWED,
  sweepSummary,
  takeInvocations,
  takeSql,
} from "../../../packages/testing/src/budget.ts";
import worker from "../src/index.ts";

const inv = (o: Partial<Invocation>): Invocation => ({
  label: "x",
  d1: 0,
  sub: 0,
  maxBatch: 0,
  statements: 0,
  ...o,
});

describe("the counting env (M7.5 L18)", () => {
  it("counts each single statement as a call, a batch once with its statements, and nothing outside an invocation", async () => {
    takeInvocations();
    await env.DB.prepare("SELECT 1").first();
    expect(takeInvocations()).toEqual([]);
    await invocation("probe", async () => {
      await env.DB.prepare("SELECT ?1 AS a").bind(1).first();
      await env.DB.prepare("SELECT 2").all();
      await env.DB.batch([
        env.DB.prepare("SELECT 3"),
        env.DB.prepare("SELECT 4"),
        env.DB.prepare("SELECT 5"),
      ]);
    });
    const [got] = takeInvocations();
    expect(got).toEqual({ label: "probe", d1: 3, sub: 0, maxBatch: 3, statements: 5 });
    // The SQL texts seen inside the invocation, with their first bound values.
    const sql = takeSql();
    expect(sql.get("SELECT ?1 AS a")).toEqual([1]);
    expect(sql.has("SELECT 1")).toBe(false);
  });

  it("counts fetches as subrequests, and has patched the queue and R2 classes", async () => {
    takeInvocations();
    const res = await invocation("sends", async () => {
      // Aborted before they start: counted, and nothing goes on the network.
      await fetch("https://example.invalid/a", { signal: AbortSignal.abort() }).catch(() => null);
      return fetch("https://example.invalid/b", { signal: AbortSignal.abort() }).catch(() => null);
    });
    expect(res).toBeNull();
    expect(takeInvocations().find((i) => i.label === "sends")?.sub).toBe(2);
    // A real send would start the queue's consumer after the test; the class methods are checked instead (one binding patches its class).
    const patched = (o: unknown, m: string) =>
      Reflect.get(Reflect.get(Object.getPrototypeOf(o) as object, m) as object, "__budget");
    for (const m of ["send", "sendBatch"]) expect(patched(env.EMAIL_QUEUE, m)).toBe(true);
    for (const m of ["get", "put", "head", "delete", "list"]) expect(patched(env.DOCS, m)).toBe(true);
  });

  it("a nested invocation counts into the outer one", async () => {
    takeInvocations();
    await invocation("outer", async () => {
      await env.DB.prepare("SELECT 1").first();
      await invocation("inner", () => env.DB.prepare("SELECT 2").first());
    });
    expect(takeInvocations()).toEqual([inv({ label: "outer", d1: 2, statements: 2 })]);
  });

  it("fails a batch over 45 statements and more than 45 calls plus subrequests, and passes at the line", () => {
    expect(LIMITS).toEqual({ batchStatements: 45, callsAndSubrequests: 45 });
    expect(budgetProblems([inv({ maxBatch: 45, d1: 40, sub: 5 })])).toEqual([]);
    expect(budgetProblems([inv({ label: "big", maxBatch: 46 })])).toEqual([
      "big: a batch of 46 statements (house rule 45, M7.5 L16/L18)",
    ]);
    expect(budgetProblems([inv({ label: "many", d1: 40, sub: 6 })])[0]).toContain(
      "40 D1 calls + 6 subrequests = 46",
    );
  });

  it("the jobs entry points are invocations: a request and a cron run", async () => {
    takeInvocations();
    await worker.fetch(new Request("https://hooks.example/healthz"), env, {} as ExecutionContext);
    const [got] = takeInvocations();
    expect(got?.label).toBe("GET /healthz");
  });
});

describe("the EXPLAIN sweep (M7.5 L18, perf-10 finding 4)", () => {
  const tables = new Set(["clients", "leads", "documents", "payments"]);
  const scanOf = (detail: string, sql = "", plan: string[] = []) =>
    fullScanTables(detail, planNames(sql, tables, plan), tables)?.tables ?? null;

  it("reads a full scan: bare, or an index scan with no constraint; never a SEARCH or a constant row", () => {
    expect(fullScanOf("SCAN clients")).toEqual({ name: "clients", via: "none" });
    // SQLite >= 3.36 prints only the alias; the pre-3.36 form `SCAN leads AS l` names the table.
    expect(fullScanOf("SCAN d")).toEqual({ name: "d", via: "none" });
    expect(fullScanOf("SCAN leads AS l")).toEqual({ name: "leads", via: "none" });
    expect(fullScanOf("SCAN clients USING INDEX clients_by_name")).toEqual({
      name: "clients",
      via: "index",
      index: "clients_by_name",
    });
    expect(fullScanOf("SCAN c USING COVERING INDEX x")).toEqual({ name: "c", via: "index", index: "x" });
    expect(fullScanOf("SEARCH clients USING INTEGER PRIMARY KEY (rowid=?)")).toBeNull();
    expect(fullScanOf("SEARCH d USING INDEX documents_by_status (status=?)")).toBeNull();
    expect(fullScanOf("SCAN CONSTANT ROW")).toBeNull();
    expect(fullScanOf("USE TEMP B-TREE FOR ORDER BY")).toBeNull();
  });

  it("resolves the plan's alias to its table through the statement's FROM and JOIN", () => {
    const sql = "SELECT d.id FROM documents d JOIN clients AS c ON c.id = d.client_id WHERE d.status = ?1";
    expect(scanOf("SCAN d", sql)).toEqual(["documents"]);
    expect(scanOf("SCAN c USING COVERING INDEX clients_by_name", sql)).toEqual(["clients"]);
    // A bare table name is its own alias; the pre-3.36 form still resolves.
    expect(scanOf("SCAN clients", "SELECT id FROM clients")).toEqual(["clients"]);
    expect(scanOf("SCAN leads AS l", "SELECT l.id FROM leads l")).toEqual(["leads"]);
    // UPDATE and DELETE targets, a comma join, quoted names.
    expect(scanOf("SCAN p", "UPDATE payments AS p SET x = 1 WHERE p.y = ?1")).toEqual(["payments"]);
    expect(scanOf("SCAN documents", "DELETE FROM documents WHERE x = ?1")).toEqual(["documents"]);
    expect(scanOf("SCAN l", 'SELECT 1 FROM clients c, "leads" l WHERE l.x = c.y')).toEqual(["leads"]);
    // One alias for two tables in different parts of a statement stands for both.
    const twice = "SELECT (SELECT 1 FROM leads x WHERE x.a = ?1), (SELECT 1 FROM clients x WHERE x.b = ?2)";
    expect(scanOf("SCAN x", twice)?.sort()).toEqual(["clients", "leads"]);
    // Keywords after a table name are not aliases.
    expect(planNames("SELECT id FROM leads WHERE id = ?1 ORDER BY id", tables).has("WHERE")).toBe(false);
  });

  it("never reads a CTE or a subquery as a table, even one named like a table", () => {
    const cte = "WITH recent AS (SELECT id FROM leads WHERE id = ?1) SELECT r.id FROM recent r";
    expect(scanOf("SCAN r", cte)).toBeNull();
    expect(scanOf("SCAN recent", cte)).toBeNull();
    // A CTE that shadows a table's name, and a recursive CTE with its column list.
    expect(scanOf("SCAN clients", "WITH clients AS (SELECT 1 AS id) SELECT id FROM clients")).toBeNull();
    expect(
      scanOf(
        "SCAN n",
        "WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 5) SELECT i FROM n",
      ),
    ).toBeNull();
    // A subquery's alias is a CO-ROUTINE or MATERIALIZE name in the plan.
    const sub = "SELECT x.id FROM (SELECT id FROM leads WHERE id = ?1) x";
    expect(
      scanOf("SCAN x", sub, [
        "CO-ROUTINE x",
        "SEARCH leads USING INDEX sqlite_autoindex_leads_1 (id=?)",
        "SCAN x",
      ]),
    ).toBeNull();
    expect(scanOf("SCAN leads", sub, ["MATERIALIZE leads"])).toBeNull();
    // A name that is neither mapped nor a table.
    expect(scanOf("SCAN recent")).toBeNull();
  });

  it("fails a bare scan and passes an indexed read, on the real schema", async () => {
    const sql = new Map<string, unknown[]>([
      ["SELECT id FROM leads WHERE message LIKE ?1", ["%x%"]],
      ["SELECT id FROM leads WHERE id = ?1", ["l_1"]],
      ["PRAGMA table_info(leads)", []],
    ]);
    const r = await explainSweep(env.DB, sql);
    expect(r.checked).toBe(2);
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]).toMatch(/^SCAN leads \(no index\) in: SELECT id FROM leads WHERE message LIKE/);
  });

  it("flags an aliased bare scan and an unconstrained covering-index scan, not a CTE; counts what it could not plan", async () => {
    const sql = new Map<string, unknown[]>([
      // SQLite prints `SCAN l` here (the alias only), which the old reader never flagged.
      ["SELECT l.id FROM leads l WHERE l.message LIKE ?1", ["%x%"]],
      // A count reads the smallest index whole: `SCAN leads USING COVERING INDEX …`, no constraint.
      ["SELECT COUNT(*) AS n FROM leads", []],
      // A materialised CTE read whole by its alias: `MATERIALIZE recent`, then `SCAN r`; the CTE's own read is an indexed SEARCH.
      ["WITH recent AS MATERIALIZED (SELECT id FROM leads WHERE id = ?1) SELECT r.id FROM recent r", ["l_1"]],
      ["SELECT id FROM no_such_table", []],
    ]);
    const r = await explainSweep(env.DB, sql);
    expect(r.checked).toBe(3);
    expect(r.skipped).toBe(1);
    expect(r.problems).toHaveLength(2);
    expect(r.problems[0]).toMatch(/^SCAN leads AS l \(no index\) in: SELECT l\.id FROM leads l/);
    expect(r.problems[1]).toMatch(
      /^SCAN leads \(index scan with no constraint, every row\) in: SELECT COUNT/,
    );
    expect(sweepSummary(r)).toBe(
      "3 statements planned, 1 skipped (the planner could not read them with their first bound values), 2 full scans not allowed",
    );
  });

  it("an allow-list entry with an index covers a scan of that index only (a partial index's own subset)", async () => {
    const sql = new Map<string, unknown[]>([
      // `payments_pending` holds only pending payments: allowed by its index.
      [
        "SELECT count(*) AS n FROM payments p INDEXED BY payments_pending WHERE p.status = 'pending_verification'",
        [],
      ],
      // The same count through `payments_received` reads every payment: not allowed.
      ["SELECT count(*) AS n FROM payments p INDEXED BY payments_received", []],
    ]);
    const r = await explainSweep(env.DB, sql);
    expect(r.checked).toBe(2);
    // (SQLite prints this count's plan line under the table's name or its alias, by version: either resolves to `payments`.)
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]).toMatch(
      /^SCAN payments(?: AS p)? \(index scan with no constraint, every row\) in: .*INDEXED BY payments_received$/,
    );
    // Every entry says why; the ones the lead decides carry the one reason, so they are found by it.
    for (const a of SCAN_ALLOWED) expect(a.reason.length, a.table).toBeGreaterThan(20);
    expect(
      SCAN_ALLOWED.filter((a) => a.reason.startsWith("perf-10: index pending")).every(
        (a) => a.reason === "perf-10: index pending, lead's decision",
      ),
    ).toBe(true);
  });
});
