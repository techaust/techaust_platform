// The world a generation runs in (docs/runs/p0c-sample-data.md §3): the admin, portal and jobs Workers on one `env`, the queues between them, the simulated
// clock, and the requests staff and clients make. Everything goes through the product's own routes, consumers and RPC entrypoints.
import { createExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { newToken, PORTAL_ABS_MS, PORTAL_COOKIE, PORTAL_IDLE_MS, tokenHash } from "@techaust/auth";
import { uuidv7 } from "@techaust/core/ids";
import { GatewayEvents, PortalPayments } from "../worker/finance.ts";
import { BillingJobs, GatewayAdvance } from "../worker/invoicing.ts";
import { type CallInit, call, sendTo, type TestSession, withEnv } from "../worker/test-helpers.ts";
import type { J } from "../worker/test-invoices.ts";
import { DAY_MS, daysBefore, endOf, goTo, monthsBefore, newClock, sync } from "./clock.ts";

// The portal and jobs Workers, typed by hand so their `Env` stays out of the admin type check.
const portal = (await import("../../portal/worker/index.ts" as string)).default as Parameters<
  typeof sendTo
>[0];
const jobs = (await import("../../jobs/src/index.ts" as string)).default as {
  queue: (batch: unknown, env: Env) => Promise<void>;
  scheduled: (tick: unknown, env: Env, ctx: unknown) => Promise<void>;
  fetch: (request: Request, env: Env, ctx: unknown) => Promise<Response>;
};

export const clock = newClock();
/** The IST day of the run. `SAMPLE_RUN_DAY` is for one proof by hand (scripts/sample-data.mjs never passes it on). */
export const runDay = env.SAMPLE_RUN_DAY || new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
export const at = monthsBefore(runDay);
export const ago = daysBefore(runDay);
export const END = endOf(runDay);
/** The IST day of a moment, as the forms send it. */
export const isoDay = (ms: number) => new Date(ms + 330 * 60_000).toISOString().slice(0, 10);

/** A day as people write it: "14 January 2026". */
export const longDay = (ms: number) =>
  new Date(ms).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

/**
 * Care plans bill on one day of the month, chosen so the newest bill is three days old (a little more when that day is after the 28th): not yet due, the one
 * before it is 1 to 30 days overdue, and the one before that 31 to 60, on any run day.
 */
const newestBill = isoDay(ago(3, "12:00"));
export const BILLING_DAY = Math.min(28, Number(newestBill.slice(8)));
/** The bill `back` bills before the newest one. */
export const billOn = (back: number, time: string) => monthsBefore(newestBill)(back, BILLING_DAY, time);

// ---- the queues ------------------------------------------------------------------------------------------------------------------------------

const waiting: { queue: string; body: unknown; due: number }[] = [];
const producer = (queue: string) => {
  const send = async (body: unknown, options?: { delaySeconds?: number }) => {
    waiting.push({
      queue,
      body: structuredClone(body),
      due: Date.now() + (options?.delaySeconds ?? 0) * 1000,
    });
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
export const e = withEnv(env, over);
// The real entrypoint classes, in process: the same id checks and answers as over a service binding.
const ctx = createExecutionContext() as unknown as ConstructorParameters<typeof BillingJobs>[0];
over.ADMIN_JOBS = new BillingJobs(ctx, e);
over.ADMIN_ADVANCE = new GatewayAdvance(ctx, e);
over.ADMIN_GATEWAY = new GatewayEvents(ctx, e);
over.ADMIN_PAY = new PortalPayments(ctx, e);

/** Hands every message that is due to the jobs Worker, one at a time and in order as its queues do. A delayed one waits for its time (`moveTo`). */
async function drain(): Promise<void> {
  for (;;) {
    sync(clock);
    const next = waiting.findIndex((m) => m.due <= Date.now());
    if (next < 0) return;
    const [{ queue, body }] = waiting.splice(next, 1) as [(typeof waiting)[number]];
    const retry = () => {
      throw new Error(
        `${new Date().toISOString()} the jobs Worker asked to retry ${queue} ${JSON.stringify(body)}`,
      );
    };
    const message = { id: uuidv7(), timestamp: new Date(), attempts: 1, body, ack: () => {}, retry };
    await jobs.queue({ queue, messages: [message], ackAll: () => {}, retryAll: retry }, e);
  }
}

/** Puts a message on a queue and lets everything that follows from it run. */
export async function queued(queue: "leads" | "email" | "pdf", body: unknown): Promise<void> {
  sync(clock);
  await producer(`techaust-local-${queue}`).send(body);
  await drain();
}

/** The messages nobody has been handed yet: only ones whose own time is after the run's end may be left. */
export const undelivered = () => waiting.map(({ queue, body, due }) => ({ queue, body, due }));

/** An event from outside, straight to the jobs Worker's own hook. */
export async function hook(path: string, headers: Record<string, string>, body: unknown): Promise<void> {
  sync(clock);
  const request = new Request(`https://hooks.example${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const res = await jobs.fetch(request, e, ctx);
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  await drain();
}

// ---- time --------------------------------------------------------------------------------------------------------------------------------------

/** Far past every simulated moment: staff sessions and step-ups never end during a run (the sessions are not exported). */
export const FAR = 4_000_000_000_000;

/** One clock move, with every staff member still signed in (each request pulls a session's idle end back to 12 hours). A time already passed moves nothing. */
async function step(when: number): Promise<void> {
  if (clock.moves.length > 0 && when <= Date.now()) return;
  await goTo(clock, when);
  await env.DB.prepare("UPDATE staff_sessions SET idle_expires_at = ?1, abs_expires_at = ?1").bind(FAR).run();
}

/** Goes to `when`, delivering on the way every delayed message at its own time. */
export async function moveTo(when: number): Promise<void> {
  for (;;) {
    const due = Math.min(...waiting.map((m) => m.due));
    if (due > when) break;
    await step(due);
    await drain();
  }
  await step(when);
}

/** The jobs Worker's crons, every day at 03:30, 06:00 and 09:00 IST: the daily run, the care scan, and the alerts and reminders. */
export async function* crons(from: number): AsyncGenerator<number, void, void> {
  for (let day = from; day < END; day += DAY_MS)
    for (const [minutes, cron] of [
      [210, "0 22 * * *"],
      [360, "30 * * * *"],
      [540, "30 * * * *"],
    ] as const) {
      const scheduledTime = day + minutes * 60_000;
      yield scheduledTime;
      sync(clock);
      await jobs.scheduled({ cron, scheduledTime, noRetry: () => {} }, e, ctx);
      await drain();
    }
}

// ---- people ------------------------------------------------------------------------------------------------------------------------------------

const HEADERS = {
  "CF-Connecting-IP": "203.0.113.20",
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
export async function staff(who: TestSession, path: string, init: CallInit = {}): Promise<J> {
  sync(clock);
  return finished(
    path,
    await call(path, { cookie: who.cookie, ...init, headers: { ...HEADERS, ...init.headers } }, e),
  );
}

/** A client's contact signed in to the portal (the session row as the portal's own tests write it), and the requests they make. */
export async function signedIn(clientId: string, contactId: string) {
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
    return finished(`portal ${path}`, await portalCall(`${PORTAL_COOKIE}=${token}`, path, body));
  };
}

/** One request to the portal's API. */
export const portalCall = (cookie: string, path: string, body?: unknown, on: Env = e): Promise<Response> =>
  sendTo(
    portal,
    `https://portal.example/api/v1${path}`,
    {
      method: body === undefined ? "GET" : "POST",
      headers: {
        ...HEADERS,
        "CF-Connecting-IP": "203.0.113.84",
        Cookie: cookie,
        Origin: "https://portal.example",
        "Content-Type": "application/json",
      },
      body: body === undefined ? null : JSON.stringify(body),
    },
    on,
  );
