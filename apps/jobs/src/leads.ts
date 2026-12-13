// The leads consumer (FRM-02, FRM-05, FRM-06, ADM-LEAD-01 web leads). One message = one unit of work:
//   validate -> (redelivery? just make sure the emails are queued) -> in ONE db.batch(): count against the per-address
//   limits and insert the lead if both are within them -> queue the acknowledgement and the internal alert.
// A message over the limits creates no lead and no email; only a counter moved and a line without personal data is
// logged (keeping a spammer's details has no purpose under DPDP, docs/13 2026-10-23).
//
// Idempotency: the lead's id is derived from the message (ref as first made + submittedAt + ipHash), so a redelivery is
// found by id even after a reference clash gave the lead a different `ref`. Counting happens in the same transaction as
// the insert, so a retry of a message that already made its lead never counts again.

import {
  budgetBandLabel,
  type Currency,
  can,
  countryName,
  deleteAfterSql,
  type EmailMessage,
  generateLeadRef,
  LEAD_DUPLICATE_WINDOW_MS,
  type LeadMessage,
  labelOf,
  leadMessage,
  ROLES,
  stableId,
  TIMELINE_LABELS,
  TOOL_LABELS,
  uuidv7,
} from "@techaust/core";
import { firstNameOf } from "@techaust/core/offers";
import { withoutTrailingSlashes } from "@techaust/core/url";
import { CATALOGUE } from "@techaust/db/catalogue";
import { leadHashOrNull } from "./erasure.ts";
import { countStatements, limitKeys, withinLimitsSql } from "./form-limits.ts";
import { logEvent } from "./log.ts";

export type LeadResult = "created" | "duplicate" | "limited" | "invalid";

const NOT_SURE = "Not sure yet";
const GENERAL = "General enquiry";
const NOT_STATED = "not stated";

const serviceName = (code: string | undefined): string => {
  if (!code) return GENERAL;
  if (code === "not-sure") return NOT_SURE;
  // The seed's names use "&"; text the visitor reads says "and" (docs/07 §1).
  return (CATALOGUE.find((s) => s.code === code)?.name ?? code).replaceAll(" & ", " and ");
};

/**
 * The lead's row id: a UUIDv7 (time-ordered like every row id) whose random part is derived from the message's
 * identity (the reference as the web Worker made it, `submittedAt` and `ipHash`). The same message always gives the same
 * id, whatever reference the lead ended up with.
 */
export function leadId(m: Pick<LeadMessage, "ref" | "submittedAt" | "ipHash">): string {
  const digest = stableId(`lead:${m.ref}:${m.submittedAt}:${m.ipHash}`).replace(/-/g, "");
  const random = Uint8Array.from({ length: 10 }, (_, i) =>
    Number.parseInt(digest.slice(i * 2, i * 2 + 2), 16),
  );
  return uuidv7(m.submittedAt, random);
}

/** The values of the internal alert (docs/07 §8) with human labels: no raw codes. */
export function alertData(env: { ADMIN_URL: string }, m: LeadMessage, ref: string): Record<string, string> {
  const p = m.payload;
  const quote =
    m.kind === "quote" ? (m.payload as Extract<LeadMessage, { kind: "quote" }>["payload"]) : undefined;
  const currency: Currency | undefined = quote?.currency ?? m.currency;
  return {
    ref,
    service_name: serviceName(quote?.service),
    budget_band: quote ? budgetBandLabel(quote.currency, quote.budget) : NOT_STATED,
    country: quote ? countryName(quote.country) : NOT_STATED,
    name: p.name,
    email: p.email,
    phone: p.phone ?? "",
    company: p.company ?? "",
    timeline: quote ? labelOf(TIMELINE_LABELS, quote.timeline) : "",
    currency: currency ?? "",
    tools: quote ? quote.tools.map((t) => labelOf(TOOL_LABELS, t)).join(", ") : "",
    call_window: quote?.callWindow ?? "",
    message: quote?.goals ?? (m.payload as { message?: string }).message ?? "",
    source_page: m.sourcePage ?? "",
    type: m.type ?? "",
    plan: m.plan ?? "",
    // portal-10 D-C15: "Open in admin" opens the lead itself (`/leads/:id`, the bell's link; the stored id is `leadId(m)` whatever its reference)
    admin_url: `${withoutTrailingSlashes(env.ADMIN_URL)}/leads/${leadId(m)}`,
  };
}

function emailsFor(env: Env, m: LeadMessage, ref: string): EmailMessage[] {
  const data = alertData(env, m, ref);
  const entity = { type: "lead", id: ref };
  return [
    {
      template: "lead.acknowledgement",
      to: m.payload.email,
      data: {
        first_name: firstNameOf(m.payload.name),
        service_name: data.service_name ?? "",
        ref,
        cal_link: "",
      },
      entity,
    },
    { template: "lead.alert", to: env.LEAD_ALERT_TO, data, entity },
  ];
}

/** The roles that may read leads: they get the bell entry (ADM-G-09). Derived from the permission matrix, never listed twice. */
const LEAD_READERS = ROLES.filter((r) => can(r, "leads.read"));

/**
 * The bell entry for a new lead (ADM-G-09; wording 07-H section 2): one row per active member who may read leads, in the SAME
 * batch as the lead, and only if the lead exists. `INSERT OR IGNORE` on the unique (member, kind, lead): a redelivery adds nothing.
 */
function notifyStatement(env: Env, m: LeadMessage): D1PreparedStatement {
  const quote =
    m.kind === "quote" ? (m.payload as Extract<LeadMessage, { kind: "quote" }>["payload"]) : undefined;
  const id = leadId(m);
  const title = `New lead: ${m.payload.name}, ${serviceName(quote?.service)}`.slice(0, 200);
  const roles = LEAD_READERS.map((_, i) => `?${i + 4}`).join(", ");
  return env.DB.prepare(
    `INSERT OR IGNORE INTO notifications (id, user_id, kind, entity_type, entity_id, title, link)
     SELECT 'n_' || lower(hex(randomblob(16))), u.id, 'lead.new', 'lead', ?1, ?2, ?3 FROM staff_users u
     WHERE u.status = 'active' AND u.role IN (${roles}) AND EXISTS (SELECT 1 FROM leads WHERE id = ?1)`,
  ).bind(id, title, `/leads/${id}`, ...LEAD_READERS);
}

const clash = (e: unknown, column: string) =>
  new RegExp(`UNIQUE constraint failed: leads\\.${column}`).test(
    String(e) + String((e as Error)?.cause ?? ""),
  );

/** The insert, written as INSERT ... SELECT so it happens only while both counters are within their limits. */
function insertStatement(env: Env, m: LeadMessage, ref: string): D1PreparedStatement {
  const p = m.payload;
  const quote =
    m.kind === "quote" ? (m.payload as Extract<LeadMessage, { kind: "quote" }>["payload"]) : undefined;
  const [keyShort, keyDay] = limitKeys(m.ipHash);
  const rest = Array.from({ length: 20 }, (_, i) => `?${i + 3}`).join(", "); // ?3 .. ?22 (the last is the submission time)
  return env.DB.prepare(
    `INSERT INTO leads (id, ref, source, form_version, service_code, request_type, plan, budget_band, timeline,
       currency, message, tools, contact_name, contact_email, contact_phone, contact_company, contact_country,
       call_window, utm, source_page, referrer_host, consent, last_activity_at, delete_after, duplicate_of)
     SELECT ?1, ?2, 'web', ${rest}, ${deleteAfterSql("?22")},
       (SELECT id FROM leads WHERE contact_email = ?25 AND created_at >= ?26 AND created_at <= ?22 ORDER BY created_at DESC LIMIT 1)
     WHERE ${withinLimitsSql(23, 24)}`,
  ).bind(
    leadId(m),
    ref,
    m.formVersion,
    quote?.service ?? null,
    m.type ?? null,
    m.plan ?? null,
    quote?.budget ?? null,
    quote?.timeline ?? null,
    quote?.currency ?? m.currency ?? null,
    quote?.goals ?? (m.payload as { message?: string }).message ?? null,
    quote ? JSON.stringify(quote.tools) : null,
    p.name,
    p.email,
    p.phone ?? null,
    p.company ?? null,
    quote?.country ?? null,
    quote?.callWindow ?? null,
    JSON.stringify(m.utm),
    m.sourcePage ?? null,
    m.referrerHost ?? null,
    JSON.stringify({
      noticeVersion: m.noticeVersion,
      purposes: ["respond_to_enquiry", ...(p.marketing ? ["marketing_updates"] : [])],
      at: m.submittedAt,
      ipHash: m.ipHash,
      marketing: p.marketing,
      withdrawnAt: null,
    }),
    m.submittedAt,
    keyShort,
    keyDay,
    // FRM-04: the earlier lead with the same address within 30 days is linked, never merged (the form lower-cases the address).
    p.email,
    m.submittedAt - LEAD_DUPLICATE_WINDOW_MS,
  );
}

/**
 * M7.4 (A.3, FRM-05; Researched 2026-10-28, DPDP Act s.6, s.6(10) (08-C RB-28)): the lead's `grant` receipt, in the lead's own batch, with the keyed hash of the
 * address computed at insert (L23; Settled by the lead on the safest reading, 2026-11-06 (08-C RB-46)), so the proof outlives the lead purge. Written only
 * when the lead was (`EXISTS`), once per lead (a redelivery never reaches the batch).
 */
function receiptStatement(env: Env, m: LeadMessage, hash: string | null): D1PreparedStatement {
  const marketing = m.payload.marketing === true;
  return env.DB.prepare(
    `INSERT INTO consent_receipts (id, subject_hash, lead_id, contact_id, event, source, notice_version, purposes, marketing, ip_hash, at)
     SELECT lower(hex(randomblob(16))), ?1, ?2, NULL, 'grant', 'web_form', ?3, ?4, ?5, ?6, ?7
     WHERE EXISTS (SELECT 1 FROM leads WHERE id = ?2) AND NOT EXISTS (SELECT 1 FROM consent_receipts r WHERE r.lead_id = ?2 AND r.event = 'grant')`,
  ).bind(
    hash,
    leadId(m),
    m.noticeVersion,
    JSON.stringify(["respond_to_enquiry", ...(marketing ? ["marketing_updates"] : [])]),
    marketing ? 1 : 0,
    m.ipHash,
    m.submittedAt,
  );
}

export async function processLead(env: Env, body: unknown, now = Date.now()): Promise<LeadResult> {
  const parsed = leadMessage.safeParse(body);
  if (!parsed.success) {
    // Acknowledged, never retried: the same message would fail again.
    logEvent("lead.invalid_message", { issues: parsed.error.issues.length });
    return "invalid";
  }
  const m = parsed.data;
  const id = leadId(m);

  // A redelivery of a message that already made its lead: the lead stays and nothing is counted again; the emails
  // are queued again (the email consumer sends each (template, lead, recipient) once).
  const redelivered = async (): Promise<boolean> => {
    const existing = await env.DB.prepare("SELECT ref FROM leads WHERE id = ?1")
      .bind(id)
      .first<{ ref: string }>();
    if (!existing) return false;
    await env.EMAIL_QUEUE.sendBatch(emailsFor(env, m, existing.ref).map((body) => ({ body })));
    logEvent("lead.redelivered", { ref: existing.ref });
    return true;
  };
  if (await redelivered()) return "duplicate";

  // Early check 2, low 4: without the key the lead is still made (it is the enquiry); its receipt waits with a NULL hash for the nightly `consent.hash`.
  // The lead's emails stay fail-closed: the email consumer still needs the key to check the erased-address stop.
  const hash = await leadHashOrNull(env, m.payload.email);
  if (hash === null) logEvent("erasure.key_missing", { where: "lead", f: 1 });
  let ref = m.ref;
  for (let attempt = 0; ; attempt++) {
    try {
      // One transaction: count both windows, then insert only while both are within their limits.
      const results = await env.DB.batch([
        ...countStatements(env.DB, m.ipHash, now),
        insertStatement(env, m, ref),
        notifyStatement(env, m),
        receiptStatement(env, m, hash),
      ]);
      if ((results[2]?.meta.changes ?? 0) === 0) {
        logEvent("lead.rate_limited", { kind: m.kind });
        return "limited";
      }
      break;
    } catch (e) {
      // The same message was inserted by a concurrent delivery: it is a redelivery after all.
      if (clash(e, "id") && (await redelivered())) return "duplicate";
      if (!clash(e, "ref") || attempt >= 5) throw e;
      ref = generateLeadRef(); // the rare unique clash: a new reference, carried by the acknowledgement email
    }
  }
  await env.EMAIL_QUEUE.sendBatch(emailsFor(env, m, ref).map((body) => ({ body })));
  logEvent("lead.created", { ref, kind: m.kind, formVersion: m.formVersion });
  return "created";
}
