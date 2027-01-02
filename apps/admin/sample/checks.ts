// What a run must prove before its data may be used (docs/runs/p0c-sample-data.md §10). The export is loaded into a second database, in the order the restore
// drill uses, and everything is checked there, on the time-corrected copy, with the product's own seal and read code.
import { env } from "cloudflare:workers";
import { newToken, PORTAL_COOKIE, tokenHash } from "@techaust/auth";
import { issueFyOf } from "@techaust/core/invoices";
import { receiptSealOf } from "@techaust/core/receipts";
import { seedStatements } from "@techaust/db";
import { bundleOf, loadStatements, type TermsRow } from "@techaust/db/documents";
import {
  envelopeOfBundle,
  invoiceEnvelopeOfBundle,
  serializeEnvelope,
  serializeInvoiceEnvelope,
} from "@techaust/pdf";
import { call, withEnv } from "../worker/test-helpers.ts";
import type { J } from "../worker/test-invoices.ts";
import type { Export } from "./export.ts";
import { CLIENTS, EXPECTED } from "./plan.ts";
import { clientOf } from "./steps.ts";
import { weight } from "./weight.ts";
import { ago, at, END, e, FAR, isoDay, portalCall, undelivered } from "./world.ts";

const db = env.CHECK_DB;
const problems: string[] = [];
const expect = (ok: boolean, what: string) => {
  if (!ok) problems.push(what);
};
const read = async <T = J>(sql: string, ...values: unknown[]) =>
  (
    await db
      .prepare(sql)
      .bind(...values)
      .all<T>()
  ).results;
const hex = async (bytes: BufferSource) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

/** Tables, rows, then triggers; the foreign keys are checked at the end of the rows' one transaction. */
async function load({ schema, data, triggers }: Export): Promise<void> {
  const run = (statements: string[]) => db.batch(statements.map((s) => db.prepare(s)));
  await run(schema);
  await run(["PRAGMA defer_foreign_keys = TRUE;", ...data]);
  await run(triggers);
}

/** `{name: count}` of a grouped read, against the plan's. */
async function counted(what: string, sql: string, expected: Record<string, number>): Promise<void> {
  const found = Object.fromEntries((await read<{ k: string; n: number }>(sql)).map((r) => [r.k, r.n]));
  for (const k of new Set([...Object.keys(found), ...Object.keys(expected)]))
    expect(
      (found[k] ?? 0) === (expected[k] ?? 0),
      `${what} ${k}: ${found[k] ?? 0}, the plan says ${expected[k] ?? 0}`,
    );
}

async function counts(): Promise<void> {
  for (const [type, statuses] of Object.entries(EXPECTED.documents))
    await counted(
      type,
      `SELECT status AS k, count(*) AS n FROM documents WHERE type = '${type}' GROUP BY 1`,
      statuses,
    );
  await counted("leads", "SELECT stage AS k, count(*) AS n FROM leads GROUP BY 1", EXPECTED.leads);
  await counted(
    "lead source",
    "SELECT source AS k, count(*) AS n FROM leads GROUP BY 1",
    EXPECTED.leadSources,
  );
  await counted("projects", "SELECT status AS k, count(*) AS n FROM projects GROUP BY 1", EXPECTED.projects);
  await counted("deeds", "SELECT status AS k, count(*) AS n FROM deeds GROUP BY 1", EXPECTED.deeds);
  await counted(
    "refunds",
    "SELECT status AS k, count(*) AS n FROM payment_refunds GROUP BY 1",
    EXPECTED.refunds,
  );
  await counted(
    "payment notices",
    "SELECT status AS k, count(*) AS n FROM payment_notices GROUP BY 1",
    EXPECTED.notices,
  );
  await counted(
    "client requests",
    "SELECT status AS k, count(*) AS n FROM client_requests GROUP BY 1",
    EXPECTED.requests,
  );
  await counted(
    "review items",
    "SELECT status AS k, count(*) AS n FROM review_items GROUP BY 1",
    EXPECTED.review,
  );
  await counted("vault", "SELECT 'files' AS k, count(*) AS n FROM files", { files: EXPECTED.files });
  const lost = await read<{ n: number }>(
    "SELECT count(*) AS n FROM leads WHERE stage = 'lost' GROUP BY lost_reason HAVING n >= 2",
  );
  expect(lost.length === 6, `${lost.length} lost reasons have two leads, the plan says all 6`);
  const clients = await read<{ code: string; legal_name: string }>(
    "SELECT code, legal_name FROM clients ORDER BY code",
  );
  const planned = Object.values(CLIENTS).map((c, i) => `C${String(i + 1).padStart(4, "0")} ${c.legalName}`);
  expect(
    clients.map((c) => `${c.code} ${c.legal_name}`).join() === planned.join(),
    `clients: ${JSON.stringify(clients)}`,
  );
  // one receipt for each confirmed payment, tax deducted apart
  const [receipts] = await read<{ made: number; paid: number }>(
    "SELECT (SELECT count(*) FROM documents WHERE type = 'receipt' AND status = 'issued') AS made, (SELECT count(*) FROM payments WHERE kind = 'payment' AND status = 'confirmed') AS paid",
  );
  expect(receipts?.made === receipts?.paid, `receipts: ${JSON.stringify(receipts)}`);
}

/** Nothing the queues took and only logged (early check, finding 7). */
async function quietFailures(): Promise<void> {
  expect((await read("SELECT * FROM pdf_failures")).length === 0, "a PDF failed");
  // `needs_review` is the answer for the card from India and the payment on a link that isn't ours.
  await counted(
    "webhook events not processed:",
    "SELECT status AS k, count(*) AS n FROM webhook_events WHERE status <> 'processed' GROUP BY 1",
    { needs_review: 2 },
  );
  await counted(
    "emails not sent:",
    "SELECT status AS k, count(*) AS n FROM email_log WHERE status <> 'sent' GROUP BY 1",
    EXPECTED.emails,
  );
  const open = await read(
    "SELECT id FROM checkout_sessions WHERE status NOT IN ('paid', 'expired', 'cancelled', 'failed')",
  );
  expect(open.length === 0, `${open.length} checkouts are still open`);
  const late = undelivered().filter((m) => m.due <= END);
  expect(late.length === 0, `messages nobody was handed: ${JSON.stringify(late)}`);
  const unpaid = await read(
    "SELECT number_display, type FROM documents WHERE frozen_at IS NOT NULL AND type NOT IN ('receipt') AND pdf_sha256 IS NULL AND status <> 'void'",
  );
  expect(unpaid.length === 0, `no PDF: ${JSON.stringify(unpaid)}`);
}

/** Every sealed document gives its seal again from the corrected rows, and is the envelope in the store. */
async function seals(): Promise<void> {
  const frozen = await read(
    "SELECT id, type, number_display, snapshot_sha256, snapshot_r2_key, header_extras FROM documents WHERE frozen_at IS NOT NULL",
  );
  for (const d of frozen) {
    if (d.type === "receipt") {
      const { receiptOf } = JSON.parse(d.header_extras);
      expect(
        (await receiptSealOf(receiptOf)) === d.snapshot_sha256,
        `${d.number_display}: the receipt's seal`,
      );
      continue;
    }
    const bundle = bundleOf<TermsRow>(await db.batch(loadStatements(db, d.id)));
    if (!bundle) {
      problems.push(`${d.number_display}: no rows`);
      continue;
    }
    const offer = d.type === "proposal" || d.type === "estimate";
    const made = offer ? await envelopeOfBundle(bundle) : await invoiceEnvelopeOfBundle(bundle);
    if (!made.ok) {
      problems.push(`${d.number_display}: the rows don't give the seal again (${made.code})`);
      continue;
    }
    expect(made.envelope.snapshotSha256 === d.snapshot_sha256, `${d.number_display}: another seal`);
    if (d.snapshot_r2_key === null) continue;
    const text = offer
      ? serializeEnvelope(made.envelope as Parameters<typeof serializeEnvelope>[0])
      : serializeInvoiceEnvelope(made.envelope as Parameters<typeof serializeInvoiceEnvelope>[0]);
    expect(
      (await (await env.DOCS.get(d.snapshot_r2_key))?.text()) === text,
      `${d.number_display}: another envelope in the store`,
    );
  }
  for (const d of await read("SELECT id, snapshot, snapshot_sha256 FROM deeds WHERE snapshot IS NOT NULL"))
    expect((await hex(new TextEncoder().encode(d.snapshot))) === d.snapshot_sha256, `deed ${d.id}: its seal`);
}

/** Every column of every table of ours (D1 keeps its own `_cf_` tables to itself). */
async function allColumns(): Promise<{ t: string; c: string }[]> {
  const tables = await read<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'",
  );
  const columns = [];
  for (const { name: t } of tables)
    for (const { name: c } of await read<{ name: string }>(`SELECT name FROM pragma_table_info('${t}')`))
      columns.push({ t, c });
  return columns;
}

/** Every stored file a row names is there, and is the file whose hash the row holds. */
async function files(objects: string[]): Promise<void> {
  const there = new Set(objects);
  const columns = (await allColumns()).filter(({ c }) => /(^|_)r2_key$/.test(c));
  for (const { t, c } of columns)
    for (const row of await read(`SELECT * FROM "${t}" WHERE "${c}" IS NOT NULL`)) {
      const bucket = t === "files" ? "FILES" : "DOCS";
      if (!there.has(`${bucket}/${row[c]}`)) {
        problems.push(`${t}.${c}: ${row[c]} is not in the store`);
        continue;
      }
      const sha = c === "r2_key" ? row.sha256 : row[c.replace(/r2_key$/, "sha256")];
      if (typeof sha !== "string" || !/^[0-9a-f]{64}$/.test(sha) || c === "snapshot_r2_key") continue;
      const object = await (bucket === "FILES" ? env.FILES : env.DOCS).get(row[c]);
      expect(
        object !== null && (await hex(await object.arrayBuffer())) === sha,
        `${t} ${row.id}: ${c} is another file`,
      );
    }
}

/** Rows in their own order of time, and nothing that could belong to a real person or read badly to a client. */
async function words(data: string[]): Promise<void> {
  const columns = await allColumns();
  const has = (t: string, c: string) => columns.some((x) => x.t === t && x.c === c);
  for (const t of new Set(columns.map((x) => x.t))) {
    if (!has(t, "created_at") || !has(t, "updated_at")) continue;
    const [odd] = await read<{ n: number }>(`SELECT count(*) AS n FROM "${t}" WHERE created_at > updated_at`);
    expect(odd?.n === 0, `${t}: ${odd?.n} rows were changed before they were made`);
  }
  const ours = /@(example\.test|techaust\.com)$/;
  for (const insert of data)
    for (const [address] of insert.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g))
      if (!ours.test(address))
        problems.push(`an address outside example.test: ${address} in ${insert.slice(0, 60)}`);
  for (const [t, c] of [
    ["document_lines", "description"],
    ["document_lines", "detail"],
    ["document_sections", "body_md"],
    ["documents", "title"],
    ["projects", "name"],
    ["milestones", "title"],
    ["notes", "body_md"],
    ["clients", "legal_name"],
    ["clients", "display_name"],
  ] as const) {
    const found = await read(`SELECT "${c}" AS x FROM "${t}" WHERE "${c}" LIKE '%&%' OR "${c}" LIKE '%{{%'`);
    expect(found.length === 0, `${t}.${c}: ${JSON.stringify(found)}`);
  }
}

/** A signed-in Owner's reads of one database. */
async function adminOn(target: D1Database, ownerId: string) {
  const token = newToken();
  await target
    .prepare(
      "INSERT INTO staff_sessions (id, user_id, last_seen_at, idle_expires_at, abs_expires_at, step_up_until) VALUES (?1, ?2, ?3, ?4, ?4, ?4)",
    )
    .bind(await tokenHash(token), ownerId, Date.now(), FAR)
    .run();
  const on = withEnv(e, { DB: target });
  return async (path: string): Promise<J> => {
    const res = await call(path, { cookie: `__Host-ta_admin=${token}` }, on);
    if (res.status !== 200) problems.push(`${path}: ${res.status} ${await res.text()}`);
    return res.status === 200 ? ((await res.json()) as J) : {};
  };
}

/** The same product with nobody's business in it: the tables, the seed and one Owner. */
async function emptyOffice({ schema, triggers }: Export, owner: J): Promise<void> {
  const empty = env.EMPTY_DB;
  const run = (statements: string[]) => empty.batch(statements.map((s) => empty.prepare(s)));
  await run(schema);
  await run(seedStatements());
  await run(triggers);
  const columns = Object.keys(owner);
  await empty
    .prepare(
      `INSERT INTO staff_users (${columns.join(", ")}) VALUES (${columns.map((_, i) => `?${i + 1}`).join(", ")})`,
    )
    .bind(...Object.values(owner))
    .run();
}

async function screens(made: Export): Promise<void> {
  const on = withEnv(e, { DB: db });
  const now = Date.now();
  const [owner] = await read("SELECT * FROM staff_users WHERE role = 'owner'");
  await emptyOffice(made, owner as J);
  const admin = await adminOn(db, owner?.id);
  const nobody = await adminOn(env.EMPTY_DB, owner?.id);
  // The financial year of six weeks before the end, which has something in it also just after 1 April.
  const fy = issueFyOf(ago(45, "12:00"));
  const fyEnd = `20${fy.slice(2)}-03-31`;
  const month = isoDay(END).slice(0, 7);
  const exported = async (reduced: boolean) =>
    (
      await read<{ id: string }>(
        `SELECT id FROM documents WHERE type = 'export_invoice' AND frozen_at IS NOT NULL AND id ${reduced ? "IN" : "NOT IN"} (SELECT document_id FROM realisation_reductions)`,
      )
    )[0]?.id;
  const projectOf = async (where: string) =>
    (await read<{ id: string }>(`SELECT id FROM projects WHERE ${where}`))[0]?.id;

  // Every list and report shows more than it does in an empty office, where the same fixed months, stages and groups are listed.
  for (const path of [
    "/leads",
    "/leads/board",
    "/clients",
    "/projects",
    "/care-plans",
    "/time",
    "/documents",
    "/invoices",
    "/approvals",
    "/payments",
    "/payments/review",
    "/payments/notices",
    "/payments/advices",
    "/payments/without-advice?provider=manual",
    "/refunds",
    "/reconciliation/settlements",
    "/reconciliation/unmatched",
    "/client-requests",
    "/notifications",
    "/emails",
    "/audit",
    "/search?q=kolmira",
    `/reports/registers?from=20${fy.slice(0, 2)}-04-01&to=${isoDay(END) < fyEnd ? isoDay(END) : fyEnd}`,
    `/reports/edf?month=${isoDay(ago(38, "12:00")).slice(0, 7)}`,
    "/reports/realisation",
    `/reports/payments?fy=${fy}`,
    `/reports/refunds?fy=${issueFyOf(at(6, 18, "12:00"))}`,
    `/reports/revenue?fy=${fy}`,
    `/reports/revenue/clients?fy=${fy}&currency=INR`,
    "/reports/ageing",
    `/reports/pipeline?from=${isoDay(ago(300, "12:00"))}&to=${isoDay(END)}`,
    `/reports/care-hours?month=${month}`,
  ])
    expect(weight(await admin(path)) > weight(await nobody(path)), `${path} has nothing to show`);

  // A record's own pages show more than those of a bare one: the client who is new this month, a project just entered, an export with no reduction.
  const pairs: [full: string, bare: string][] = [
    ...[
      "",
      "/finance",
      "/activity",
      "/projects",
      "/care-plans",
      "/documents",
      "/invoices",
      `/statement?currency=INR&from=${isoDay(ago(365, "12:00"))}&to=${isoDay(END)}`,
    ].map((page): [string, string] => [
      `/clients/${clientOf(CLIENTS.kolmira).id}${page}`,
      `/clients/${clientOf(CLIENTS.pellucine).id}${page}`,
    ]),
    ...(await Promise.all(
      ["", "/notes", "/files"].map(
        async (page): Promise<[string, string]> => [
          `/projects/${await projectOf("id = (SELECT project_id FROM deeds WHERE status = 'signed')")}${page}`,
          `/projects/${await projectOf("status = 'planned' ORDER BY created_at DESC")}${page}`,
        ],
      ),
    )),
    [
      `/invoices/${await exported(true)}/realisation-reductions`,
      `/invoices/${await exported(false)}/realisation-reductions`,
    ],
  ];
  for (const [full, bare] of pairs)
    expect(weight(await admin(full)) > weight(await admin(bare)), `${full} has nothing to show`);

  const today = tiles(await admin("/dashboard"), await admin("/dashboard/usage"));
  const blank = tiles(await nobody("/dashboard"), await nobody("/dashboard/usage"));
  const newYear = issueFyOf(END) !== issueFyOf(ago(45, "12:00"));
  for (const [name, value] of Object.entries(today)) {
    // thin in the first weeks of a financial year, as "this month" is in a month's first days
    if (newYear && name.endsWith("this year")) continue;
    expect(value > (blank[name] as number), `Today: ${name} is empty`);
  }

  // The portal, for a full account, a long name, dollars, and a new client.
  const visit = async (key: keyof typeof CLIENTS) => {
    const client = clientOf(CLIENTS[key]);
    const mine = newToken();
    await db
      .prepare(
        "INSERT INTO client_sessions (id, contact_id, client_id, last_seen_at, idle_expires_at, abs_expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5)",
      )
      .bind(await tokenHash(mine), client.contacts[0], client.id, now, FAR)
      .run();
    return (path: string) => portalCall(`${PORTAL_COOKIE}=${mine}`, path, undefined, on);
  };
  const pages = ["/home", "/offers", "/invoices", "/receipts", "/projects", "/notes", "/files", "/profile"];
  const weigh = async (key: keyof typeof CLIENTS) => {
    const open = await visit(key);
    const found: Record<string, number> = {};
    for (const path of pages) {
      const res = await open(path);
      expect(res.status === 200, `portal ${key} ${path}: ${res.status}`);
      found[path] = weight(await res.json());
    }
    return found;
  };
  const fresh = await weigh("pellucine");
  for (const [key, empty] of [
    ["kolmira", ["/notes"]],
    ["ornavella", ["/notes"]],
    ["bramholt", []],
  ] as [keyof typeof CLIENTS, string[]][])
    for (const [path, found] of Object.entries(await weigh(key)))
      if (!empty.includes(path))
        expect(found > (fresh[path] as number), `portal ${key} ${path} has nothing to show`);
  const open = await visit("kolmira");
  const [theirs] = await read<{ id: string }>(
    "SELECT id FROM documents WHERE client_id = ?1 AND type = 'tax_invoice' AND status <> 'draft'",
    clientOf(CLIENTS.vastrelle).id,
  );
  const [own] = await read<{ id: string }>(
    "SELECT id FROM documents WHERE client_id = ?1 AND type = 'tax_invoice' AND status <> 'draft'",
    clientOf(CLIENTS.kolmira).id,
  );
  expect((await open(`/invoices/${own?.id}`)).status === 200, "client 1 can't open its own invoice");
  expect((await open(`/invoices/${theirs?.id}`)).status === 404, "client 1 can open client 2's invoice");
}

/** What each tile of Today shows, by name. */
function tiles(dashboard: J, usage: J): Record<string, number> {
  const t = dashboard.tiles ?? {};
  const f = t.finance ?? {};
  return {
    "open leads": t.leads?.open ?? 0,
    "leads of the last 7 days": t.leads?.newLast7Days ?? 0,
    "overdue follow-ups": t.leads?.overdue?.count ?? 0,
    pipeline: weight(t.pipelineValue),
    "invoiced this year": weight(f.invoiced?.fy),
    outstanding: weight(f.outstanding),
    ageing: weight(f.overdue?.ageing),
    proformas: weight(f.proformasAwaiting),
    "exports past their last day":
      (f.exports?.counts?.gstOverdue ?? 0) + (f.exports?.counts?.femaOverdue ?? 0),
    "collected this year": weight(f.collected?.fy),
    usage: weight(usage),
  };
}

export async function checkSample(made: Export): Promise<void> {
  await load(made);
  // Each check runs whatever the one before it found, so one run names everything that is wrong.
  for (const check of [
    counts,
    quietFailures,
    seals,
    () => files(made.objects),
    () => words(made.data),
    () => screens(made),
  ])
    await check().catch((e) => problems.push(`${check.name}: ${e.message}`));
  if (problems.length > 0)
    throw new Error(`the sample is not what it should be:\n- ${problems.join("\n- ")}`);
}
