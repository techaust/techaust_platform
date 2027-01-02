// What people do in the sample (docs/runs/p0c-sample-data.md §4), each step through the real routes: the stories in clients-*.ts and office.ts are written in these.
import { env } from "cloudflare:workers";
import { uuidv7 } from "@techaust/core/ids";
import { generateLeadRef } from "@techaust/core/lead-ref";
import { setStubTransport, stubFetch, stubIdsOf } from "../worker/gateway/config.ts";
import { eventRow } from "../worker/test-gateway.ts";
import { one, sessionFor, type TestSession } from "../worker/test-helpers.ts";
import { issueBodyOf, type J } from "../worker/test-invoices.ts";
import { type ClientPlan, type Enquiry, type OfferPlan, STAFF } from "./plan.ts";
import { FAR, isoDay, queued, signedIn, staff } from "./world.ts";

export type People = Record<keyof typeof STAFF, TestSession>;

/** The staff rows and sessions (no route makes a member without an authenticator app). */
export async function hire(): Promise<People> {
  const session = (role: keyof typeof STAFF, stepUp: boolean | number = false) =>
    sessionFor(role, { ...STAFF[role], stepUp });
  return {
    owner: await session("owner", FAR),
    staff: await session("staff"),
    accountant: await session("accountant", FAR),
    sales: await session("sales"),
  };
}

const sha256 = async (bytes: Uint8Array) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

/** A small real PDF of a few lines: a bank's letter, a signed copy, a file in the vault. */
export async function paper(title: string, lines: string[]): Promise<Uint8Array> {
  const text = (s: string) => s.replaceAll("<", "");
  const html = `<html><body style="font:14px/1.6 sans-serif;margin:48px"><p style="color:#666">SAMPLE</p><h1 style="font-size:22px">${text(title)}</h1>${lines.map((l) => `<p>${text(l)}</p>`).join("")}</body></html>`;
  const res = await env.RENDER.fetch("http://render/", {
    method: "POST",
    body: JSON.stringify({ html, pdfOptions: { format: "a4" } }),
  });
  return new Uint8Array(await res.arrayBuffer());
}

/** An upload as the admin sends it: the bytes, and their name and hash in headers. */
export async function upload(
  who: TestSession,
  method: "POST" | "PUT",
  path: string,
  name: string,
  bytes: Uint8Array,
  headers: Record<string, string> = {},
): Promise<J> {
  return staff(who, path, {
    method,
    raw: bytes,
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(bytes.byteLength),
      "X-File-Name": encodeURIComponent(name),
      "X-File-Sha256": await sha256(bytes),
      ...headers,
    },
  });
}

// ---- enquiries and clients ----------------------------------------------------------------------------------------------------------------

/** A website form as its Worker hands it on: the lead's id. */
async function fromWebsite(kind: "quote" | "contact", email: string, payload: J): Promise<string> {
  const ref = generateLeadRef();
  await queued("leads", {
    kind,
    ref,
    ipHash: await sha256(new TextEncoder().encode(email)),
    formVersion: `${kind}-1`,
    noticeVersion: "0.3",
    sourcePage: `/${kind}`,
    utm: {},
    submittedAt: Date.now(),
    payload: { ...payload, email, marketing: false },
  });
  const lead = await one<{ id: string }>("SELECT id FROM leads WHERE ref = ?", ref);
  if (!lead) throw new Error(`the enquiry of ${email} made no lead`);
  return lead.id;
}

/** The quote form. */
export const enquire = ({ email, message, title: _title, ...q }: Enquiry & { title?: string }) =>
  fromWebsite("quote", email, {
    ...q,
    goals: message,
    tools: q.tools ?? [],
    currency: q.country === "IN" ? "INR" : "USD",
  });

/** The contact form. */
export const contactUs = ({
  email,
  name,
  company,
  message,
}: Pick<Enquiry, "email" | "name" | "company" | "message">) =>
  fromWebsite("contact", email, { name, message, ...(company ? { company } : {}) });

/** `proposal`: the draft a converted enquiry brings along. `contacts`: the first is the one who signs, the last the one who pays. */
export type Client = { id: string; contacts: string[]; proposal: string };

const clients = new Map<ClientPlan, Client>();
/** The client made from a plan, for the stories that aren't its own. */
export function clientOf(plan: ClientPlan): Client {
  const client = clients.get(plan);
  if (!client) throw new Error(`${plan.displayName} is not a client yet on ${new Date().toISOString()}`);
  return client;
}
const remember = (plan: ClientPlan, client: Client): Client => {
  clients.set(plan, client);
  return client;
};

const PORTAL = { portalAccess: true, canSeeFinance: true };

/** The billing address, which the finance side enters, and the accounts contact where there is one. */
async function completeClient(p: People, id: string, first: string, plan: ClientPlan): Promise<string[]> {
  const { client } = await staff(p.owner, `/clients/${id}`);
  await staff(p.owner, `/clients/${id}/billing`, {
    method: "PATCH",
    body: { expectedUpdatedAt: client.updatedAt, billingAddress: plan.billingAddress },
  });
  if (!plan.accounts) return [first];
  const body = { ...plan.accounts, ...PORTAL, isBilling: true };
  return [first, (await staff(p.staff, `/clients/${id}/contacts`, { body })).id];
}

/** An enquiry turned into a client, with the draft proposal that comes with it. */
export async function becomeClient(p: People, leadId: string, plan: ClientPlan): Promise<Client> {
  const { billingAddress: _address, contact, accounts, ...facts } = plan;
  const made = await staff(p.owner, `/leads/${leadId}/convert`, {
    body: { ...facts, billingContact: !accounts },
  });
  const [first] = (await staff(p.owner, `/clients/${made.clientId}`)).contacts;
  await staff(p.owner, `/contacts/${first.id}`, {
    method: "PATCH",
    body: { expectedUpdatedAt: first.updatedAt, title: contact.title, ...PORTAL },
  });
  return remember(plan, {
    id: made.clientId,
    contacts: await completeClient(p, made.clientId, first.id, plan),
    proposal: made.proposalId,
  });
}

/** A client added by hand. */
export async function addClient(p: People, plan: ClientPlan): Promise<Client> {
  const { billingAddress: _address, contact, accounts, ...facts } = plan;
  const made = await staff(p.staff, "/clients", {
    body: { ...facts, contact: { ...contact, ...PORTAL, isPrimary: true, isBilling: !accounts } },
  });
  return remember(plan, {
    id: made.id,
    contacts: await completeClient(p, made.id, made.contactId, plan),
    proposal: "",
  });
}

// ---- proposals and estimates --------------------------------------------------------------------------------------------------------------

const itemId = async (code: string) =>
  (await one<{ id: string }>("SELECT id FROM catalogue_items WHERE code = ?", code))?.id as string;

/** A new draft proposal or estimate with its own words, lines and schedule. */
export async function draftOffer(who: TestSession, client: Client, plan: OfferPlan): Promise<string> {
  const { id } = await staff(who, "/documents", {
    body: {
      type: plan.type ?? "proposal",
      clientId: client.id,
      contactId: client.contacts[0],
      title: plan.title,
      services: [
        {
          catalogueItemId: await itemId(plan.service),
          ...(plan.defaultLine ? { defaultLines: [plan.defaultLine] } : {}),
        },
      ],
    },
  });
  await editOffer(who, id, plan);
  return id;
}

/** Writes a draft offer: its title, words, lines, schedule and validity, as far as the plan gives them. */
export async function editOffer(who: TestSession, id: string, plan: Partial<OfferPlan>): Promise<void> {
  const draft = await staff(who, `/documents/${id}`);
  const words: Record<string, string> = { ...plan.words };
  const [first] = draft.lines;
  const body: J = { expectedUpdatedAt: draft.updatedAt };
  // The draft's texts were filled from the catalogue once. Whoever changes the schedule or the validity rewrites the sentence that names it, as here.
  if (plan.schedule)
    words.estimate = `Payment schedule: ${plan.schedule.map(([label, , pct]) => `${pct} %: ${label}`).join("; ")}`;
  const text = (x: J): string | null => {
    const written = words[x.kind] ?? x.bodyMd;
    return plan.validityDays
      ? written?.replace(/valid for \d+ days/, `valid for ${plan.validityDays} days`)
      : written;
  };
  body.sections = draft.sections.map((x: J) => ({
    id: x.id,
    kind: x.kind,
    title: x.title,
    hidden: words[x.kind] === undefined && x.hidden,
    bodyMd: text(x),
  }));
  if (plan.lines)
    body.lines = plan.lines.map((l, i) => ({
      ...(i === 0 ? { id: first.id, catalogueItemId: first.catalogueItemId } : {}),
      description: l.description,
      ...(l.detail ? { detail: l.detail } : {}),
      sac: first.sac,
      gstRateBp: 1800,
      qtyMilli: (l.qty ?? 1) * 1000,
      unit: l.unit ?? first.unit,
      rateMinor: l.rateMinor,
      ...(l.discount ? { discount: l.discount } : {}),
    }));
  if (plan.schedule)
    body.schedule = plan.schedule.map(([label, trigger, pct, detail]) => ({
      label,
      trigger,
      pctBp: pct * 100,
      ...(detail ? { detail } : {}),
    }));
  body.fields = {
    ...(plan.title ? { title: plan.title } : {}),
    ...(plan.validityDays ? { validityDays: plan.validityDays } : {}),
    ...(plan.exportMode ? { exportMode: plan.exportMode } : {}),
  };
  await staff(who, `/documents/${id}`, { method: "PATCH", body });
}

/** Sends a draft offer to contacts; the PDF and the emails follow. */
export async function sendOffer(who: TestSession, id: string, contactIds: string[]): Promise<void> {
  const { updatedAt } = await staff(who, `/documents/${id}`);
  await staff(who, `/documents/${id}/send`, { body: { expectedUpdatedAt: updatedAt, contactIds } });
}

/** The client reads the offer in the portal; `accept` types the name, `decline` gives the reason. */
export async function readOffer(client: Client, id: string, contact = 0) {
  const portal = await signedIn(client.id, client.contacts[contact] as string);
  await portal(`/offers/${id}`);
  return {
    accept: async (typedName: string) => {
      await portal(`/offers/${id}/accept`, { typedName, agree: true });
      await portal(`/offers/${id}/certificate`);
    },
    decline: (reason: string, note?: string) =>
      portal(`/offers/${id}/decline`, { reason, ...(note ? { note } : {}) }),
  };
}

// ---- projects ---------------------------------------------------------------------------------------------------------------------------------

export type Project = { id: string; milestones: J[]; draftId: string | null };

/** The project of an accepted proposal, active, with its milestones named and dated. */
export async function startProject(
  p: People,
  proposalId: string,
  names: readonly (readonly [title: string, due: string])[],
): Promise<Project> {
  const made = await staff(p.staff, `/documents/${proposalId}/start-project`, { body: {} });
  const { project, milestones } = await staff(p.staff, `/projects/${made.projectId}`);
  for (const [i, [title, dueDate]] of names.entries()) {
    // The first instalment's milestone already has its document, so its words are fixed.
    if (milestones[i].documentId) continue;
    await staff(p.staff, `/milestones/${milestones[i].id}`, {
      method: "PATCH",
      body: { expectedUpdatedAt: milestones[i].updatedAt, title, dueDate },
    });
  }
  await staff(p.staff, `/projects/${project.id}`, {
    method: "PATCH",
    body: {
      expectedUpdatedAt: project.updatedAt,
      startDate: isoDay(Date.now()),
      targetDate: names.at(-1)?.[1] ?? null,
      ownerId: p.staff.id,
    },
  });
  await staff(p.staff, `/projects/${project.id}/status`, { body: { to: "active" } });
  return { id: project.id, milestones, draftId: made.draftId };
}

export const complete = (p: People, project: Project) =>
  staff(p.staff, `/projects/${project.id}/status`, { body: { to: "completed" } });

// ---- invoices ---------------------------------------------------------------------------------------------------------------------------------

export type Line = { description: string; detail?: string; qty?: number; unit?: string; rateMinor: number };
/** A dollar document's rate, always the supply day's own and marked as made up (§6). */
export const fx = (rate: string) => ({
  rate,
  date: isoDay(Date.now()),
  source: "OTHER",
  sourceNote: "made-up sample rate",
});

/** Writes a draft's lines (the service's own SAC stays) and fields. */
export async function editInvoice(
  who: TestSession,
  id: string,
  change: { lines?: Line[]; words?: string; fields?: J },
): Promise<void> {
  const draft = await staff(who, `/invoices/${id}`);
  const [first] = draft.lines;
  const body: J = { expectedUpdatedAt: draft.updatedAt };
  if (change.fields) body.fields = change.fields;
  if (change.words) {
    const { id: lineId, sac, gstRateBp, qtyMilli, unit, rateMinor } = first;
    body.lines = [{ id: lineId, description: change.words, sac, gstRateBp, qtyMilli, unit, rateMinor }];
  }
  if (change.lines)
    body.lines = change.lines.map((l, i) => ({
      ...(i === 0 ? { id: first.id, catalogueItemId: first.catalogueItemId } : {}),
      description: l.description,
      ...(l.detail ? { detail: l.detail } : {}),
      sac: first.sac,
      gstRateBp: first.gstRateBp,
      qtyMilli: (l.qty ?? 1) * 1000,
      unit: l.unit ?? "fixed",
      rateMinor: l.rateMinor,
    }));
  await staff(who, `/invoices/${id}`, { method: "PATCH", body });
}

/** A draft invoice or proforma with the lines given. */
export async function draftInvoice(
  who: TestSession,
  client: Client,
  service: string,
  lines: Line[],
  o: { kind?: "proforma"; fields?: J } = {},
): Promise<string> {
  const { id } = await staff(who, "/invoices", {
    body: {
      clientId: client.id,
      ...(o.kind ? { kind: o.kind } : {}),
      services: [{ catalogueItemId: await itemId(service) }],
    },
  });
  await editInvoice(who, id, { lines, ...(o.fields ? { fields: o.fields } : {}) });
  return id;
}

/** A milestone marked ready and drafted as an invoice. */
export async function billMilestone(
  p: People,
  client: Client,
  milestoneId: string,
  words: string,
  fields?: J,
): Promise<string> {
  await staff(p.staff, `/milestones/${milestoneId}/status`, { body: { to: "ready_to_bill" } });
  const { id } = await staff(p.staff, "/invoices", {
    body: { clientId: client.id, fromMilestoneId: milestoneId },
  });
  await editInvoice(p.staff, id, { words, ...(fields ? { fields } : {}) });
  return id;
}

export const issue = async (p: People, id: string): Promise<J> =>
  staff(p.owner, `/invoices/${id}/issue`, { body: await issueBodyOf(id) });

export const email = (p: People, id: string, contactIds: string[]): Promise<J> =>
  staff(p.staff, `/invoices/${id}/send`, { body: { contactIds } });

/** Issues a draft and emails it to the client's last contact (accounts, where there is one). */
export async function issueAndSend(p: People, client: Client, id: string): Promise<void> {
  await issue(p, id);
  await email(p, id, client.contacts.slice(-1));
}

/** The Owner's answer to what waits on a document (a discount, or an issue: approving it issues the document). */
export async function decide(
  p: People,
  documentId: string,
  decision: "approve" | "reject",
  note?: string,
): Promise<void> {
  const row = await one<{ id: string }>(
    "SELECT id FROM approvals WHERE document_id = ? AND status = 'pending'",
    documentId,
  );
  await staff(p.owner, `/approvals/${row?.id}/decide`, { body: { decision, ...(note ? { note } : {}) } });
}

export const stampOf = async (id: string) =>
  (await one<{ updated_at: number }>("SELECT updated_at FROM documents WHERE id = ?", id))
    ?.updated_at as number;
export const dueOf = async (id: string) =>
  (await one<{ balance_minor: number }>("SELECT balance_minor FROM documents WHERE id = ?", id))
    ?.balance_minor as number;

/** A credit or debit note against an issued invoice, drafted by Staff; `issue` it as any document. */
export const draftNote = async (
  p: People,
  kind: "credit" | "debit",
  parentId: string,
  body: J,
): Promise<string> =>
  (
    await staff(p.staff, `/invoices/${parentId}/${kind}-note`, {
      body: { expectedParentUpdatedAt: await stampOf(parentId), ...body },
    })
  ).id;

// ---- money ------------------------------------------------------------------------------------------------------------------------------------

export type Receipt = {
  amountMinor: number;
  mode?: "neft" | "rtgs" | "imps" | "upi" | "swift";
  reference: string;
  /** What each document gets; the rest stays as credit. */
  on?: [documentId: string, amountMinor: number][];
  over?: J;
};

/** Money seen in the bank, recorded by a member. The Owner's own entry is confirmed at once; anyone else's waits for the Owner. */
export async function record(who: TestSession, client: Client, r: Receipt): Promise<string> {
  const id = uuidv7();
  await staff(who, "/payments", {
    body: {
      id,
      clientId: client.id,
      kind: "payment",
      currency: "INR",
      amountMinor: r.amountMinor,
      receivedOn: isoDay(Date.now()),
      mode: r.mode ?? "neft",
      reference: r.reference,
      allocations: (r.on ?? []).map(([documentId, amountMinor]) => ({ documentId, amountMinor })),
      ...r.over,
    },
  });
  return id;
}

/** Tax the client says it deducted, on one invoice. */
export async function recordTds(
  who: TestSession,
  client: Client,
  documentId: string,
  amountMinor: number,
  certificate?: { certificateNo: string; certificateOn: string },
): Promise<string> {
  const id = uuidv7();
  await staff(who, "/payments", {
    body: {
      id,
      clientId: client.id,
      kind: "tds",
      currency: "INR",
      amountMinor,
      receivedOn: isoDay(Date.now()),
      allocations: [{ documentId, amountMinor }],
      tds: { section: "194J as the client's advice says", rateBp: 1000, ...certificate },
    },
  });
  return id;
}

/** The Owner's check of an entry someone else recorded. */
export async function check(
  p: People,
  paymentId: string,
  decision: "confirm" | "reject",
  note?: string,
): Promise<void> {
  const { payment } = await staff(p.owner, `/payments/${paymentId}`);
  await staff(p.owner, `/payments/${paymentId}/verify`, {
    body: { decision, expectedRecordedAt: payment.recordedAt, ...(note ? { note } : {}) },
  });
}

/** The tax invoice for a payment received against a proforma (the Owner's own step): its id. */
export async function invoiceAdvance(
  p: People,
  proformaId: string,
  o: {
    reference: string;
    mode?: string;
    paymentId?: string;
    fx?: J;
    receivedOn?: string;
    route?: "lut" | "igst";
  },
): Promise<string> {
  const made = await staff(p.owner, `/invoices/${proformaId}/advance-invoice`, {
    body: {
      expectedProformaUpdatedAt: await stampOf(proformaId),
      amountMinor: await dueOf(proformaId),
      receivedOn: isoDay(Date.now()),
      ...o,
    },
  });
  return made.id as string;
}

type Checkout = { id: string; amount_minor: number; provider_link_id: string };
export const openCheckout = async (documentId: string): Promise<Checkout> => {
  const row = await one<Checkout>(
    "SELECT id, amount_minor, provider_link_id FROM checkout_sessions WHERE document_id = ? AND status = 'live'",
    documentId,
  );
  if (!row) throw new Error(`no open checkout for ${documentId}`);
  return row;
};

/** The gateway's webhook event, stored and queued as the jobs hook does; the local simulator then answers that it was paid. */
export const gatewayEvent = (eventId: string) => queued("leads", { kind: "gateway.event", eventId });

// Razorpay's simulator, answering three things as Razorpay would: its fee with GST on each payment, a refund it could not make, and a link nobody paid in time.
const ranOut = new Set<string>();
/** The links somebody paid. The simulator alone calls every link paid as soon as anyone asks, so the hourly check would pay a link left open. */
export const paidLinks = new Set<string>();
let refundFails = false;
/** Whether Razorpay refuses the next refunds. */
export const refundsFail = (fail: boolean): void => {
  refundFails = fail;
};
type Change = (url: URL, body: J) => void;
const changes: Change[] = [
  (url, body) => {
    const [, kind, id, action] =
      /^\/v1\/(payments|payment_links)\/([^/]+)(?:\/(\w+))?$/.exec(url.pathname) ?? [];
    if (kind === "payments" && !action) {
      // 2 % and the 18 % GST on it, in paise (Razorpay's `fee` includes the `tax`)
      const fee = Math.round(body.amount / 50);
      body.tax = Math.round((fee * 18) / 100);
      body.fee = fee + body.tax;
    }
    if (action === "refund" && refundFails) body.status = "failed";
    if (kind === "payment_links" && !action && !paidLinks.has(id as string))
      Object.assign(body, {
        status: ranOut.has(id as string) ? "expired" : "created",
        amount_paid: 0,
        payments: null,
      });
  },
];
/** Changes what the local simulators of the gateways answer. */
export const changeAnswers = (change: Change): void => {
  changes.push(change);
};
setStubTransport(async (input, init) => {
  const answer = await stubFetch(input, init);
  const url = new URL(input instanceof Request ? input.url : input);
  // What the simulator doesn't know (a 404) is an empty body here, for a change to fill.
  const body = answer.ok ? ((await answer.clone().json()) as J) : {};
  for (const change of changes) change(url, body);
  return answer.ok || Object.keys(body).length > 0 ? Response.json(body) : answer;
});

/** A payment link nobody used: Razorpay says it has expired. */
export async function linkRanOut(checkoutId: string): Promise<void> {
  const row = await one<Checkout>(
    "SELECT id, amount_minor, provider_link_id FROM checkout_sessions WHERE id = ?",
    checkoutId,
  );
  const linkId = row?.provider_link_id as string;
  ranOut.add(linkId);
  await gatewayEvent(await eventRow(linkId, null, "payment_link.expired"));
}

/** The client opens an invoice or proforma in the portal and pays it in rupees online. */
export async function payOnline(client: Client, documentId: string, contact = client.contacts.length - 1) {
  const portal = await signedIn(client.id, client.contacts[contact] as string);
  const open = await portal(`/invoices/${documentId}`);
  await portal(`/invoices/${documentId}/pay`, { amountMinor: open.document.balanceMinor });
  const checkout = await openCheckout(documentId);
  const { linkId, paymentId } = stubIdsOf(checkout.id, checkout.amount_minor);
  paidLinks.add(linkId);
  await gatewayEvent(await eventRow(linkId, paymentId));
}

/** Uses the client's held credit on an invoice. */
export const spendCredit = async (p: People, client: Client, documentId: string, amountMinor: number) =>
  staff(p.owner, `/clients/${client.id}/credit/apply`, {
    body: { documentId, amountMinor, expectedUpdatedAt: await stampOf(documentId) },
  });

/** The client tells us in the portal that it has paid a document: the notice's id. */
export async function sayPaid(client: Client, documentId: string, reference: string, note?: string) {
  const portal = await signedIn(client.id, client.contacts.at(-1) as string);
  await portal(`/invoices/${documentId}/paid-notice`, {
    amountMinor: await dueOf(documentId),
    paidOn: isoDay(Date.now()),
    reference,
    ...(note ? { note } : {}),
  });
  const row = await one<{ id: string }>(
    "SELECT id FROM payment_notices WHERE document_id = ? ORDER BY created_at DESC",
    documentId,
  );
  return row?.id as string;
}

// ---- deeds --------------------------------------------------------------------------------------------------------------------------------------

/** The open deed the product drafted once a project was completed and paid in full. */
export async function deedOf(projectId: string): Promise<string> {
  const row = await one<{ id: string }>(
    "SELECT id FROM deeds WHERE project_id = ? AND status <> 'cancelled'",
    projectId,
  );
  if (!row) throw new Error(`no deed for project ${projectId}`);
  return row.id;
}
const deedStamp = async (id: string) =>
  (await one<{ updated_at: number }>("SELECT updated_at FROM deeds WHERE id = ?", id))?.updated_at as number;

export type Schedules = Record<
  "deliverables" | "location" | "deliveredDates" | "tools" | "thirdParty",
  string
>;
export const fillDeed = async (p: People, id: string, schedules: Schedules) =>
  staff(p.owner, `/deeds/${id}/schedules`, {
    method: "PUT",
    body: { expectedUpdatedAt: await deedStamp(id), ...schedules },
  });
export async function finaliseDeed(p: People, id: string, schedules: Schedules): Promise<void> {
  await fillDeed(p, id, schedules);
  await staff(p.owner, `/deeds/${id}/finalise`, { body: { expectedUpdatedAt: await deedStamp(id) } });
}
export const cancelDeed = async (p: People, id: string, reason: string) =>
  staff(p.owner, `/deeds/${id}/cancel`, { body: { expectedUpdatedAt: await deedStamp(id), reason } });
/** The signed copy, uploaded with what the eSign provider shows: the time and its transaction. */
export async function signDeed(p: People, id: string, title: string): Promise<void> {
  const copy = await paper(title, ["Signed copy for the sample.", "No real person signed this page."]);
  const signedAt = new Date(Date.now() + 330 * 60_000 - 60 * 60_000).toISOString().slice(0, 19);
  await upload(p.owner, "PUT", `/deeds/${id}/signed`, "signed-deed.pdf", copy, {
    "X-Expected-Updated-At": String(await deedStamp(id)),
    "X-Esign-At": encodeURIComponent(signedAt),
    "X-Esign-Txn": encodeURIComponent("SAMPLE-ESIGN-0001"),
  });
}

// ---- care plans, time, notes -----------------------------------------------------------------------------------------------------------

export type CarePlan = {
  tier: "essential" | "growth" | "scale" | "dev_subscription";
  priceMinor: number;
  includedMinutes: number;
  overageRateMinor: number;
  startDate: string;
  billingDay: number;
};
export const startCare = async (p: People, client: Client, plan: CarePlan): Promise<string> =>
  (await staff(p.staff, "/care-plans", { body: { clientId: client.id, ...plan, rollover: "none" } })).id;

export async function setCare(p: People, id: string, to: "paused" | "active" | "cancelled"): Promise<void> {
  const row = await one<{ updated_at: number }>("SELECT updated_at FROM care_plans WHERE id = ?", id);
  await staff(p.owner, `/care-plans/${id}/status`, { body: { to, expectedUpdatedAt: row?.updated_at } });
}

/** The draft the morning's care scan made for a client. */
export async function careDraft(client: Client): Promise<string> {
  const row = await one<{ id: string }>(
    "SELECT d.id FROM documents d JOIN care_invoices c ON c.document_id = d.id WHERE d.client_id = ? AND d.status = 'draft' ORDER BY d.created_at DESC",
    client.id,
  );
  if (!row) throw new Error(`no care draft for client ${client.id} on ${new Date().toISOString()}`);
  return row.id;
}

/** A member's own time of the day. */
export const logTime = (
  who: TestSession,
  on: { projectId: string } | { carePlanId: string },
  minutes: number,
  note?: string,
  billable = true,
) =>
  staff(who, "/time", {
    body: { workDate: isoDay(Date.now()), minutes, ...on, billable, ...(note ? { note } : {}) },
  });

export const addNote = (who: TestSession, path: string, bodyMd: string, shared = false) =>
  staff(who, `${path}/notes`, { body: { bodyMd, visibility: shared ? "shared" : "internal" } });

/** A file in the vault, shared with the client or not. */
export async function addFile(who: TestSession, path: string, name: string, lines: string[], shared = false) {
  const made = await upload(
    who,
    "POST",
    `${path}/files`,
    name,
    await paper(name.replace(/\.pdf$/, ""), lines),
  );
  if (shared)
    await staff(who, `/files/${made.id ?? made.file?.id}`, { method: "PATCH", body: { shared: true } });
}
