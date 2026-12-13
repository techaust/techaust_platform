// What the M4.5 staff screens add to a proposal or estimate (ADM-PROP-07..10): sending to chosen contacts, the delivery of each email,
// the acceptance record and its certificate, a decline's reason, "Start project", sending again and revoking the links. The shapes are
// the API's (apps/admin/worker/document-offer.ts `OfferSection`, document-links.ts, document-start.ts); the words are 07-N §3, §6 and §7
// (approved with 07-Q) and, where 07-N had no line, `OFFER_PENDING` (its 07-Q words, no tag).
// Pure, so the copy and the rules are tested without a browser. Money is formatted only, never worked out.
// T6 (07-ZE lines 1, 3, 4 and 5, approved 2026-10-31): the preview's "(IST)", version line and closing line, and the staff reply to an acceptance
// by email, all from @techaust/core/offers (the words the email, the PDF and the portal use).
import {
  firstNameOf,
  OFFER_EMAIL_CLOSING,
  offerReplacesLine,
  staffAcceptReply,
  validityDateIst,
} from "@techaust/core/offers";
import { RequestError } from "../api.ts";
import { isErased } from "./copy-zg.ts";
import { NUMBERED_WHEN_SENT } from "./copy-zw.ts";
import { docErrorText } from "./doc-shared.ts";
import type { DocumentView } from "./documents-api.ts";
import { REASON_LABEL, reasonText } from "./offer-words.ts";
import { PORTAL_ORIGIN } from "./portal-origin.ts";

// ---- the API's shapes ----------------------------------------------------------------------------------------------------------

export type DeliveryState =
  | "waiting_pdf"
  | "queued"
  | "sending"
  | "sent"
  | "delivered"
  | "bounced"
  | "complained"
  | "failed"
  | "skipped"
  | "not_sent";

export type DeliveryRow = {
  id: string;
  version: number;
  /** "send" (the first send of a version) or "resend". */
  kind: string;
  contactName: string | null;
  email: string | null;
  attachPdf: boolean;
  state: DeliveryState;
  at: number;
};

export type AcceptanceRecord = {
  id: string;
  documentId: string;
  contactName: string | null;
  typedName: string;
  email: string;
  acceptedAt: number;
  via: string | null;
  country: string | null;
  pdfSha256: string;
  snapshotSha256: string | null;
  /** The owner only (LD8): the evidence an owner may need. */
  ip?: string | null;
  userAgent?: string | null;
};

export type Decision = {
  status: string;
  at: number;
  reason: string | null;
  note: string | null;
  contactName: string | null;
};

export type StartProjectInfo = {
  project: { id: string; code: string } | null;
  milestones: number;
  firstInstalment: { type: string; amountMinor: number; pctBp: number; trigger: string } | null;
  reason?: string;
  missing?: string[];
};

/** What GET /documents/:id adds for a sent offer (M4.5). Absent on an older answer: treat as empty. */
export type OfferSection = {
  delivery?: DeliveryRow[];
  acceptance?: AcceptanceRecord | null;
  certificate?: { state: "none" | "pending" | "ready" };
  decision?: Decision | null;
  startProject?: StartProjectInfo | null;
};

export type StartResult = {
  projectId: string;
  code: string;
  draftId: string | null;
  created: boolean;
};

/** The most contacts one send may name (MAX_RECIPIENTS in apps/admin/worker/document-links.ts). */
export const MAX_RECIPIENTS = 5;

// ---- 07-N, word for word (approved, 07-Q) -----------------------------------------------------------------------------------

export const OFFER_COPY = {
  // §6 Send dialog.
  sendTitle: (numberOrTitle: string, version: number) => `Send ${numberOrTitle} v${version}`,
  sendTo: "Send to",
  sendToHint: "Contacts with portal access. Each gets their own link.",
  attach: "Attach the PDF",
  attachHint: "Off by default: the email links to the portal.",
  /** 07-Q Q13: the hint when the client's own setting starts the switch On. */
  attachHintOn: "On for this client: the PDF goes with the email.",
  message: "The message",
  noPortal: "Has no portal access yet",
  /** The owner's words (batch review M8): no contact can receive it, so Send is off; the line links to the client's Contacts tab. */
  noneWithPortal: "No contact of this client has portal access yet. Turn it on for a contact first.",
  contactsTab: "Contacts",
  /** 07-Q Q12: under the delivery list. */
  viewedHint: "Viewed means the link was opened. Email security scanners can open links too.",
  chooseOne: "Choose at least one contact.",
  sending: "Sending…",
  sentTo: (n: number) => (n === 1 ? "Sent to 1 contact." : `Sent to ${n} contacts.`),
  // §6 Delivery list.
  deliveryNote: "The email goes once the PDF is ready, usually within a minute.",
  // §6 Record panel.
  thisVersion: "This version",
  acceptance: "Acceptance",
  // §6 Start project.
  startTitle: "Start the project?",
  startBody:
    "This creates the project and its milestones from the payment schedule, and a draft of the first instalment for you to issue.",
  nothingSent: "Nothing is sent to the client.",
  starting: "Starting…",
  started: (code: string) => `Project ${code} started.`,
  // §3, the labels of a record (the client's words, the same facts for staff).
  acceptedBy: "Accepted by",
  email: "Email",
  when: "Date and time",
  // 07-ZA item 19 (owner 2026-10-30): the accepted PDF's fingerprint (the portal's word for the same fact).
  fingerprint: "PDF fingerprint",
  declinedBy: "Declined by",
  reason: REASON_LABEL,
  // The brief (ADM-PROP-08, Screens 4) and the portal's own label for the same file.
  downloadCertificate: "Download the acceptance certificate",
  startProject: "Start project",
  // 07-N §5: the certificate's labels used on the record.
  ip: "IP address",
  browser: "Browser",
} as const;

/**
 * The email as the dialog previews it: 07 §8 (subject, core sentence, "Review and accept", "Questions?") and 07-N §4 (the facts and the
 * PDF note), the same words packages/email sends (`offerSent`). The template is the source; a test keeps the two equal. T6 (07-ZE): the
 * lead sentence and the "Valid until" value say "(IST)" (`validUntilValue`), version 2 onwards has the `replaces` paragraph right after the
 * lead sentence (null for version 1), and `questions` is the 07-ZE line 4 closing line.
 */
export const EMAIL_PREVIEW = {
  from: "TecHaust Technologies, hello@techaust.com",
  subject: (kind: string, title: string, number: string, version: number) =>
    `${kind === "estimate" ? "Estimate" : "Proposal"}: ${title} (${number} v${version})`,
  /** `validUntil` null (a draft without validity days) prints "…" without "(IST)". */
  lead: (kind: string, firstName: string, validUntil: string | null) =>
    kind === "estimate"
      ? `Hi ${firstName}, your estimate is ready. It covers the line items, price and payment terms, and it's valid until ${validUntil ? validityDateIst(validUntil) : "…"}.`
      : // 07-Y item 14 (owner 2026-10-29)
        `Hi ${firstName}, your proposal is ready, with the price and payment schedule. It's valid until ${validUntil ? validityDateIst(validUntil) : "…"}.`,
  /** 07-ZE line 3, the paragraph after the lead sentence; null for version 1. */
  replaces: (version: number): string | null => offerReplacesLine(version),
  facts: { number: "Number", total: "Total", validUntil: "Valid until" },
  /** 07-ZE line 1: the "Valid until" fact's value. */
  validUntilValue: (validUntil: string): string => validityDateIst(validUntil),
  button: "Review and accept",
  attached: "The PDF is attached.",
  linked: "You can download the PDF from the same page.",
  /** 07-ZE line 4 (it replaced "Questions? Just reply to this email."). */
  questions: OFFER_EMAIL_CLOSING,
  /** 07-ZW S36: the number in the preview, or "(numbered when sent)" before the document has one (it had shown "…"). */
  number: (number: string | null): string => number ?? NUMBERED_WHEN_SENT,
  /** The subject takes S36 without its own brackets, as "(numbered when sent, v1)" (lead, under the owner's delegation for staff-only lines, 2026-12-13). */
  subjectNumber: (number: string | null): string => number ?? `${NUMBERED_WHEN_SENT.slice(1, -1)},`,
} as const;

// ---- the staff reply to an acceptance by email (07-ZE line 5; owner's Q2 answer, 2026-10-31) -------------------------------------

/** The box's two labels, approved word for word by the owner (Q2: A, 2026-10-31). */
export const STAFF_REPLY_COPY = {
  heading: "Client accepted by email?",
  copy: "Copy reply",
} as const;

/** The statuses whose version the box shows on: sent and still open, or past its last day (the reply's last sentence covers expiry). */
const STAFF_REPLY_STATUSES: ReadonlySet<string> = new Set(["sent", "viewed", "expired"]);

type StaffReplyDoc = Pick<
  DocumentView,
  "type" | "status" | "number" | "version" | "client" | "contact" | "redactedAt"
>;

/**
 * 07-ZE line 5 filled for a sent proposal or estimate: the addressed contact's first name, the number, the version and the portal of this
 * environment (`__PORTAL_ORIGIN__`, scripts/website-origin.mjs). Null where the box isn't shown: a draft, an accepted, declined or replaced
 * version, no number yet, an erased client or contact, an offer whose personal details were erased (T7), or no contact name to greet. Researched 2026-10-31, Contract Act s.7(2) (08-C RB-35).
 */
export function staffReplyText(doc: StaffReplyDoc, portalOrigin: string = PORTAL_ORIGIN): string | null {
  if (doc.type !== "proposal" && doc.type !== "estimate") return null;
  if (!STAFF_REPLY_STATUSES.has(doc.status) || !doc.number) return null;
  if (doc.client.anonymised || !doc.contact || doc.contact.anonymised) return null;
  // T7: an offer whose personal details were erased is withdrawn (owner Q1, 2026-10-31), so no reply sends anyone to accept it (Settled by the lead on the
  // safest reading, 2026-10-30 (08-C RB-37)).
  if (doc.redactedAt) return null;
  const firstName = firstNameOf(doc.contact.name);
  if (firstName === "" || portalOrigin === "") return null;
  return staffAcceptReply({ firstName, number: doc.number, version: doc.version, portalLink: portalOrigin });
}

/** The preview's PDF line for the switch's position (the send dialog always sends the switch, so this is the line that goes). */
export const pdfNote = (attached: boolean): string =>
  attached ? EMAIL_PREVIEW.attached : EMAIL_PREVIEW.linked;

/** 07-N §6: the four delivery words it has. */
const DELIVERY_N: Partial<Record<DeliveryState, string>> = {
  waiting_pdf: "Waiting for the PDF",
  queued: "Queued",
  sent: "Sent",
  failed: "Failed",
};

/** 07-N §7, by API code (the M4.5 codes; the M4.3 ones stay with `docErrorText`). */
export const OFFER_ERRORS: Record<string, string> = {
  pdf_pending: "The PDF is still being made. Try again in a minute.",
  certificate_pending: "The certificate is still being made. Try again in a minute.",
  superseded: "There's a newer version. Open the latest one.",
  expired: "This has expired and can't be accepted.",
  already_accepted: "This has already been accepted.",
  already_decided: "A decision has already been recorded.",
  recipient_invalid: "This contact can't receive it: no portal access or no email address.",
  recipients_required: "Choose at least one contact.",
  recipients_too_many: `Choose up to ${MAX_RECIPIENTS} contacts.`,
  not_a_proposal: "Only an accepted proposal can start a project.",
  no_advance_step: "The payment schedule has no first instalment to bill.",
  instalment_sac_merged: "The first instalment combines more than 10 service codes; check it before issuing.",
};

// ---- lines 07-N lacked, approved word for word in 07-Q (2026-10-26) -------------------------------------------------------

export const OFFER_PENDING = {
  deliveryHeading: "Emails",
  /** The delivery states 07-N §6 leaves out. */
  delivery: {
    sending: "Sending",
    delivered: "Delivered",
    bounced: "Bounced",
    complained: "Marked as spam",
    skipped: "Not sent",
    not_sent: "Not sent",
  } as Partial<Record<DeliveryState, string>>,
  resent: "Sent again",
  withPdf: "PDF attached",
  sendAgain: "Send again",
  revoke: "Revoke links",
  revokeTitle: "Revoke the links?",
  revokeBody:
    "Every link we emailed for this offer stops working at once, and emails still waiting to go are not sent. The client can still sign in to the portal.",
  revoking: "Revoking…",
  revoked: (links: number, cancelled: number) =>
    `${links === 1 ? "1 link" : `${links} links`} revoked, ${cancelled === 1 ? "1 waiting email" : `${cancelled} waiting emails`} stopped.`,
  via: "Accepted through",
  viaLink: "The emailed link",
  viaSession: "The portal, signed in",
  country: "Country",
  certificatePending: "The certificate is being made.",
  declinedHeading: "Declined",
  milestones: "Milestones",
  firstInstalment: "First instalment",
  instalmentType: {
    proforma: "Proforma invoice (draft)",
    tax_invoice: "Tax invoice (draft)",
    export_invoice: "Export invoice (draft)",
  } as Record<string, string>,
  openProject: "Open the project",
  missingFields: (fields: string) => `Fill in the client's ${fields} first.`,
  notResendable: "Only the latest sent version, still open, can be sent again.",
  instalmentFailed: "The first instalment can't be worked out from this client's details.",
} as const;

/** The word for a delivery state. */
export const deliveryLabel = (state: DeliveryState): string =>
  DELIVERY_N[state] ?? OFFER_PENDING.delivery[state] ?? state;

/** A delivery state's tone for its pill (icon + text, never colour alone). */
export function deliveryTone(state: DeliveryState): {
  tone: "neutral" | "success" | "warning" | "danger" | "info" | "muted";
  icon: "clock" | "send" | "check" | "ban" | "inbox";
} {
  switch (state) {
    case "waiting_pdf":
    case "queued":
    case "sending":
      return { tone: "neutral", icon: "clock" };
    case "sent":
      return { tone: "info", icon: "send" };
    case "delivered":
      return { tone: "success", icon: "check" };
    case "bounced":
    case "complained":
    case "failed":
      return { tone: "danger", icon: "ban" };
    default:
      return { tone: "muted", icon: "ban" };
  }
}

export { reasonText };

/** The words of a client field a start-project plan lacks (the API's `missing`). */
const FIELD_WORDS: Record<string, string> = { country: "country", gstin: "GSTIN", state_code: "state" };
export const missingText = (missing: readonly string[]) =>
  OFFER_PENDING.missingFields(missing.map((f) => FIELD_WORDS[f] ?? f).join(" and "));

/** The sentence for a failed M4.5 request: 07-N by code, then the pending lines, then M4.3's (07-O) sentences. */
export function offerErrorText(e: unknown): string {
  if (e instanceof RequestError) {
    const n = OFFER_ERRORS[e.code];
    if (n) return n;
    if (e.code === "not_resendable") return OFFER_PENDING.notResendable;
    if (e.code === "instalment_failed")
      return e.extra.missing?.length ? missingText(e.extra.missing) : OFFER_PENDING.instalmentFailed;
  }
  return docErrorText(e);
}

/** The same failure with the sentence as its message (the confirm dialog shows the message as it is). */
export const mappedOfferError = (e: unknown): unknown =>
  e instanceof RequestError
    ? new RequestError(e.status, e.code, offerErrorText(e), e.requestId, e.fields, e.paths, e.needs, e.extra)
    : e;

/** The first 12 hex characters of a SHA-256 (as the PDF panel and the portal show it). */
export const shortSha = (sha: string) => sha.slice(0, 12);

/**
 * The contacts the send dialog offers: live ones only, those with portal access first (they can be chosen), then those without (shown
 * with "Has no portal access yet"). The draft's own "Send to" contact, when it has access, is the one ticked (sweep finding 4: the email's
 * greeting then names that person); otherwise billing contacts with access are ticked to start with, at most `MAX_RECIPIENTS`.
 */
export function recipientChoices<
  C extends {
    id: string;
    portalAccess: boolean;
    isBilling: boolean;
    anonymisedAt: number | null;
    isPrimary: boolean;
    /** M7.2 (G4): emails to the address are stopped: listed with the reason, never ticked or sendable. */
    suppression?: unknown;
  },
>(contacts: readonly C[], preferredId: string | null = null): { choices: C[]; ticked: string[] } {
  const live = contacts.filter((c) => c.anonymisedAt === null);
  const can = live.filter((c) => c.portalAccess && !c.suppression);
  const cannot = live.filter((c) => !c.portalAccess || !!c.suppression);
  if (preferredId && can.some((c) => c.id === preferredId))
    return { choices: [...can, ...cannot], ticked: [preferredId] };
  let ticked = can.filter((c) => c.isBilling).map((c) => c.id);
  // No billing contact with access: the primary contact, when it has access, is the natural first choice.
  if (ticked.length === 0) ticked = can.filter((c) => c.isPrimary).map((c) => c.id);
  return { choices: [...can, ...cannot], ticked: ticked.slice(0, MAX_RECIPIENTS) };
}

/** Whether the version can be sent again: the latest sent version, still open (sent or viewed, not past its last day), its personal details not erased. */
export const canResend = (
  v: { status: string; validUntil: string | null; redactedAt?: number | null | undefined },
  today: string,
  latest: boolean,
) =>
  latest &&
  // T7: an offer whose personal details were erased is withdrawn and never sent again (the API answers 409 `not_resendable`).
  !isErased(v) &&
  (v.status === "sent" || v.status === "viewed") &&
  (v.validUntil === null || v.validUntil >= today);
