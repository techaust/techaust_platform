// How the audit log reads (ADM-AUD-02): action and record names in words, a change summary as before and after rows
// (sensitive values arrive as "[masked]" and stay masked), and the CSV export built in the browser from the loaded
// entries. Pure, so the wording and the CSV are tested without a browser.
import { formatIstDateTime, MASKED } from "@techaust/core";
import { csvCell } from "@techaust/core/csv-cell";
import { isCurrency } from "@techaust/core/money";
import { ROLE_LABELS } from "@techaust/core/permissions";
import type { AuditEntry } from "../api.ts";
import { Y } from "./copy-y.ts";
import { WITHDRAW_COPY } from "./copy-zf.ts";
import { PAY_AUDIT, PAYMENT_STATUS_LABELS } from "./copy-zh.ts";
import { DEED_AUDIT, DEED_AUDIT_GROUP, DEED_RECORD_TYPE } from "./copy-zj.ts";
import { NOTE_ISSUED } from "./copy-zl.ts";
import { moneyText } from "./format.ts";
import { DOCUMENT_TYPE_LABELS } from "./invoice-type-labels.ts";

/** Every action the API writes today, in words. Unknown ones read as their own name ("lead.created"). */
/** A label by its own key only: a free-form value such as "constructor" never reads an inherited property. */
const own = (map: Record<string, string>, k: string): string | undefined =>
  Object.hasOwn(map, k) ? map[k] : undefined;

export const ACTION_LABELS: Record<string, string> = {
  "auth.login": "signed in",
  "auth.logout": "signed out",
  "auth.step_up": "confirmed with an authenticator code",
  "auth.session_revoke": "signed out a session",
  "auth.session_revoke_all": "signed out everywhere",
  "auth.recovery_regenerate": "made new recovery codes",
  // S-M2: 07-ZW S42 (approved 2026-12-13 00:20 IST), read after the member's name: "{name} changed their password"
  "auth.password_change": "changed their password",
  "alert.new_device": "signed in on a new device",
  "alert.2fa_change": "changed two-step sign-in",
  "alert.lockout": "was locked out after wrong codes",
  "user.invite": "invited someone",
  "user.invite_revoke": "revoked an invite",
  "user.role_change": "changed a role",
  "user.deactivate": "deactivated a user",
  "user.reactivate": "reactivated a user",
  "user.reset_2fa": "reset someone's sign-in",
  "user.sessions_revoke_all": "signed out everyone else",
  "settings.company.update": "changed the company profile",
  "settings.bank.update": "changed the bank details",
  "settings.tax.update": "changed the tax settings",
  "settings.numbering.update": "changed the numbering",
  "settings.payment_terms.update": "changed the payment terms",
  "settings.gateways.update": "changed the gateway modes",
  "settings.email.update": "changed the email settings",
  "settings.email.test_send": "sent a test email",
  "settings.terms.update": "saved a new version of the document terms",
  "settings.retention.update": "changed data retention",
  "settings.flags.update": "changed the feature flags",
  "notification.read": "read a notification",
  "notification.read_all": "marked all notifications as read",
  "lead.created": "created a lead",
  "portal.login": "signed in to the client portal",
  "portal.logout": "signed out of the client portal",
  "portal.sessions_revoke_all": "signed out of the client portal everywhere",
  "portal.link_minted": "made a portal sign-in link",
  "doc_token.use": "opened a document link",
  "audit.export": "exported the audit log",
  // M3.3 clients and contacts (all written on the client, with the contact's id in the summary).
  "client.create": "added a client",
  "client.update": "changed a client's details",
  "client.billing_update": "changed a client's tax and billing",
  // 07-V §1 ("Made a statement PDF", "Exported a report"), in this list's lower-case form (it follows the person's name).
  "client.statement_pdf": "made a statement PDF",
  "report.export": "exported a report",
  "contact.create": "added a contact",
  "contact.update": "changed a contact",
  "contact.export": "exported a contact's data",
  "contact.erase": "erased a contact",
  "contact.anonymise": "anonymised a contact",
  // M3.4 projects, milestones, notes and files (07-K, draft pending the owner).
  "project.create": "added a project",
  "project.update": "changed the project",
  "project.status": "changed the project status",
  "milestone.create": "added a milestone",
  "milestone.update": "changed a milestone",
  "milestone.status": "changed a milestone status",
  "milestone.delete": "deleted a milestone",
  "milestone.reorder": "reordered the milestones",
  "note.create": "added a note",
  "note.update": "changed a note",
  "note.share": "shared a note",
  "note.delete": "deleted a note",
  "file.upload": "uploaded a file",
  "file.share": "shared a file",
  "file.delete": "deleted a file",
  // M4.1 catalogue, templates and publishing (07-L).
  "catalogue.create": "added a service",
  "catalogue.update": "changed a service",
  "catalogue.deactivate": "retired a service",
  "catalogue.activate": "made a service active again",
  "template.version": "saved a template version",
  "catalogue.publish": "published prices",
  // M4.3 proposals, estimates and approvals (07-O §7).
  "document.create": "created a draft",
  "document.update": "changed a draft",
  "document.delete": "discarded a draft",
  "document.send": "sent a document",
  "document.revise": "made a new version",
  "approval.request": "asked for approval",
  "approval.decide": "decided an approval",
  "document.convert": "converted a document",
  // FX-4 (full audit A5 4): the actions the API writes that had no label, so the log and the dashboard feed showed raw codes.
  // Leads, care plans and time (M3.2, M3.5): the approved 07-Q words the dashboard already uses (dashboard.ts `ACTIVITY_PENDING`; a test keeps the two equal).
  "lead.create": "added a lead",
  "lead.update": "changed a lead",
  "lead.note": "added a note to a lead",
  "lead.stage": "moved a lead to another stage",
  "lead.reply": "replied to a lead",
  "lead.convert": "converted a lead into a client",
  "care_plan.create": "added a care plan",
  "care_plan.terms": "changed a care plan's terms",
  "care_plan.status": "changed a care plan's status",
  "time.create": "logged time",
  "time.update": "changed a time entry",
  "time.delete": "deleted a time entry",
  "approval.expire": "marked an approval as expired",
  // Written outside ROUTES (FX-4 fix round 1, early check M2): the jobs Worker's lead purge and offer expiry take their approved
  // 07-Q words (DASH7, DASH14); the portal's offer actions are 07-Y below.
  "lead.purge": "deleted old leads",
  "document.expire": "marked a document as expired",
  // T7 (Settled by the lead on the safest reading, 2026-10-30 (08-C RB-37)): one row per never-accepted offer whose personal details an anonymise erased.
  // 07-ZG line 4 (owner-approved 2026-10-31).
  "document.redact": "erased personal details from a proposal or estimate",
  // Lines 07 lacked: 07-Y, PENDING the owner, marked until approved (the same lower-case form, after the person's name).
  "document.resend": Y("sent a document again"),
  "document.links_revoke": Y("revoked a document's links"),
  "document.pdf_retry": Y("asked for a document's PDF again"),
  "settings.signature.update": Y("changed the signature image"),
  "settings.signature.delete": Y("removed the signature image"),
  // The client portal's offers (M4.5), written by a client contact ("A client contact …"); only proposals and estimates are offers.
  "document.view": Y("viewed a proposal or estimate"),
  "document.accept": Y("accepted a proposal or estimate"),
  "document.decline": Y("declined a proposal or estimate"),
  "offer_link.use": Y("opened a proposal or estimate from an email link"),
  // M5 invoices (07-R to 07-U had no audit words).
  "invoice.create": Y("created an invoice draft"),
  "invoice.update": Y("changed an invoice draft"),
  "invoice.delete": Y("discarded an invoice draft"),
  "invoice.issue": Y("issued an invoice"),
  "invoice.issue_auto": Y("issued a care plan invoice automatically"),
  "invoice.advance_issue": Y("issued a tax invoice for a payment received"),
  "invoice.void": Y("voided an invoice"),
  // ADM-INV-10: 07-ZF 9 (owner 2026-10-31)
  "invoice.withdraw": WITHDRAW_COPY.audit,
  "invoice.note_create": Y("drafted a credit or debit note"),
  "invoice.ims_status": Y("recorded a client's IMS response"),
  "invoice.service_completed": Y("set the date the service was completed"),
  "invoice.send": Y("sent an invoice"),
  "invoice.links_revoke": Y("revoked an invoice's links"),
  "invoice.pdf_retry": Y("asked for an invoice's PDF again"),
  "invoice.reminders_pause": Y("paused payment reminders"),
  "invoice.reminders_resume": Y("resumed payment reminders"),
  // M6.1 payments: 07-ZH line 49 (the designer's words, marked until approved: lib/payments.ts).
  "invoice.realisation_extend": PAY_AUDIT["invoice.realisation_extend"],
  "payment.record": PAY_AUDIT["payment.record"],
  "payment.verify": PAY_AUDIT["payment.verify"],
  "payment.withdraw": PAY_AUDIT["payment.withdraw"],
  "payment.proof": PAY_AUDIT["payment.proof"],
  "payment.tds_certificate": PAY_AUDIT["payment.tds_certificate"],
  "payment.credit_apply": PAY_AUDIT["payment.credit_apply"],
  "payment.credit_release": PAY_AUDIT["payment.credit_release"],
  // M6.2 Razorpay (staff words, 07-ZI S24 style; lead under the owner's delegation, the designer may tighten them).
  "invoice.advance_issue_auto": Y("issued a tax invoice for a payment received online, automatically"),
  "payment.gateway_confirm": Y("confirmed a payment received online"),
  "payment.gateway_pending": Y("recorded a payment received online for checking"),
  "payment.gateway_review": Y("put an online payment in Needs review"),
  "payment.gateway_advance_blocked": Y("could not issue the tax invoice for an online payment automatically"),
  "payment.link_create": Y("made a payment link"),
  "payment.link_cancel": Y("cancelled a payment link"),
  "payment.link_end": Y("closed a payment link that expired or was cancelled at Razorpay"),
  "payment.review_resolve": Y("resolved an item in Needs review"),
  "payment.review_retry": Y("tried a Needs review item again"),
  // M6.4 PayPal and the remittance advices (staff words, builder's drafts in S-style for the lead under the owner's delegation; the designer may tighten them).
  "payment.capture_pending": Y("noted a PayPal payment on hold"),
  "payment.advice_create": Y("added a remittance advice"),
  "payment.advice_file": Y("attached a remittance advice's file"),
  "payment.advice_link": Y("linked payments to a remittance advice"),
  "payment.advice_unlink": Y("took a payment off a remittance advice"),
  // M6.5 refunds, receipts and reconciliation (staff words, builder's drafts in S-style for the lead under the owner's delegation; the designer may tighten them).
  "refund.issue": Y("refunded a payment"),
  "refund.retry": Y("tried a refund again"),
  "refund.cancel": Y("cancelled a refund the gateway never received"),
  "refund.status": Y("noted a refund's progress at the gateway"),
  "refund.inr": Y("recorded the INR amount of a refund"),
  "receipt.issue": Y("issued a payment receipt"),
  "receipt.pdf_retry": Y("asked for a receipt's PDF again"),
  "recon.fetch": Y("fetched the gateway's settlements"),
  "recon.match": Y("ticked a payment as seen in the bank statement"),
  "recon.unmatch": Y("undid a bank statement tick"),
  "realisation.reduce": Y("recorded the bank's reduction of an export invoice"),
  "care_invoice.draft": Y("drafted a care plan invoice"),
  "care_invoice.auto_issue_refused": Y("could not issue a care plan invoice automatically"),
  // M7.1 the full portal: staff line S5 (builder's drafts in S-style for the lead under the owner's delegation; the designer may tighten them).
  "contact.self_update": Y("changed their own name or phone in the portal"),
  "portal.request": Y("sent a request from the portal"),
  "payment.notice": Y("told us about a payment they made"),
  "payment.notice_close": Y("dismissed a client's payment notice"),
  "client_request.close": Y("closed a client's request"),
  // M7.4 (builder's drafts in S-style for the lead under the owner's delegation; the designer may tighten them).
  "client_request.log": Y("logged a data or contact request"),
  "client_request.step": Y("recorded a step of a request"),
  "legal_hold.set": Y("set a legal hold"),
  "legal_hold.clear": Y("lifted a legal hold"),
  "suppression.lift": Y("allowed emails again to an erased address"),
  "retention.live": Y("switched real deletion on or off"),
  "lead.export": Y("exported a lead's personal data"),
  "lead.erase": Y("erased a lead"),
  "lead.consent_withdraw": Y("withdrew a lead's consent"),
  "contact.redact_offers": Y("removed a person's details from offers"),
  // T11, the deed of assignment: 07-ZJ line 33 (staff-only; marked until the lead approves it).
  ...DEED_AUDIT,
  // M7.2 (S14, the builder's drafts, shown plain as M7.1's S5; listed in the D2 report for the lead): the notification switches, the one-click switch-off, the
  // suppression list, the receipt resend.
  "notification.prefs": Y("changed their notification settings"),
  "notification.unsubscribe": Y("switched off the weekly digest from its email"),
  "email.unsuppress": Y("allowed emails to an address again"),
  "contact.unsuppress": Y("allowed emails to a contact again"),
  "receipt.send": Y("sent a payment receipt again"),
  // Rebuild PDF (JOB-PDF-02): the builder's draft in S-style for the lead under the owner's delegation (not in 07-ZV; the designer may tighten it).
  "pdf.rebuild": Y("asked for a stored PDF to be rebuilt"),
};

/**
 * Groups for the action filter (the API filters by one exact action), in the sidebar's order. A group holds the actions that start with one of its
 * prefixes; every labelled action sits in exactly one group (a test checks it), so none is left out of the filter. FX-4 (A5 4): Leads, Care plans, Time,
 * Invoices and Reports are the sidebar's own words; a care plan's invoice actions sit with Invoices, an offer link with Proposals and estimates, and a
 * document link with the client portal.
 */
export const ACTION_GROUPS: { label: string; prefixes: readonly string[] }[] = [
  { label: "Sign-ins and security", prefixes: ["auth."] },
  { label: "Security alerts", prefixes: ["alert."] },
  { label: "Users and invites", prefixes: ["user."] },
  { label: "Settings", prefixes: ["settings."] },
  { label: "Notifications", prefixes: ["notification."] },
  // M7.2 (builder's draft label): the email log's suppression changes.
  { label: "Emails", prefixes: ["email."] },
  { label: "Leads", prefixes: ["lead."] },
  { label: "Clients", prefixes: ["client."] },
  { label: "Contacts", prefixes: ["contact."] },
  { label: "Projects", prefixes: ["project."] },
  { label: "Milestones", prefixes: ["milestone."] },
  { label: "Notes", prefixes: ["note."] },
  { label: "Files", prefixes: ["file."] },
  { label: "Care plans", prefixes: ["care_plan."] },
  { label: "Time", prefixes: ["time."] },
  { label: "Catalogue", prefixes: ["catalogue."] },
  { label: "Templates", prefixes: ["template."] },
  { label: "Proposals and estimates", prefixes: ["document.", "offer_link."] },
  { label: "Invoices", prefixes: ["invoice.", "care_invoice."] },
  { label: "Payments", prefixes: ["payment.", "refund.", "receipt.", "recon.", "realisation."] },
  // T11: 07-ZJ line 33.
  { label: DEED_AUDIT_GROUP, prefixes: ["deed."] },
  { label: "Reports", prefixes: ["report."] },
  { label: "Approvals", prefixes: ["approval."] },
  { label: "Client portal", prefixes: ["portal.", "doc_token.", "client_request."] },
  // M7.4 (builder's draft label for the lead): legal holds, the erased-address lift and the clean-up switch.
  { label: "Data protection", prefixes: ["legal_hold.", "suppression.", "retention."] },
  { label: "Audit log", prefixes: ["audit."] },
  // Rebuild PDF (JOB-PDF-02; builder's draft label for the lead).
  { label: "Stored PDFs", prefixes: ["pdf."] },
];

/** The actions of one filter group, in the order given. */
export const actionsInGroup = (g: { prefixes: readonly string[] }, actions: readonly string[]): string[] =>
  actions.filter((a) => g.prefixes.some((p) => a.startsWith(p)));

/**
 * Record types the API writes (`entity_type`), for the record filter (`routes/audit.tsx` offers every entry, in this order). FX-4 review M2: leads,
 * care plans, time and reports take the sidebar's words (approved); no "Document sends" type, since sends are audited on their document (lead, after
 * the FX-4 fix round). `audit-labels.test.ts` scans every
 * writer for the types it can put in `audit_log` and fails on one without a label here.
 */
export const ENTITY_LABELS: Record<string, string> = {
  settings: "Settings",
  bank_account: "Bank details",
  terms: "Document terms",
  staff_user: "Staff",
  staff_invite: "Invites",
  staff_session: "Staff sessions",
  notification: "Notifications",
  lead: "Leads",
  client: "Clients",
  contact: "Contacts",
  catalogue_item: "Catalogue",
  template: "Templates",
  site_snapshot: "Published price lists",
  client_session: "Client portal sessions",
  project: "Projects",
  milestone: "Milestones",
  note: "Notes",
  file: "Files",
  care_plan: "Care plans",
  time_log: "Time",
  document: "Documents",
  approval: "Approvals",
  payment: "Payments",
  // M6.2 (staff words, lead under the owner's delegation; 07-ZI S19).
  review_item: "Needs review",
  checkout_session: "Payment links",
  webhook_event: "Payment webhooks",
  // M6.4 (S8): the remittance advices.
  realisation_advice: "Remittance advices",
  // M6.5 (builder's drafts for the lead): refunds, settlements and bank statement ticks.
  refund: "Refunds",
  settlement: "Settlements",
  bank_match: "Bank statement ticks",
  // M7.1 (S5, builder's drafts for the lead): the portal's requests and "I've paid" notices.
  client_request: "Client requests",
  payment_notice: "Payment notices",
  // T11: 07-ZJ line 33.
  deed: DEED_RECORD_TYPE,
  // M7.2 (builder's draft for the lead): an email log row (the unsuppress from the email log).
  email_log: "Emails",
  // M7.4 (builder's drafts for the lead): the erased-address list and the clean-up switch.
  email_suppression: "Stopped addresses",
  retention: "Data retention",
  report: "Reports",
  audit_log: "Audit log",
};

/**
 * An action in words. `docType` is the record's own document type, where the screen has it (the dashboard row's `docType`, the audit entry's
 * `entryDocType`): an issued credit or debit note reads as a note, not "issued an invoice" (07-ZL 1, 2; polish sweep 1b).
 */
export const actionText = (action: string, docType?: string | null): string =>
  (action === "invoice.issue" && docType ? own(NOTE_ISSUED, docType) : undefined) ??
  own(ACTION_LABELS, action) ??
  action;

/**
 * The document type an audit entry names: its summary's `type`, which every `invoice.issue` row has carried since M5.1 (`invoice-issue.ts`), so the
 * audit API needs no join. Null when the summary has none.
 */
export function entryDocType(e: Pick<AuditEntry, "summary">): string | null {
  const t = e.summary?.type;
  return typeof t === "string" ? t : null;
}

/**
 * Review 1 R7: a security alert row (`alert.2fa_change`, worker/alerts.ts) by what changed (its summary's `change`), in words the log already uses for the
 * same event: the member's own password change is 07-ZW S42 ("{name} changed their password", the alert's actor is the member); new recovery codes and an
 * owner's reset read as their own action rows do (`auth.recovery_regenerate`, `user.reset_2fa`; the reset's actor is the owner). A recovery code used to
 * sign in has no approved words of its own, so it keeps the alert's label ("changed two-step sign-in").
 */
const ALERT_CHANGE_LABELS: Record<string, string> = {
  password_changed: ACTION_LABELS["auth.password_change"] as string,
  recovery_codes_regenerated: ACTION_LABELS["auth.recovery_regenerate"] as string,
  reset_by_owner: ACTION_LABELS["user.reset_2fa"] as string,
};
/** The `change` fact in words when the row's label doesn't already say it (a recovery code used: the sign-in method's own word, "Recovery code"). */
const CHANGE_FACT_WORDS: Record<string, string> = { recovery_code_used: "Recovery code" };

/** An audit entry's action in words, a note's issue named as a note (07-ZL 1, 2), a security alert by what changed (R7). */
export const entryActionText = (e: Pick<AuditEntry, "action" | "summary">): string => {
  const change = e.summary?.change;
  if (e.action === "alert.2fa_change" && typeof change === "string") {
    const label = own(ALERT_CHANGE_LABELS, change);
    if (label) return label;
  }
  return actionText(e.action, entryDocType(e));
};

/** Who did it: a staff member's name, or what kind of actor it was (the log keeps no client names). */
export function actorText(e: Pick<AuditEntry, "actorType" | "actorName">): string {
  if (e.actorType === "staff") return e.actorName || "A former staff member";
  if (e.actorType === "contact") return "A client contact";
  if (e.actorType === "webhook") return "A payment webhook";
  return "The system";
}

const SETTING_GROUPS: Record<string, string> = {
  company: "Company profile",
  tax: "Tax",
  numbering: "Numbering",
  payment_terms: "Payment terms",
  gateways: "Gateways",
  email: "Email",
  retention: "Data retention",
  flags: "Feature flags",
};

/** What the entry is about, e.g. "Settings: Tax", "Staff: Asha Verma" (with names the page knows). */
export function targetText(e: AuditEntry, names: ReadonlyMap<string, string> = new Map()): string {
  const kind = own(ENTITY_LABELS, e.entityType) ?? e.entityType;
  if (e.entityType === "settings" && e.entityId)
    return `Settings: ${SETTING_GROUPS[e.entityId] ?? e.entityId}`;
  if (e.entityType === "staff_user" && e.entityId)
    return `${kind}: ${names.get(e.entityId) ?? "a staff member"}`;
  if (e.entityType === "terms" && e.entityId) return `${kind}: ${e.entityId.replaceAll("_", " ")}`;
  return kind;
}

/** "tradeName" → "Trade name", "lut.arn" → "Lut arn", "accountNo" → "Account no". Known keys get better words. */
const FIELD_LABELS: Record<string, string> = {
  accountNo: "Account number",
  accountName: "Account name",
  bankName: "Bank",
  bankAddress: "Bank address",
  ifsc: "IFSC",
  swift: "SWIFT / BIC",
  gstin: "GSTIN",
  stateCode: "State code",
  defaultRateBp: "Default GST rate (basis points)",
  sacByCategory: "SAC codes",
  // FX-4 (A5 12; 07-Y, PENDING): the tax setting's own field label (tax-settings.ts `TAX_SAC_COPY`).
  defaultSac: Y("Default SAC for custom lines"),
  lut: "LUT",
  ga4Id: "Google Analytics ID",
  calComUrl: "Cal.com link",
  dpdpReadinessPage: "DPDP readiness page",
  sha256: "Text fingerprint (SHA-256)",
  nextNumbers: "Next numbers",
  bccOwner: "Copy to the owner",
  via: "How",
  until: "Until",
  rows: "Entries",
  firstPage: "First page",
  from: "From",
  to: "To",
  actor: "Person",
  entity: "Record",
  action: "Action",
  // M3.4
  budgetMinor: "Budget (minor units)",
  amountMinor: "Amount (minor units)",
  pctBp: "Percentage (basis points)",
  ownerId: "Owner",
  bodyMd: "Note text",
  mime: "File type",
  size: "Size (bytes)",
};

export function fieldLabel(key: string): string {
  const known = FIELD_LABELS[key];
  if (known) return known;
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A value as one short line: empty ("none", 07-ZW S16), masked, text, a list's items, or compact JSON for objects. */
export function valueText(v: unknown): string {
  if (v === undefined || v === null || v === "") return "none";
  if (Array.isArray(v)) return v.length === 0 ? "none" : v.map((x) => valueText(x)).join(", ");
  if (v === MASKED) return "Masked";
  if (typeof v === "string") return v;
  if (typeof v === "boolean") return v ? "On" : "Off";
  if (typeof v === "number") return String(v);
  return JSON.stringify(v);
}

/** Facts the entry already shows another way (the device line is the user agent in words). */
const HIDDEN_FACTS = new Set(["ua", "userAgent"]);

const VIA: Record<string, string> = {
  totp: "Authenticator code",
  recovery: "Recovery code",
  invite: "Invite link",
  cli: "Command line (owner's setup script)",
};
const ROLE_WORDS: Record<string, string> = ROLE_LABELS;

/** An export filter's value in words: actions and records by their labels (the person filter stays its ID). */
const filterText = (k: string, x: unknown): string =>
  k === "action" && typeof x === "string"
    ? actionText(x)
    : k === "entity" && typeof x === "string"
      ? (own(ENTITY_LABELS, x) ?? x)
      : valueText(x);

/** A fact's value in words: roles and sign-in methods named, instants (UTC ms) as IST times. */
export function factText(key: string, v: unknown): string {
  if (key === "role" && typeof v === "string") return own(ROLE_WORDS, v) ?? v;
  if (key === "via" && typeof v === "string") return own(VIA, v) ?? v;
  if (key === "firstPage" && typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number" && v > 1_000_000_000_000 && /until|at$|At$|expires/i.test(key))
    return formatIstDateTime(v);
  // An export's filters, e.g. "From: 2026-10-01, To: 2026-10-31" (the dates as typed, IST days); none is "None".
  if (key === "filters" && typeof v === "object" && v !== null && !Array.isArray(v)) {
    const set = Object.entries(v).filter(([, x]) => x !== undefined && x !== null && x !== "");
    return set.length ? set.map(([k, x]) => `${fieldLabel(k)}: ${filterText(k, x)}`).join(", ") : "None";
  }
  return valueText(v);
}

export type DiffRow = { field: string; before: string; after: string; masked: boolean };
export type Fact = { field: string; value: string };

// ---- admin-10 L15 (07-ZW S16): the facts in plain words ------------------------------------------------------------------------------------------------

/** Money facts by their plain label, shown as money in the summary's own currency. */
const MONEY_LABELS: Record<string, string> = {
  amountMinor: "Amount",
  totalMinor: "Total",
  // R4: "refund.inr"'s figure, in the words of its own action label ("recorded the INR amount of a refund").
  inrMinor: "INR amount",
};
/**
 * R4: a figure named in rupees (`inrMinor`, `…InrMinor`, e.g. the bank's INR debit for a USD refund, `worker/refunds.ts` "refund.inr") is INR whatever
 * the summary's own currency.
 */
const isInrKey = (k: string) => k === "inrMinor" || k.endsWith("InrMinor");
/** Lists of what changed. */
const LIST_LABELS: Record<string, string> = { parts: "Changed parts", fields: "Changed fields" };
/** A text's fingerprint: the first 12 characters are enough to tell two apart. */
const FINGERPRINT_KEYS = new Set(["contentSha256", "sha256"]);
const FINGERPRINT_LABEL = "Text fingerprint";
/** A record's id: shown under "Technical details" as it is; an empty one reads "none" under its plain name ("Milestone"). */
const isIdKey = (k: string) => /[a-z]Id$/.test(k);
/** The payment and document labels the admin already uses for an enum value (a key whose value isn't known keeps its value). */
const ENUM_LABELS: Record<string, Readonly<Record<string, string>>> = {
  status: PAYMENT_STATUS_LABELS,
  type: DOCUMENT_TYPE_LABELS,
};

/**
 * A fact in plain words (L15): money in its currency (when the summary names one; else the minor units as before, never a guessed currency), the changed parts
 * and fields as lists, a fingerprint shortened, an enum by its label, an empty id as "none". Null: the fact is an id, for the technical fold.
 */
function plainFact(k: string, v: unknown, currency: unknown): Fact | null {
  if (isIdKey(k)) {
    if (v === undefined || v === null || v === "")
      return { field: fieldLabel(k.slice(0, -2)), value: "none" };
    return null;
  }
  const money = isInrKey(k) ? "INR" : currency;
  if (k.endsWith("Minor") && typeof v === "number" && Number.isSafeInteger(v) && isCurrency(money))
    return { field: MONEY_LABELS[k] ?? fieldLabel(k.slice(0, -5)), value: moneyText(v, money) };
  if (Object.hasOwn(LIST_LABELS, k)) return { field: LIST_LABELS[k] as string, value: valueText(v) };
  if (FINGERPRINT_KEYS.has(k) && typeof v === "string")
    return { field: FINGERPRINT_LABEL, value: v.slice(0, 12) };
  // R7: an alert's `change` in words (`CHANGE_FACT_WORDS`), never its raw code; one the row's label already says is left out (`readSummary`).
  if (k === "change" && typeof v === "string") {
    const words = own(CHANGE_FACT_WORDS, v);
    if (words) return { field: fieldLabel(k), value: words };
  }
  const labels = ENUM_LABELS[k];
  if (labels && typeof v === "string" && Object.hasOwn(labels, v))
    return { field: fieldLabel(k), value: labels[v] as string };
  return { field: fieldLabel(k), value: factText(k, v) };
}

const isChange = (v: unknown): v is { before: unknown; after: unknown } =>
  typeof v === "object" && v !== null && !Array.isArray(v) && ("before" in v || "after" in v);

/**
 * A summary as rows: `{ field: { before, after } }` are changes; anything else is a plain fact ("Role: staff"); a record's id is a technical fact (L15: shown
 * in the "Technical details" fold, unchanged).
 */
export function readSummary(summary: Record<string, unknown> | null): {
  changes: DiffRow[];
  facts: Fact[];
  technical: Fact[];
} {
  const changes: DiffRow[] = [];
  const facts: Fact[] = [];
  const technical: Fact[] = [];
  const currency = summary?.currency;
  for (const [k, v] of Object.entries(summary ?? {})) {
    if (isChange(v))
      changes.push({
        field: fieldLabel(k),
        before: valueText(v.before),
        after: valueText(v.after),
        masked: v.before === MASKED || v.after === MASKED,
      });
    else if (k === "change" && typeof v === "string" && Object.hasOwn(ALERT_CHANGE_LABELS, v)) {
      // R7: the alert row's label says what changed (`entryActionText`)
    } else if (!HIDDEN_FACTS.has(k)) {
      const plain = plainFact(k, v, currency);
      if (plain) facts.push(plain);
      else technical.push({ field: fieldLabel(k), value: valueText(v) });
    }
  }
  return { changes, facts, technical };
}

/** One CSV cell (quoted when needed; a leading = + - @, tab or CR defused): the one shared writer, `@techaust/core/csv-cell` (M7.5 B1). */
export { csvCell };

/** The CSV of the entries, newest first, times in IST. */
export function auditCsv(entries: AuditEntry[], names: ReadonlyMap<string, string> = new Map()): string {
  const head = ["Time (IST)", "Who", "Role", "Action", "Record", "Changes", "IP address", "Device"];
  const rows = entries.map((e) => {
    const { changes, facts, technical } = readSummary(e.summary);
    const detail = [
      ...changes.map((c) => `${c.field}: ${c.before} to ${c.after}`),
      ...facts.map((f) => `${f.field}: ${f.value}`),
      ...technical.map((f) => `${f.field}: ${f.value}`),
    ].join("; ");
    return [
      formatIstDateTime(e.at),
      actorText(e),
      e.role ? (own(ROLE_WORDS, e.role) ?? e.role) : "",
      entryActionText(e),
      targetText(e, names),
      detail,
      e.ip ?? "",
      e.userAgent ?? "",
    ];
  });
  return `${[head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
