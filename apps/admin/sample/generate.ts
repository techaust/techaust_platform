// `pnpm sample:data`, the generation (docs/runs/p0c-sample-data.md): runs the plan step by step through the real routes, queue consumers and RPC entrypoints
// of the admin, portal and jobs Workers, in one workerd with `Date` faked, then exports the database and both buckets to .wrangler/sample-build. Started only
// by scripts/sample-data.mjs through vitest.sample.config.ts. Any refused step or retried message fails the run, and a failed run writes no manifest.
import { applyD1Migrations, createExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { newToken, PORTAL_ABS_MS, PORTAL_COOKIE, PORTAL_IDLE_MS, tokenHash } from "@techaust/auth";
import { POSTAL_ADDRESS } from "@techaust/core/company";
import { uuidv7 } from "@techaust/core/ids";
import { seedStatements } from "@techaust/db";
import { it, vi } from "vitest";
import { drawSampleSignature } from "../e2e/sample-signature.ts";
import { GatewayEvents, PortalPayments } from "../worker/finance.ts";
import { stubIdsOf } from "../worker/gateway/config.ts";
import { BillingJobs, GatewayAdvance } from "../worker/invoicing.ts";
import { eventRow } from "../worker/test-gateway.ts";
import {
  type CallInit,
  call,
  one,
  rows,
  sendTo,
  sessionFor,
  type TestSession,
  withEnv,
} from "../worker/test-helpers.ts";
import { issueBodyOf, type J } from "../worker/test-invoices.ts";
import { dbNow, endOf, goTo, monthsBefore, newClock, simulated, sync } from "./clock.ts";
import { BANK_INR, COMPANY, KOLMIRA, PORTAL_SIGN_INS, STAFF } from "./plan.ts";

// The portal and jobs Workers, typed by hand so their `Env` stays out of the admin type check.
const portal = (await import("../../portal/worker/index.ts" as string)).default as Parameters<
  typeof sendTo
>[0];
const { handleQueue } = (await import("../../jobs/src/queue.ts" as string)) as {
  handleQueue: (batch: unknown, env: Env) => Promise<void>;
};

const IP = "203.0.113.20";

const clock = newClock();
const runDay = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const at = monthsBefore(runDay);
const isoDay = (ms: number) => new Date(ms + 330 * 60_000).toISOString().slice(0, 10);

// ---- the four Workers on one env --------------------------------------------------------------------------------------------------------

const waiting: { queue: string; body: unknown }[] = [];
const producer = (queue: string) => {
  const send = async (body: unknown, options?: { delaySeconds?: number }) => {
    if (options?.delaySeconds) throw new Error(`a delayed message on ${queue}: ${JSON.stringify(body)}`);
    waiting.push({ queue, body: structuredClone(body) });
  };
  return {
    send,
    sendBatch: async (messages: { body: unknown; delaySeconds?: number }[]) => {
      for (const m of messages) await send(m.body, m);
    },
  };
};

const over: Record<string, unknown> = {
  EMAIL_QUEUE: producer("techaust-local-email"),
  PDF_QUEUE: producer("techaust-local-pdf"),
  LEADS_QUEUE: producer("techaust-local-leads"),
  BROWSER: {
    quickAction: (_kind: string, options: unknown) =>
      env.RENDER.fetch("http://render/", { method: "POST", body: JSON.stringify(options) }),
  },
};
const e = withEnv(env, over);
// The real entrypoint classes, in process: the same id checks and answers as over a service binding.
const ctx = createExecutionContext() as unknown as ConstructorParameters<typeof BillingJobs>[0];
over.ADMIN_JOBS = new BillingJobs(ctx, e);
over.ADMIN_ADVANCE = new GatewayAdvance(ctx, e);
over.ADMIN_GATEWAY = new GatewayEvents(ctx, e);
over.ADMIN_PAY = new PortalPayments(ctx, e);

/** Hands every waiting message to the jobs Worker, one at a time as its queues do, until none is left. */
async function drain(): Promise<void> {
  for (let m = waiting.shift(); m; m = waiting.shift()) {
    sync(clock);
    const { queue, body } = m;
    const retry = () => {
      throw new Error(`the jobs Worker asked to retry ${queue} ${JSON.stringify(body)}`);
    };
    const message = { id: uuidv7(), timestamp: new Date(), attempts: 1, body, ack: () => {}, retry };
    await handleQueue({ queue, messages: [message], ackAll: () => {}, retryAll: retry }, e);
  }
}

const HEADERS = {
  "CF-Connecting-IP": IP,
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/142.0.0.0",
};

/** A route's answer after everything it queued has run. Anything but a 2xx fails the run. */
async function finished(what: string, res: Response): Promise<J> {
  if (!res.ok) throw new Error(`${new Date().toISOString()} ${what}: ${res.status} ${await res.text()}`);
  const json = res.headers.get("Content-Type")?.includes("application/json");
  const body = json ? ((await res.json()) as J) : {};
  if (!json) await res.arrayBuffer();
  await drain();
  return body;
}

/** One request a staff member makes in the admin. */
async function staff(who: TestSession, path: string, init: CallInit = {}): Promise<J> {
  sync(clock);
  return finished(path, await call(path, { cookie: who.cookie, headers: HEADERS, ...init }, e));
}

/** A client's contact signed in to the portal (the session row as the portal's own tests write it), and the requests they make. */
async function signedIn(clientId: string, contactId: string) {
  sync(clock);
  const token = newToken();
  const now = Date.now();
  await env.DB.prepare(
    "INSERT INTO client_sessions (id, contact_id, client_id, last_seen_at, idle_expires_at, abs_expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
  )
    .bind(await tokenHash(token), contactId, clientId, now, now + PORTAL_IDLE_MS, now + PORTAL_ABS_MS)
    .run();
  return async (path: string, body?: unknown): Promise<J> => {
    sync(clock);
    const init = {
      method: body === undefined ? "GET" : "POST",
      headers: {
        ...HEADERS,
        Cookie: `${PORTAL_COOKIE}=${token}`,
        Origin: "https://portal.example",
        "Content-Type": "application/json",
      },
      body: body === undefined ? null : JSON.stringify(body),
    };
    return finished(`portal ${path}`, await sendTo(portal, `https://portal.example/api/v1${path}`, init, e));
  };
}

/** Far past every simulated moment: staff sessions and step-ups never end during a run (the sessions are not exported). */
const FAR = 4_000_000_000_000;

/** Moves to the next simulated moment, with every staff member still signed in (each request pulls a session's idle end back to 12 hours). */
async function on(when: number): Promise<void> {
  await goTo(clock, when);
  await env.DB.prepare("UPDATE staff_sessions SET idle_expires_at = ?1, abs_expires_at = ?1").bind(FAR).run();
}

// ---- the steps ------------------------------------------------------------------------------------------------------------------------------

async function company() {
  await on(at(13, 1, "10:00"));
  await env.DB.batch(seedStatements().map((s) => env.DB.prepare(s)));
  const owner = await sessionFor("owner", { ...STAFF.owner, stepUp: FAR });
  const member = await sessionFor("staff", STAFF.staff);

  const group = await staff(owner, "/settings/groups/company");
  await staff(owner, "/settings/groups/company", {
    method: "PUT",
    body: {
      version: group.version,
      value: { ...group.value, ...COMPANY, address: POSTAL_ADDRESS, principalPlace: POSTAL_ADDRESS },
    },
  });
  const deflated = async (raw: Uint8Array) =>
    new Uint8Array(
      await new Response(
        new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate")),
      ).arrayBuffer(),
    );
  let raw = new Uint8Array();
  drawSampleSignature((r) => {
    raw = new Uint8Array(r);
    return r;
  });
  const zipped = await deflated(raw);
  await staff(owner, "/settings/signature", { method: "PUT", raw: drawSampleSignature(() => zipped) });
  await staff(owner, "/settings/bank/INR", {
    method: "PUT",
    body: { ...BANK_INR, accountNoAgain: BANK_INR.accountNo },
  });
  return { owner, member };
}

/** Issues a draft invoice and emails it to `contactIds`. */
async function issueAndSend(owner: TestSession, id: string, contactIds: string[]): Promise<void> {
  await staff(owner, `/invoices/${id}/issue`, { body: await issueBodyOf(id) });
  await staff(owner, `/invoices/${id}/send`, { body: { contactIds } });
}

/** Client 1, the full happy path: a proposal accepted in the portal, its project, one invoice paid by bank transfer and one online. */
async function kolmira({ owner, member }: Awaited<ReturnType<typeof company>>) {
  await on(at(12, 5, "11:00"));
  const made = await staff(member, "/clients", { body: KOLMIRA.client });
  const clientId = made.id as string;
  const director = made.contactId as string;
  const accounts = (await staff(member, `/clients/${clientId}/contacts`, { body: KOLMIRA.accounts }))
    .id as string;
  const { client } = await staff(owner, `/clients/${clientId}`);
  await staff(owner, `/clients/${clientId}/billing`, {
    method: "PATCH",
    body: { expectedUpdatedAt: client.updatedAt, billingAddress: KOLMIRA.billingAddress },
  });

  // The proposal: drafted from the catalogue, its own sections written, sent, read and accepted in the portal.
  const { title, service, written } = KOLMIRA.proposal;
  const item = await one<{ id: string }>("SELECT id FROM catalogue_items WHERE code = ?", service);
  const proposal = await staff(member, "/documents", {
    body: {
      type: "proposal",
      clientId,
      contactId: director,
      title,
      services: [{ catalogueItemId: item?.id }],
    },
  });
  const draft = await staff(member, `/documents/${proposal.id}`);
  const saved = await staff(member, `/documents/${proposal.id}`, {
    method: "PATCH",
    body: {
      expectedUpdatedAt: draft.updatedAt,
      sections: draft.sections.map((x: J) => ({
        id: x.id,
        kind: x.kind,
        title: x.title,
        hidden: false,
        bodyMd: (written as Record<string, string>)[x.kind] ?? x.bodyMd,
      })),
    },
  });
  await on(at(12, 6, "10:30"));
  await staff(owner, `/documents/${proposal.id}/send`, {
    body: { expectedUpdatedAt: saved.updatedAt, contactIds: [director] },
  });
  await on(at(12, 7, "16:20"));
  const reading = await signedIn(clientId, director);
  await reading(`/offers/${proposal.id}`);
  await on(at(12, 9, "12:05"));
  const accepting = await signedIn(clientId, director);
  await accepting(`/offers/${proposal.id}/accept`, { typedName: KOLMIRA.client.contact.name, agree: true });
  await accepting(`/offers/${proposal.id}/certificate`);

  // The project, and its first instalment: a proforma paid by bank transfer, so the Owner issues the tax invoice for the payment received.
  await on(at(12, 10, "10:15"));
  const { projectId, draftId } = await staff(member, `/documents/${proposal.id}/start-project`, { body: {} });
  await describe(member, draftId, `${title}, on acceptance`);
  await issueAndSend(owner, draftId, [director, accounts]);
  await on(at(12, 14, "17:40"));
  await staff(member, `/projects/${projectId}/status`, { body: { to: "active" } });
  const proforma = await staff(owner, `/invoices/${draftId}`);
  await staff(owner, `/invoices/${draftId}/advance-invoice`, {
    body: {
      expectedProformaUpdatedAt: proforma.updatedAt,
      amountMinor: proforma.balanceMinor,
      receivedOn: isoDay(at(12, 14, "12:00")),
      reference: "SAMPLENEFT0000101",
      mode: "neft",
    },
  });
  const { milestones } = await staff(member, `/projects/${projectId}`);

  // The midpoint: an invoice paid by bank transfer, recorded by Staff and confirmed by the Owner.
  await on(at(11, 12, "11:30"));
  const midpoint = await billMilestone(member, clientId, milestones[1].id, `${title}, midpoint`);
  await issueAndSend(owner, midpoint, [accounts]);
  await on(at(11, 17, "15:10"));
  const due = (await staff(member, `/invoices/${midpoint}`)).balanceMinor as number;
  const paymentId = uuidv7();
  await staff(member, "/payments", {
    body: {
      id: paymentId,
      clientId,
      kind: "payment",
      currency: "INR",
      amountMinor: due,
      receivedOn: isoDay(at(11, 17, "12:00")),
      mode: "rtgs",
      reference: "SAMPLERTGS0000102",
      allocations: [{ documentId: midpoint, amountMinor: due }],
    },
  });
  await on(at(11, 17, "18:30"));
  const { payment } = await staff(owner, `/payments/${paymentId}`);
  await staff(owner, `/payments/${paymentId}/verify`, {
    body: { decision: "confirm", expectedRecordedAt: payment.recordedAt },
  });

  // Delivery, in the next financial year: an invoice the client opens in the portal and pays online.
  await on(at(8, 20, "12:00"));
  const delivery = await billMilestone(member, clientId, milestones[2].id, `${title}, on delivery`);
  await issueAndSend(owner, delivery, [accounts]);
  await on(at(8, 22, "11:15"));
  const paying = await signedIn(clientId, accounts);
  const open = await paying(`/invoices/${delivery}`);
  await paying(`/invoices/${delivery}/pay`, { amountMinor: open.document.balanceMinor });
  await payOnline(delivery);
}

/** Words the one line of a draft made from a milestone (its amounts stay the milestone's). */
async function describe(member: TestSession, id: string, description: string): Promise<void> {
  const draft = await staff(member, `/invoices/${id}`);
  const { id: lineId, sac, gstRateBp, qtyMilli, unit, rateMinor } = draft.lines[0];
  await staff(member, `/invoices/${id}`, {
    method: "PATCH",
    body: {
      expectedUpdatedAt: draft.updatedAt,
      lines: [{ id: lineId, description, sac, gstRateBp, qtyMilli, unit, rateMinor }],
    },
  });
}

/** A project's milestone marked ready and drafted as an invoice: the draft's id. */
async function billMilestone(member: TestSession, clientId: string, milestoneId: string, words: string) {
  await staff(member, `/milestones/${milestoneId}/status`, { body: { to: "ready_to_bill" } });
  const { id } = await staff(member, "/invoices", { body: { clientId, fromMilestoneId: milestoneId } });
  await describe(member, id, words);
  return id as string;
}

/** Razorpay's webhook for the document's open link, as the jobs hook stores and queues it; the local simulator then answers that the link was paid. */
async function payOnline(documentId: string): Promise<void> {
  sync(clock);
  const checkout = await one<{ id: string; amount_minor: number }>(
    "SELECT id, amount_minor FROM checkout_sessions WHERE document_id = ? AND status = 'live'",
    documentId,
  );
  if (!checkout) throw new Error(`no open payment link for ${documentId}`);
  const { linkId, paymentId } = stubIdsOf(checkout.id, checkout.amount_minor);
  await producer("techaust-local-leads").send({
    kind: "gateway.event",
    eventId: await eventRow(linkId, paymentId),
  });
  await drain();
}

// ---- the export -----------------------------------------------------------------------------------------------------------------------------

/** Never exported: live sign-in state (§4). */
const EMPTIED = new Set([
  "staff_sessions",
  "staff_invites",
  "staff_recovery_codes",
  "staff_known_devices",
  "staff_signin_pending",
  "client_sessions",
  "magic_link_tokens",
  "auth_attempts",
]);
/** Columns the product fills only from the Worker's clock with a time that may be after the run (an expiry, a reminder's day): never mapped. */
const AHEAD = new Set(["expires_at", "due_at"]);

const save = async (name: string, body: BodyInit) => {
  const res = await env.SINK.fetch(`http://sink/${name}`, { method: "PUT", body });
  if (!res.ok) throw new Error(`could not write ${name}: ${res.status}`);
};

/** Fails on a JSON text that holds a time at or after the run's start: a database-clock value inside a seal or a summary, which no mapping may touch. */
function checkJson(where: string, text: string, realStart: number): void {
  if (!/^\s*[[{]/.test(text)) return;
  JSON.parse(text, (key, v) => {
    if (typeof v === "number" && v >= realStart)
      throw new Error(`${where} holds the database clock's time at "${key}"`);
    return v;
  });
}

async function exportAll(): Promise<void> {
  const db = env.DB;
  const until = await dbNow(db);
  const realStart = clock.moves[0]?.real as number;
  const literal = (where: string, column: string, v: unknown): string => {
    if (v === null) return "NULL";
    if (typeof v === "number") {
      if (AHEAD.has(column)) return String(v);
      if (v > until) throw new Error(`${where} holds a time after the run: ${v}`);
      return String(simulated(v, clock.moves));
    }
    if (typeof v !== "string") throw new Error(`${where}: a value the export can't write`);
    checkJson(where, v, realStart);
    return `'${v.replaceAll("'", "''")}'`;
  };

  const schema = await rows<{ type: string; name: string; sql: string }>(
    "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY rowid",
  );
  const of = (type: string) => schema.filter((o) => o.type === type);
  const out = of("table").map((o) => `${o.sql};`);
  let largest = 0;
  for (const { name } of of("table")) {
    if (EMPTIED.has(name)) continue;
    for (const row of await rows(`SELECT * FROM "${name}" ORDER BY rowid`)) {
      const columns = Object.keys(row);
      const values = columns.map((c) => literal(`${name}.${c}`, c, row[c]));
      const insert = `INSERT INTO "${name}" (${columns.map((c) => `"${c}"`).join(", ")}) VALUES (${values.join(", ")});`;
      largest = Math.max(largest, new TextEncoder().encode(insert).byteLength);
      out.push(insert);
    }
  }
  for (const type of ["index", "view", "trigger"]) out.push(...of(type).map((o) => `${o.sql};`));
  await save("export.sql", `${out.join("\n")}\n`);

  const objects: { bucket: string; key: string; contentType: string; file: string }[] = [];
  for (const [bucket, store] of [
    ["DOCS", env.DOCS],
    ["FILES", env.FILES],
  ] as const) {
    let cursor: string | undefined;
    do {
      const page = await store.list(cursor ? { cursor } : {});
      for (const { key } of page.objects) {
        const object = (await store.get(key)) as R2ObjectBody;
        const contentType = object.httpMetadata?.contentType as string;
        const bytes = await object.arrayBuffer();
        if (contentType === "application/json")
          checkJson(`${bucket}/${key}`, new TextDecoder().decode(bytes), realStart);
        const file = `r2/${objects.length + 1}.bin`;
        await save(file, bytes);
        objects.push({ bucket, key, contentType, file });
      }
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
  }

  const documents = await rows("SELECT type, status, count(*) AS n FROM documents GROUP BY type, status");
  // The manifest is written last: without it scripts/sample-data.mjs takes nothing from the build folder.
  await save(
    "manifest.json",
    JSON.stringify(
      { runDay, documents, portal: PORTAL_SIGN_INS, largestStatement: largest, objects },
      null,
      2,
    ),
  );
}

// ---- the run --------------------------------------------------------------------------------------------------------------------------------

it("generates the sample data", async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  await kolmira(await company());
  await on(endOf(runDay));
  await exportAll();
  vi.useRealTimers();
});
