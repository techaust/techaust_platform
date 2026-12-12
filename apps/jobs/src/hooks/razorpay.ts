// The Razorpay webhook (M6.2; JOB-HOOK-01..03, ADM-PAY-02; run file D, L8, L9, L14): `POST /razorpay` only. In order, each refusal before any D1 write unless said:
//   1. a JSON content type, else 415; a body of at most 64 KiB, read as a stream, else 413;
//   2. the secret set, else 503 `hook_unconfigured` (nothing written);
//   3. a signature header of 64 hex characters, else 400 `signature_missing` (NOT counted: anyone can send no header);
//   4. HMAC-SHA256 over the RAW bytes received with the current secret, then the previous one (`verifyRazorpaySignature`, constant time); a failure is 400
//      `signature_invalid` and counts one failure in the clock-hour window (capped at 50; one owners' bell at 5; never per address: RB-12 OPEN);
//   5. the event id: Razorpay's `x-razorpay-event-id` header (1 to 64 of `A-Z a-z 0-9 _`), else `sha256:` of the body (the header is not signed, so the real
//      idempotency is the payment row `rzp_<id>` and the unique `provider_payment_id`);
//   6. one parse (a handled type that fails it is kept from a lenient read: its name and link id; early check 2, finding 3); a type we do not handle is stored
//      `ignored` (200); otherwise `INSERT ... ON CONFLICT DO NOTHING` and the row's state read in the same batch;
//      a new row, or one still `received`, is queued as `gateway.event` on the leads queue (L9: no new hosted queue); 200 `{ok: true}`. A queue failure is a 500
//      with the row kept (Razorpay retries; the sweep is the safety net);
//   7. P7 (the analyst's Phase 7 finding 5): before 6's insert, an event whose environment mark (`notes.techaust_env` of the link, else of the payment: core
//      `razorpayEnvMarkOf`) names ANOTHER environment (staging and production share one sandbox account and both webhooks get every event) is stored at once as
//      `ignored` with outcome `other_env` and the event name and mark only, never queued: no ledger write, no review item, no bell; one log line
//      (`hook.other_env`, no id). An event with no mark (a link made before P7) keeps the path above.
// Never logged: the body, the signature, the secret, or anything personal; the row keeps whitelisted facts only (L8; Settled by the lead on the safest reading,
// 2026-11-01 (08-C RB-40)). CPU (JOB-HOOK-03, ≤ 5 ms p99): one HMAC over at most 64 KiB, one parse, two D1 statements, one send; the key is imported once per
// isolate and the code warmed at start-up (`warmRazorpayHook`).

import { readBodyCapped } from "@techaust/core/body";
import { uuidv7 } from "@techaust/core/ids";
import { envMarkVerdict } from "@techaust/core/payments";
import {
  eventFacts,
  fallbackEventId,
  lenientRazorpayFacts,
  parseRazorpayEvent,
  RAZORPAY_EVENT_TYPES,
  razorpayEnvMarkOf,
  razorpayEventIdOf,
  verifyRazorpaySignature,
} from "@techaust/core/razorpay";
import {
  RAZORPAY_REFUND_EVENTS,
  razorpayRefundEventFacts,
  refundFactsRecord,
} from "@techaust/core/refund-gateways";
import {
  hookFailureKey,
  hookFailureStatements,
  OTHER_ENV_OUTCOME,
  WEBHOOK_EVENT_IGNORED_SQL,
  WEBHOOK_EVENT_INSERT_SQL,
  WEBHOOK_EVENT_STATE_SQL,
} from "@techaust/db/gateway";
import { logEvent } from "../log.ts";
import { answer, strictUtf8 as decoder, HOOK_MAX_BYTES, refuse, secretOf } from "./shared.ts";

export { HOOK_MAX_BYTES };

const SIG = /^[0-9a-fA-F]{64}$/;
/** The owners' bell at the fifth failure in a window (07-ZI S22; staff words approved by the lead under the owner's delegation). */
export const BELL_SIGNATURES =
  "Razorpay webhook signatures failed 5 times in an hour. Check the webhook secret.";

type HookEnv = { DB: D1Database; LEADS_QUEUE: Queue; ENVIRONMENT?: string };

/** Whether this isolate answered a webhook yet (the `f: 1` first-run marker of the staging CPU gate; CPU diagnosis lead decision 4). */
let answeredOnce = false;

/**
 * `POST /razorpay`. `now` for tests. One log line per call (early check 2, finding 15): `{ev: "hook", p: "razorpay", s: <status>, f: 1 on this isolate's first}`,
 * never an id, the body or a header, so the staging reading can tell a first run from a warm one.
 */
export async function razorpayHook(req: Request, env: HookEnv, now = Date.now()): Promise<Response> {
  const f = answeredOnce ? undefined : 1;
  answeredOnce = true;
  let status = 500;
  try {
    const res = await handleHook(req, env, now);
    status = res.status;
    return res;
  } finally {
    console.log(JSON.stringify({ ev: "hook", p: "razorpay", s: status, ...(f ? { f } : {}) }));
  }
}

async function handleHook(req: Request, env: HookEnv, now: number): Promise<Response> {
  const type = req.headers.get("content-type") ?? "";
  if (!/^application\/json(\s*;|$)/i.test(type)) return refuse(415, "unsupported_media_type");
  const raw = await readBodyCapped(req, HOOK_MAX_BYTES);
  if (raw === null) return refuse(413, "payload_too_large");
  const secret = secretOf(env, "RAZORPAY_WEBHOOK_SECRET");
  if (!secret) return refuse(503, "hook_unconfigured");
  const sig = req.headers.get("x-razorpay-signature") ?? "";
  if (!SIG.test(sig)) return refuse(400, "signature_missing");
  if (
    !(await verifyRazorpaySignature(raw, sig, [secret, secretOf(env, "RAZORPAY_WEBHOOK_SECRET_PREVIOUS")]))
  ) {
    const key = hookFailureKey("razorpay", now);
    try {
      await env.DB.batch(
        hookFailureStatements(env.DB, {
          key,
          windowStart: now - (now % 3_600_000),
          bellTitle: BELL_SIGNATURES,
          bellLink: "/settings/gateways",
        }),
      );
    } catch {
      // A failed count never changes the answer.
    }
    logEvent("hook.signature_invalid", { provider: "razorpay" });
    return refuse(400, "signature_invalid");
  }
  let text: string;
  let obj: unknown;
  try {
    text = decoder.decode(raw);
    obj = JSON.parse(text);
  } catch {
    // Signed but not JSON: nothing to store; Razorpay is told it arrived (a retry would not help).
    logEvent("hook.invalid_body", { provider: "razorpay" });
    return answer(200, { ok: true });
  }
  const header = razorpayEventIdOf(req.headers.get("x-razorpay-event-id"));
  const eventId = header ?? (await fallbackEventId(text));
  if (!header) logEvent("hook.event_id_fallback", { provider: "razorpay" });
  const parsed = parseRazorpayEvent(obj, eventId);
  // M6.5 (L36; JOB-HOOK-01): a refund event keeps its whitelisted refund facts (the refund's and payment's ids, amount, currency, status, our receipt id).
  const refund = razorpayRefundEventFacts(obj);
  let name: string;
  let facts: Record<string, string | number>;
  if (refund) {
    name = refund.event;
    facts = refundFactsRecord(refund);
  } else if (parsed.ok) {
    name = parsed.value.name;
    facts = eventFacts(parsed.value);
  } else {
    // Early check 2, finding 3: a verified event of a handled type that the strict parse refused is KEPT (`received`, its name and a readable link id only);
    // the finance Worker re-fetches the link, or writes an `unreadable_event` review item. Anything else unreadable is only logged.
    const lenient = lenientRazorpayFacts(obj);
    logEvent("hook.invalid_event", { provider: "razorpay", kept: lenient ? 1 : 0 });
    if (!lenient) return answer(200, { ok: true });
    name = lenient.event;
    facts = lenient;
  }
  const handled =
    Object.hasOwn(RAZORPAY_EVENT_TYPES, name) ||
    (refund !== null && Object.hasOwn(RAZORPAY_REFUND_EVENTS, name));
  const rowId = uuidv7();
  // (7) P7: another environment's event is kept `ignored` and goes no further.
  const mark = razorpayEnvMarkOf(obj);
  if (envMarkVerdict(mark, secretOf(env, "ENVIRONMENT")) === "other") {
    logEvent("hook.other_env", { provider: "razorpay" });
    await env.DB.prepare(WEBHOOK_EVENT_IGNORED_SQL)
      .bind(
        rowId,
        "razorpay",
        eventId,
        name,
        now,
        OTHER_ENV_OUTCOME,
        JSON.stringify({ event: name, env: mark }),
      )
      .run();
    return answer(200, { ok: true });
  }
  const [, state] = await env.DB.batch([
    env.DB.prepare(WEBHOOK_EVENT_INSERT_SQL).bind(
      rowId,
      "razorpay",
      eventId,
      name,
      now,
      handled ? "received" : "ignored",
      JSON.stringify(facts),
    ),
    env.DB.prepare(WEBHOOK_EVENT_STATE_SQL).bind("razorpay", eventId),
  ]);
  const row = state?.results[0] as { id: string; status: string } | undefined;
  if (!handled || !row || row.status !== "received") return answer(200, { ok: true });
  try {
    await env.LEADS_QUEUE.send({ kind: "gateway.event", eventId: row.id });
  } catch {
    logEvent("hook.enqueue_failed", { provider: "razorpay" });
    return refuse(500, "enqueue_failed");
  }
  return answer(200, { ok: true });
}
