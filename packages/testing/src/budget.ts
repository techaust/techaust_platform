// M7.5 L18 (A2 finding D): the shared counting env of the admin, portal and jobs Worker tests. It runs inside workerd (the test pool) and is installed
// once per test file by each app's setup file (`installBudget`). Per INVOCATION (a request, a queue batch, a cron run: the dynamic extent the setup
// opens with `invocation()`), it counts:
//   - statements in each `db.batch()` (house rule: at most 45, T7);
//   - D1 calls (a batch counts once, docs read 2026-11-07, L16) plus subrequests (fetch, R2 operations, queue sends, service-binding fetches);
//     house rule: at most 45 together per invocation (Cloudflare's own limits are 50 D1 queries and 50 subrequests on the Free plan).
// A global `afterEach` fails the test whose invocation went over either line, unless the path is on KNOWN_OVER (a reported finding, never a raised
// limit). Writes made by the tests themselves (fixtures, seeds, reads back) run outside any invocation and are not counted.
//
// It also collects every distinct SQL text (with the first values bound to it) that ran inside an invocation, and `explainSweep` runs
// EXPLAIN QUERY PLAN on each after the file: a full read of a table (a bare `SCAN`, or an index scan with no constraint; the plan's alias resolved
// to its table through the statement) fails unless the table is on SCAN_ALLOWED with a reason.
//
// Not counted: RPC method calls over a service binding (the stub is a proxy; the tests use in-process stand-ins), and queues or buckets that a test
// replaced by its own fake object. Pure bookkeeping otherwise: nothing here changes what a statement or a fetch does.

type Als<T> = { run<R>(store: T, fn: () => R): R; getStore(): T | undefined };
// workerd provides node:async_hooks under nodejs_compat (every app's config); the Workers tsconfigs carry no Node types, so the module is typed here.
const { AsyncLocalStorage } = (await import("node:async_hooks" as string)) as {
  AsyncLocalStorage: new <T>() => Als<T>;
};

/** The house rules (L16): statements in one batch, and D1 calls plus subrequests in one invocation. */
export const LIMITS = { batchStatements: 45, callsAndSubrequests: 45 } as const;

export type Invocation = {
  /** What ran: `GET /api/v1/invoices/inv_1`, `queue pdf.render`, `scheduled 30 * * * *`. */
  label: string;
  /** D1 calls (first/run/all/raw/exec, and each batch once). */
  d1: number;
  /** fetch, R2, queue sends and service-binding fetches. */
  sub: number;
  /** The largest batch, in statements (0 when the invocation made none). */
  maxBatch: number;
  /** Statements run in all (singles plus every batch's statements). */
  statements: number;
};

/**
 * Real paths known to go over a line: each names its finding and its fix (never a raised limit). A row is matched on the label; `what` says which
 * line it may cross. Empty when every path is within the lines.
 */
export const KNOWN_OVER: { label: RegExp; what: "batch" | "calls"; reason: string }[] = [];

/**
 * Full scans allowed (bare, or an index scan with no constraint; perf-10), each with its reason: a table that stays a handful of rows, a scan that is the point, or a reported finding waiting for its index
 * (named, never silent). `sql`, when given, limits the entry to statements it matches. Anything else needs an index.
 */
export const SCAN_ALLOWED: { table: string; sql?: RegExp; index?: string; reason: string }[] = [
  {
    table: "settings",
    reason: "one row per settings group (about a dozen); the whole table is the settings read",
  },
  { table: "doc_counters", reason: "one row per number series per FY (about ten a year)" },
  {
    table: "catalogue_items",
    reason:
      "the catalogue: the 18 seeded services and the owner's own items (tens), read whole for the editor and the snapshot",
  },
  { table: "bank_accounts", reason: "at most one INR and one USD account, plus retired ones" },
  {
    table: "site_snapshots",
    reason: "one row per catalogue publish (a few a month); the newest is compared before a new one",
  },
  {
    table: "retention_runs",
    sql: /^SELECT/,
    reason:
      "one row per retention run (one a night at most, M7.4); the Owner's screen reads the latest dry run",
  },
  {
    table: "retention_runs",
    sql: /^INSERT INTO retention_switches\b/,
    reason: "the Owner's switch checks the latest dry run (one row a night at most)",
  },
  {
    table: "staff_sessions",
    sql: /^UPDATE staff_sessions SET revoked_at\b/,
    reason:
      '"Sign out everyone": every live staff session is the point (2 to 5 staff, sessions purged as they lapse)',
  },
  // perf-10 finding 4 (2026-12-12): what the sweep saw once it resolved aliases and counted unconstrained index scans. Small tables first.
  {
    table: "staff_users",
    reason:
      "2 to 5 staff; the team list (users.ts), its search and the search box's people (search.ts) read it whole by design",
  },
  {
    table: "staff_invites",
    reason:
      "open invites only, a handful at a time (single use, they expire); the team screen lists them (users.ts)",
  },
  {
    table: "terms_blocks",
    reason:
      "one row per terms kind and version (a few kinds, a version per owner edit); Settings reads the latest of each (settings.ts)",
  },
  {
    table: "templates",
    reason:
      "append-only template versions (tens); the templates list reads the latest version of each kind and category (catalogue.ts)",
  },
  {
    table: "retention_switches",
    reason:
      "one row per Owner flip of the retention switch (a few ever); the latest is read (data-protection.ts)",
  },
  {
    table: "realisation_advices",
    reason:
      "one row per remittance advice (a few a month); the archive's keyset (`?1 IS NULL OR …`, advices.ts) is read from the top",
  },
  {
    table: "care_plans",
    reason:
      "one row per care plan (tens: a plan per retained client); its list pages, the time-log picker and the care-hours report read it",
  },
  // Partial indexes whose own WHERE keeps them short: an unconstrained scan reads only that subset.
  {
    table: "payments",
    index: "payments_pending",
    reason:
      "the partial index holds only payments waiting for the Owner (a handful); the dashboard count, the pending list and a document's waiting payments",
  },
  {
    table: "payments",
    index: "payments_proof_awaited",
    reason:
      "the partial index holds every card or PayPal payment without a proof file, those proven only by a remittance advice included (linking an advice sets no proof_r2_key); the export reads' arm 2 (reports.ts PROOF_AWAITED_DOCUMENTS) reads about 3 rows for each and goes on only for the unproven (RA-38; perf-10 F1)",
  },
  {
    table: "payments",
    index: "payments_confirmed",
    sql: /WHERE p\.status = 'confirmed' AND p\.status = \?1\s+ORDER BY p\.received_on (?:DESC|ASC), p\.id (?:DESC|ASC) LIMIT \d+$/,
    reason:
      "the confirmed payments' first page, no other filter: an ordered walk that stops at the page size (payments.ts)",
  },
  // Keyset first pages with no filter: an ordered walk of the sort index that stops at the page size (≤ 51 rows).
  {
    table: "audit_log",
    sql: /FROM audit_log a LEFT JOIN staff_users u ON u\.id = a\.actor_id ORDER BY a\.at (?:DESC|ASC), a\.id (?:DESC|ASC) LIMIT \d+$/,
    reason: "the audit log's first page, no filter (audit.ts): stops at the page size",
  },
  {
    table: "email_log",
    sql: /FROM email_log INDEXED BY email_log_created ORDER BY created_at (?:DESC|ASC), id (?:DESC|ASC) LIMIT \d+$/,
    reason: "the email log's first page, no filter (emails.ts): stops at the page size",
  },
  {
    table: "leads",
    sql: /FROM leads AS l ORDER BY l\.\w+ (?:DESC|ASC), l\.id (?:DESC|ASC) LIMIT \d+$/,
    reason: "the leads list's first page, no filter (leads.ts): stops at the page size",
  },
  {
    table: "clients",
    sql: /FROM clients c ORDER BY c\.\w+ (?:DESC|ASC), c\.id (?:DESC|ASC) LIMIT \d+$/,
    reason: "the clients list's first page, no filter (clients.ts): stops at the page size",
  },
  {
    table: "projects",
    sql: /FROM projects p JOIN clients c ON c\.id = p\.client_id ORDER BY p\.\w+ (?:DESC|ASC), p\.id (?:DESC|ASC) LIMIT \d+$/,
    reason: "the projects list's first page, no filter (projects.ts): stops at the page size",
  },
  {
    table: "projects",
    sql: /WHERE p\.status <> 'cancelled' AND [\s\S]*ORDER BY p\.created_at DESC, p\.id DESC LIMIT 20$/,
    reason:
      "the time-log picker's 20 newest projects (time-logs.ts): stops after 20 rows that are not cancelled and whose client is live",
  },
  {
    table: "payments",
    index: "payments_received",
    sql: /FROM payments p INDEXED BY payments_received JOIN clients c ON c\.id = p\.client_id ORDER BY p\.received_on (?:DESC|ASC), p\.id (?:DESC|ASC) LIMIT \d+$/,
    reason: "every payment's first page, no filter (payments.ts): stops at the page size",
  },
  {
    table: "documents",
    index: "documents_export_issued",
    sql: /d\.voided_at IS NULL\s+ORDER BY d\.issue_date, d\.id LIMIT \d+$/,
    reason:
      "the realisation list's first page of every export (reports.ts REALISATION_PAGE_SQL, show all): stops at the page size",
  },
  // perf-10 (lead's decisions, 2026-12-13; run file docs/runs/perf-10.md "Analyst's plan for the six reads"): the two partial indexes of 0090, whose own WHERE
  // keeps them to what is still open, and the two whole reads kept by decision.
  {
    table: "documents",
    index: "documents_export_open",
    reason:
      "the partial index holds only the exports still open (something outstanding or paid short of the total): the dashboard's stage counts and next five and the realisation list's open page walk it (reports.ts openExportArms)",
  },
  {
    table: "documents",
    index: "documents_owed_client",
    reason:
      "the partial index holds only the open debit documents (owedRow): the ageing's first page walks it by client and stops at 51 clients (reports.ts AGEING_PAGE_SQL)",
  },
  {
    table: "leads",
    sql: /^SELECT stage, count\(\*\) AS n FROM leads GROUP BY stage$/,
    reason:
      "the board's stage counts read every live lead once through the covering leads_stage_activity, no temp b-tree: 1,000 rows at 1,000 leads, the whole board 1,130 (leads-board-rows.test.ts); live leads are bounded by the 12-month lead.purge plus converted leads (perf-10 decision 1)",
  },
  {
    table: "clients",
    sql: /FROM \(SELECT z\.id, z\.code, z\.display_name, z\.anonymised_at, z\.inv, z\.pay, z\.ref,/,
    reason:
      "C2 revenue by client is sorted by a computed total, so it reads every client: 15,200 rows measured at 2,000 clients, cap 15,500 (C2_AT_2000; M7.3 B3 triage, 2026-11-06; perf-10 decision 2)",
  },
];

const als = new AsyncLocalStorage<Invocation>();
let finished: Invocation[] = [];
const sqlSeen = new Map<string, unknown[]>();
let installed = false;

/** Runs `fn` as one invocation (nested calls count into the outer one: an in-process stand-in for another Worker belongs to its caller here). */
export async function invocation<T>(label: string, fn: () => T | Promise<T>): Promise<T> {
  if (als.getStore()) return fn();
  const inv: Invocation = { label, d1: 0, sub: 0, maxBatch: 0, statements: 0 };
  try {
    return await als.run(inv, fn);
  } finally {
    finished.push(inv);
  }
}

/** The SQL text and bound values of a D1 prepared statement (workerd's `D1PreparedStatement` keeps them as `statement` and `params`). */
function sqlOf(stmt: unknown): { sql: string; params: unknown[] } | null {
  if (typeof stmt !== "object" || stmt === null) return null;
  const sql = Reflect.get(stmt, "statement");
  const params = Reflect.get(stmt, "params");
  return typeof sql === "string" ? { sql, params: Array.isArray(params) ? params : [] } : null;
}

function noteSql(stmt: unknown): void {
  const s = sqlOf(stmt);
  if (s && !sqlSeen.has(s.sql)) sqlSeen.set(s.sql, s.params);
}

type Fn = (...a: unknown[]) => unknown;
function wrapMethod(proto: object, name: string, before: (self: unknown, args: unknown[]) => void): void {
  const orig = Reflect.get(proto, name) as Fn | undefined;
  if (typeof orig !== "function" || Reflect.get(orig, "__budget") === true) return;
  const wrapped = function (this: unknown, ...args: unknown[]) {
    before(this, args);
    return orig.apply(this, args);
  };
  Reflect.set(wrapped, "__budget", true);
  Object.defineProperty(proto, name, { value: wrapped, configurable: true, writable: true });
}

/** Queue and R2 bindings of the admin, portal and jobs Workers (any one of a kind is enough). */
const BINDING_NAMES = ["EMAIL_QUEUE", "LEADS_QUEUE", "PDF_QUEUE", "FILES", "DOCS"];

const isObj = (v: unknown): v is object => typeof v === "object" && v !== null;
const hasFns = (v: unknown, names: string[]) =>
  isObj(v) && names.every((n) => typeof Reflect.get(v, n) === "function");

/**
 * Patches the prototypes of the bindings in `env` (D1, its statements, queues, R2 buckets, service bindings) and `globalThis.fetch`, once per
 * isolate. Only work inside an `invocation()` is counted.
 */
export function installBudget(env: object): void {
  if (installed) return;
  installed = true;
  const db = Reflect.get(env, "DB");
  if (hasFns(db, ["prepare", "batch"])) {
    const dbProto = Object.getPrototypeOf(db) as object;
    wrapMethod(dbProto, "batch", (_self, args) => {
      const inv = als.getStore();
      if (!inv) return;
      const stmts = Array.isArray(args[0]) ? (args[0] as unknown[]) : [];
      inv.d1++;
      inv.statements += stmts.length;
      inv.maxBatch = Math.max(inv.maxBatch, stmts.length);
      for (const s of stmts) noteSql(s);
    });
    wrapMethod(dbProto, "exec", () => {
      const inv = als.getStore();
      if (inv) inv.d1++;
    });
    const stmtProto = Object.getPrototypeOf(
      (db as { prepare(q: string): unknown }).prepare("SELECT 1"),
    ) as object;
    for (const m of ["first", "run", "all", "raw"])
      wrapMethod(stmtProto, m, (self) => {
        const inv = als.getStore();
        if (!inv) return;
        inv.d1++;
        inv.statements++;
        noteSql(self);
      });
  }
  const sub = () => {
    const inv = als.getStore();
    if (inv) inv.sub++;
  };
  // The test pool's `env` is a proxy whose bindings don't enumerate, so they are read by name; one binding of a kind patches its whole class.
  const names = new Set([...Object.keys(env), ...BINDING_NAMES]);
  for (const name of names) {
    const value = Reflect.get(env, name) as unknown;
    if (!isObj(value)) continue;
    const proto = Object.getPrototypeOf(value) as object | null;
    if (!proto || proto === Object.prototype) continue;
    if (hasFns(value, ["send", "sendBatch"]))
      for (const m of ["send", "sendBatch"]) wrapMethod(proto, m, sub);
    else if (hasFns(value, ["head", "get", "put", "delete", "list"]))
      for (const m of ["head", "get", "put", "delete", "list", "createMultipartUpload"])
        wrapMethod(proto, m, sub);
  }
  // globalThis.fetch, typed loosely (this package's tsconfig has no DOM or Workers types).
  const g = globalThis as unknown as { fetch: Fn };
  const realFetch = g.fetch;
  if (typeof realFetch === "function" && Reflect.get(realFetch, "__budget") !== true) {
    const counted = (...args: unknown[]) => {
      sub();
      return realFetch.apply(globalThis, args);
    };
    Reflect.set(counted, "__budget", true);
    g.fetch = counted;
  }
}

/** The invocations finished since the last call (the global afterEach takes them after each test). */
export function takeInvocations(): Invocation[] {
  const out = finished;
  finished = [];
  return out;
}

/** The problems of a set of invocations against the house rules, minus the known, reported paths. */
export function budgetProblems(invocations: Invocation[]): string[] {
  const problems: string[] = [];
  const known = (inv: Invocation, what: "batch" | "calls") =>
    KNOWN_OVER.some((k) => k.what === what && k.label.test(inv.label));
  for (const inv of invocations) {
    if (inv.maxBatch > LIMITS.batchStatements && !known(inv, "batch"))
      problems.push(
        `${inv.label}: a batch of ${inv.maxBatch} statements (house rule ${LIMITS.batchStatements}, M7.5 L16/L18)`,
      );
    if (inv.d1 + inv.sub > LIMITS.callsAndSubrequests && !known(inv, "calls"))
      problems.push(
        `${inv.label}: ${inv.d1} D1 calls + ${inv.sub} subrequests = ${inv.d1 + inv.sub} (house rule ${LIMITS.callsAndSubrequests}, M7.5 L16/L18)`,
      );
  }
  return problems;
}

/** The largest figures per label, for the route inventory's `d1` field (printed as one `TA-BUDGET` line per file when asked). */
export function summarise(invocations: Invocation[]): Invocation[] {
  const by = new Map<string, Invocation>();
  for (const inv of invocations) {
    const had = by.get(inv.label);
    if (!had) by.set(inv.label, { ...inv });
    else {
      had.d1 = Math.max(had.d1, inv.d1);
      had.sub = Math.max(had.sub, inv.sub);
      had.maxBatch = Math.max(had.maxBatch, inv.maxBatch);
      had.statements = Math.max(had.statements, inv.statements);
    }
  }
  return [...by.values()].sort((a, b) => a.label.localeCompare(b.label));
}

/** The SQL texts seen inside invocations since the last sweep (and forgets them). */
export function takeSql(): Map<string, unknown[]> {
  const out = new Map(sqlSeen);
  sqlSeen.clear();
  return out;
}

const unquote = (s: string) => s.replace(/^["`[]|["`\]]$/g, "");

/**
 * A plan line that reads every row of what it names (perf-10 finding 4): a bare `SCAN x` (no index), or `SCAN x USING [COVERING] INDEX i` with no
 * constraint (a constrained index read is a `SEARCH … (col=?)` line). `name` is the plan's own name: since SQLite 3.36 that is the ALIAS when the
 * statement gives one (`FROM documents d` prints `SCAN d`), so it is resolved through the statement (`planNames`) before it means a table. The
 * pre-3.36 form `SCAN leads AS l` is still read (its name is the table). `USE TEMP B-TREE` lines are not reported (perf-10: left alone for now).
 */
export function fullScanOf(detail: string): { name: string; via: "none" | "index"; index?: string } | null {
  const m = /^SCAN (\S+)(?: AS \S+)?(?: USING (?:COVERING )?INDEX (\S+))?$/.exec(detail.trim());
  if (!m?.[1]) return null;
  return m[2]
    ? { name: unquote(m[1]), via: "index", index: unquote(m[2]) }
    : { name: unquote(m[1]), via: "none" };
}

/** Words that can follow a table name in FROM/JOIN/INTO/UPDATE and are not an alias. */
const NOT_ALIAS = new Set(
  [
    ...[
      "WHERE",
      "ON",
      "USING",
      "JOIN",
      "LEFT",
      "RIGHT",
      "FULL",
      "INNER",
      "OUTER",
      "CROSS",
      "NATURAL",
      "GROUP",
    ],
    ...["ORDER", "LIMIT", "OFFSET", "HAVING", "WINDOW", "UNION", "EXCEPT", "INTERSECT", "SET", "VALUES"],
    ...["SELECT", "DEFAULT", "RETURNING", "INDEXED", "NOT", "AS", "AND", "OR", "WHEN", "THEN", "ELSE", "END"],
    ...["DO", "FROM", "WITH"],
  ].map((w) => w.toLowerCase()),
);

const Q_OPEN = '[`"[]?';
const Q_CLOSE = '[`"\\]]?';
/** `FROM t [AS] a`, `JOIN t [AS] a`, `INTO t`, `UPDATE [OR x] t [AS] a`. */
const TABLE_REF = new RegExp(
  `\\b(?:FROM|JOIN|INTO|UPDATE(?:\\s+OR\\s+\\w+)?)\\s+${Q_OPEN}(\\w+)${Q_CLOSE}(?:\\s+(?:AS\\s+)?${Q_OPEN}(\\w+)${Q_CLOSE})?`,
  "gi",
);
/** A comma join's next table: `, t [AS] a` (kept only when `t` is a real table). */
const COMMA_REF = new RegExp(`,\\s*${Q_OPEN}(\\w+)${Q_CLOSE}\\s+(?:AS\\s+)?${Q_OPEN}(\\w+)${Q_CLOSE}`, "gi");
/** A CTE's name: `WITH [RECURSIVE] n [(cols)] AS [[NOT] MATERIALIZED] (` and `, n … AS (`. */
const CTE_NAME =
  /(?:\bWITH(?:\s+RECURSIVE)?|,)\s*[`"[]?(\w+)[`"\]]?\s*(?:\([^()]*\))?\s+AS\s+(?:NOT\s+)?(?:MATERIALIZED\s+)?\(/gi;

/**
 * The names a statement's plan can print, each with the real tables it can stand for: every table the text names (as itself) and every
 * `FROM`/`JOIN … [AS] alias` of one. CTE names and subquery aliases are not tables: a name the plan itself shows as a `CO-ROUTINE` or
 * `MATERIALIZE` (`planDetails`), or that the text defines as a CTE, stands for no table (its own inner reads appear as their own plan lines).
 * One alias used for two tables in different parts of a statement stands for both.
 */
export function planNames(
  sql: string,
  tables: Set<string>,
  planDetails: string[] = [],
): Map<string, Set<string>> {
  const notTables = new Set<string>();
  for (const m of sql.matchAll(CTE_NAME)) if (m[1]) notTables.add(m[1]);
  for (const d of planDetails) {
    const m = /^(?:CO-ROUTINE|MATERIALIZE) (\S+)/.exec(d.trim());
    if (m?.[1]) notTables.add(unquote(m[1]));
  }
  // A CTE or subquery name maps to no table (an empty set), which also stops the "a table's own name" fallback in `fullScanTables`.
  const names = new Map<string, Set<string>>([...notTables].map((n) => [n, new Set<string>()]));
  const add = (name: string, table: string) => {
    if (notTables.has(name)) return;
    names.set(name, (names.get(name) ?? new Set<string>()).add(table));
  };
  for (const re of [TABLE_REF, COMMA_REF])
    for (const m of sql.matchAll(re)) {
      const table = m[1];
      if (!table || !tables.has(table) || notTables.has(table)) continue;
      add(table, table);
      const alias = m[2];
      if (alias && !NOT_ALIAS.has(alias.toLowerCase())) add(alias, table);
    }
  return names;
}

/**
 * The real tables a plan line reads whole, resolved through the statement (`planNames`): `SCAN d` in `FROM documents d` is `documents`. A name the
 * statement doesn't map is a table only when it is one (and is not a CTE or a subquery); a CTE, a subquery and `SCAN CONSTANT ROW` are none.
 */
export function fullScanTables(
  detail: string,
  names: Map<string, Set<string>>,
  tables: Set<string>,
): { tables: string[]; name: string; via: "none" | "index"; index?: string } | null {
  const scan = fullScanOf(detail);
  if (!scan) return null;
  const mapped = names.get(scan.name);
  const out = mapped ? [...mapped] : tables.has(scan.name) ? [scan.name] : [];
  return out.length > 0 ? { ...scan, tables: out } : null;
}

const PLANNED = /^\s*(SELECT|WITH|INSERT|UPDATE|DELETE|REPLACE)\b/i;

/** A statement on one line, its head and its tail when long (the WHERE, ORDER BY and LIMIT that tell a bounded page from a full read are at the end). */
export function shortSql(text: string): string {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length <= 400 ? one : `${one.slice(0, 200)} … ${one.slice(-180)}`;
}

/**
 * EXPLAIN QUERY PLAN over every SQL text taken (`takeSql`), on the real D1 and outside any invocation (so nothing is counted). A full read of a table
 * (a bare scan, or an index scan with no constraint; aliases resolved through the statement, perf-10 finding 4) that is not on SCAN_ALLOWED is a
 * problem; a statement the planner can't read with its first bound values is skipped (counted in `skipped`, printed by `sweepSummary`).
 */
export async function explainSweep(
  db: D1Like,
  sql: Map<string, unknown[]>,
): Promise<{ problems: string[]; checked: number; skipped: number }> {
  const tables = new Set(
    (
      await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all<{ name: string }>()
    ).results.map((r) => r.name),
  );
  // parent table -> its child tables (the tables whose foreign keys name it), for telling SQLite's foreign-key checks from the statement's own scans.
  // (D1 refuses `pragma_foreign_key_list`, so the REFERENCES clauses are read from each table's own CREATE text.)
  const children = new Map<string, Set<string>>();
  for (const r of (
    await db
      .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table'")
      .all<{ name: string; sql: string | null }>()
  ).results)
    for (const m of (r.sql ?? "").matchAll(/REFERENCES\s+[`"[]?(\w+)/gi))
      if (m[1]) children.set(m[1], (children.get(m[1]) ?? new Set()).add(r.name));
  const problems: string[] = [];
  let checked = 0;
  let skipped = 0;
  for (const [text, params] of sql) {
    if (!PLANNED.test(text)) continue;
    let details: string[];
    try {
      const stmt = db.prepare(`EXPLAIN QUERY PLAN ${text}`);
      const bound = params.length > 0 ? stmt.bind(...params) : stmt;
      details = (await bound.all<{ detail: string }>()).results.map((r) => r.detail);
    } catch {
      skipped++;
      continue;
    }
    checked++;
    // The statement's target: `INSERT INTO t`, `REPLACE INTO t`, `DELETE FROM t`, `UPDATE t`.
    const target =
      /^\s*(?:(INSERT|REPLACE)(?:\s+OR\s+\w+)?\s+INTO|DELETE\s+FROM|(UPDATE)(?:\s+OR\s+\w+)?)\s+[`"[]?(\w+)/i.exec(
        text,
      );
    const insert = target?.[1] !== undefined;
    const fkChildren = target?.[3] ? (children.get(target[3]) ?? new Set<string>()) : new Set<string>();
    const names = planNames(text, tables, details);
    for (const d of details) {
      const hit = fullScanTables(d, names, tables);
      if (!hit) continue;
      for (const table of hit.tables) {
        // A scan of a child table of the target is SQLite's foreign-key check. On an INSERT into the parent it is compiled but runs only while a deferred
        // violation is pending (never here: every key is immediate), so it isn't a scan of the request; on a DELETE or a key UPDATE it runs, and is reported.
        const fk = fkChildren.has(table);
        if (fk && insert) continue;
        const allowed = SCAN_ALLOWED.some(
          (a) =>
            a.table === table &&
            (a.sql === undefined || a.sql.test(text)) &&
            (a.index === undefined || a.index === hit.index),
        );
        if (allowed) continue;
        const why = fk
          ? "foreign-key check, no index on the child column"
          : hit.via === "index"
            ? "index scan with no constraint, every row"
            : "no index";
        const as = hit.name === table ? "" : ` AS ${hit.name}`;
        problems.push(`SCAN ${table}${as} (${why}) in: ${shortSql(text)}`);
      }
    }
  }
  return { problems: [...new Set(problems)], checked, skipped };
}

/** The sweep's numbers in one line (perf-10 finding 4: `skipped` is printed beside the others). */
export function sweepSummary(s: { problems: string[]; checked: number; skipped: number }): string {
  return `${s.checked} statements planned, ${s.skipped} skipped (the planner could not read them with their first bound values), ${s.problems.length} full scans not allowed`;
}

/**
 * The setup files' one call: installs the counters on `env`, fails a test whose invocation crossed a line (afterEach), and after the file runs the
 * EXPLAIN sweep (afterAll; skipped when `explain` is false). Each test's figures go on its task meta as `taBudget` (the label summary), which
 * Vitest's JSON reporter writes out: `scripts/route-inventory.mjs --budget <report.json>` reads them for the inventory's `d1` field. (The test pool
 * shows a passing test's console output nowhere, so the meta is the channel.) The hooks come from the caller's vitest.
 */
export function budgetHooks(o: {
  env: object;
  afterEach: (fn: (ctx: { task: { meta: object } }) => void) => void;
  afterAll: (fn: (ctx: object, suite?: unknown) => Promise<void>, timeout?: number) => void;
  explain?: boolean;
}): void {
  installBudget(o.env);
  o.afterEach((ctx) => {
    const done = takeInvocations();
    if (done.length > 0) Reflect.set(ctx.task.meta, "taBudget", summarise(done));
    const problems = budgetProblems(done);
    if (problems.length > 0) throw new Error(`D1/subrequest budget:\n${problems.join("\n")}`);
  });
  // Vitest 4.1 calls an afterAll listener with (file context, suite), and refuses a first parameter that isn't an object pattern (its fixture
  // parser reads the source): the file's suite meta carries the sweep's numbers as `taExplain`.
  // biome-ignore lint/correctness/noEmptyPattern: Vitest's fixture parser needs an object pattern first; no file fixture is used
  o.afterAll(async ({}, suite) => {
    takeInvocations();
    if (o.explain === false) return;
    const db = Reflect.get(o.env, "DB") as D1Like | undefined;
    if (!db) return;
    const sweep = await explainSweep(db, takeSql());
    const meta = isObj(suite) ? Reflect.get(suite, "meta") : undefined;
    if (isObj(meta))
      Reflect.set(meta, "taExplain", {
        checked: sweep.checked,
        skipped: sweep.skipped,
        problems: sweep.problems.length,
      });
    if (sweep.problems.length > 0)
      throw new Error(
        `EXPLAIN sweep (M7.5 L18, perf-10): a full scan (bare, or an index scan with no constraint) needs an index or a SCAN_ALLOWED reason; ${sweepSummary(sweep)}:\n${sweep.problems.join("\n")}`,
      );
  }, 60_000);
}

/** The part of D1 the sweep uses (typed here: this package carries no Workers types). */
export type D1Like = {
  prepare(sql: string): {
    bind(...v: unknown[]): { all<T>(): Promise<{ results: T[] }> };
    all<T>(): Promise<{ results: T[] }>;
  };
};
