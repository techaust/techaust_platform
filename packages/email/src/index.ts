// @techaust/email: templates (HTML + text), header sanitising and the SES v2 client (docs/05 §11.1).

import { isNonTransactional } from "@techaust/core/email-templates";
import {
  alertProformaDue,
  alertUnbilled,
  type DocumentEmailData,
  type DocumentKind,
  documentSent,
  lutReminder,
  reminderSent,
} from "./billing.ts";
import { deedSigned } from "./deeds.ts";
import { staffApprovalIssueDecided, staffApprovalIssueRequested } from "./invoices.ts";
import {
  DIGEST_KEYS,
  digestWeekly,
  REFUND_REVERSED_KEYS,
  REFUND_SENT_KEYS,
  refundReversedEmail,
  refundSent,
  SIGNIN_UNFINISHED_KEYS,
  STAFF_NOTIFICATION_KEYS,
  staffNotification,
  staffSigninUnfinished,
} from "./notifications.ts";
import {
  approvalDecided,
  approvalRequested,
  offerAcceptedClient,
  offerAcceptedStaff,
  offerDeclinedStaff,
  offerSent,
} from "./offers.ts";
import { receiptSent } from "./receipts.ts";
import { edfReminder, realisationAlert } from "./reports.ts";
import { REQUEST_RECEIVED_KEYS, requestReceived } from "./requests.ts";
import {
  type LayoutOptions,
  leadAcknowledgement,
  leadAlert,
  leadReply,
  portalMagicLink,
  type Rendered,
  staffInvite,
  staffLockout,
  staffLockoutOwner,
  staffNewDevice,
  staffTwoFaChange,
  WHY,
  withTestNotice,
} from "./templates.ts";

export * from "./billing.ts";
export * from "./deeds.ts";
export * from "./headers.ts";
export * from "./invoices.ts";
export * from "./notifications.ts";
export * from "./offers.ts";
export * from "./receipts.ts";
export * from "./reports.ts";
export * from "./requests.ts";
export * from "./templates.ts";
export * from "./transport.ts";

/**
 * Senders (docs/05 §11.1): replies go to the matching Zoho mailbox. `noReply` sends the sign-in link and the staff security
 * emails (04 §0 Q-P3-5); replies to them go to `contact@techaust.com` (owner, 2026-10-23).
 */
export const SENDERS = {
  hello: { name: "TecHaust Technologies", address: "hello@techaust.com" },
  noReply: { name: "TecHaust Technologies", address: "no-reply@techaust.com" },
  /** M5.4 (LD65, docs/13 2026-10-07): invoices, proformas, notes and payment reminders; replies go back to billing@. */
  billing: { name: "TecHaust Technologies", address: "billing@techaust.com" },
} as const;

/** The data of a client document email, exactly the keys of `INVOICE_EMAIL_DATA` (@techaust/core/invoices). */
const documentData = (get: (k: string) => string): DocumentEmailData => ({
  first_name: get("first_name"),
  number: get("number"),
  issue_date: get("issue_date"),
  due_date: get("due_date"),
  total: get("total"),
  balance: get("balance"),
  url: get("url"),
  attached: get("attached"),
  parent_number: get("parent_number"),
  sender_name: get("sender_name"),
  reason: get("reason"),
  parent_balance: get("parent_balance"),
  paid: get("paid"),
  settled: get("settled"),
  bank: get("bank"),
});

/** M5.4: the template key of each client document email and the document it names. */
const DOCUMENT_TEMPLATES: Record<string, DocumentKind> = {
  "invoice.sent": "invoice",
  "proforma.sent": "proforma",
  "credit_note.sent": "credit_note",
  "debit_note.sent": "debit_note",
};

/** Where a reply to a `no-reply@` email goes (owner, 2026-10-23). */
export const NO_REPLY_REPLY_TO = "contact@techaust.com";

type Data = Record<string, string>;

const acceptedData = (get: (k: string) => string) => ({
  typed_name: get("typed_name"),
  email: get("email"),
  accepted_at_ist: get("accepted_at_ist"),
  title: get("title"),
  number: get("number"),
  version: get("version"),
  url: get("url"),
  next_step: get("next_step"),
  // 07-Y item 13: "proposal" or "estimate" (empty: a proposal, as older queued messages carry no kind).
  kind: get("kind"),
});

const who = (get: (k: string) => string) => ({ name: get("name"), first_name: get("first_name") });

/** Exactly the keys a template reads (missing ones are ""). */
const pick = <K extends string>(get: (k: string) => string, keys: readonly K[]): Record<K, string> =>
  Object.fromEntries(keys.map((k) => [k, get(k)])) as Record<K, string>;

/** The emails to a client's portal contacts: their "why" line names the client (07-ZX X36) when the message carries `client_name`. */
const CLIENT_TEMPLATES: ReadonlySet<string> = new Set([
  "invoice.sent",
  "proforma.sent",
  "credit_note.sent",
  "debit_note.sent",
  "reminder.sent",
  "receipt.sent",
  "refund.sent",
  "refund.reversed",
  "deed.signed",
  "offer.sent",
  "offer.accepted.client",
  "request.received",
]);
/** The emails to someone who wrote to us on the website (07-ZX X36). */
const WEBSITE_TEMPLATES: ReadonlySet<string> = new Set(["lead.acknowledgement", "lead.reply"]);
/**
 * The emails with no "why" line of ours: the invite (the reader isn't a member yet, and it says what to do if it wasn't expected), and the two whose own
 * footer already says why (the digest's S2, the notification's S4).
 */
const NO_WHY: ReadonlySet<string> = new Set(["staff.invite", "digest.weekly", "staff.notification"]);

/** Why the reader gets this email (07-ZX X36, ZX-S7): client contacts, website senders, staff; none when the line would have to guess. */
export function whyLineFor(template: string, data: Data): string | undefined {
  if (NO_WHY.has(template)) return undefined;
  if (WEBSITE_TEMPLATES.has(template)) return WHY.website;
  // the sign-in link names the client it signs in to
  const client = (template === "portal.magic_link" ? data.org_name : data.client_name)?.trim() ?? "";
  if (CLIENT_TEMPLATES.has(template) || template === "portal.magic_link")
    return client ? WHY.client(client) : undefined;
  return WHY.staff;
}

/**
 * Renders a queued message to its email and picks the sender. A message with `test_name` in its data is a Settings test send
 * (07-H): the subject and a first line say so.
 */
export function renderEmail(
  template: string,
  data: Data,
  layoutOpts: LayoutOptions,
): Rendered & { from: { name: string; address: string }; replyTo: string; nonTransactional: boolean } {
  const why = whyLineFor(template, data);
  const opts: LayoutOptions = why ? { ...layoutOpts, why } : layoutOpts;
  // Every template finishes its own text with `opts.why` and its own footer lines (`finishText`, portal-10 R-D3).
  const r = renderTemplate(template, data, opts);
  const testName = data.test_name;
  // M7.2 (C.4, L16): whether the email is non-transactional (the weekly digest only): the consumer then adds the one-click headers and its configuration set.
  const nonTransactional = isNonTransactional(template);
  return testName ? { ...r, ...withTestNotice(r, testName), nonTransactional } : { ...r, nonTransactional };
}

/**
 * Renders a queued message to its email and picks the sender. Unknown templates throw (the consumer acknowledges
 * and logs them `failed`: retrying cannot help).
 */
function renderTemplate(
  template: string,
  data: Data,
  opts: LayoutOptions,
): Rendered & { from: { name: string; address: string }; replyTo: string } {
  const hello = { from: SENDERS.hello, replyTo: SENDERS.hello.address };
  const noReply = { from: SENDERS.noReply, replyTo: NO_REPLY_REPLY_TO };
  const billing = { from: SENDERS.billing, replyTo: SENDERS.billing.address };
  const get = (k: string) => data[k] ?? "";
  const documentKind = DOCUMENT_TEMPLATES[template];
  if (documentKind) return { ...billing, ...documentSent(documentKind, documentData(get), opts) };
  switch (template) {
    case "reminder.sent":
      return {
        ...billing,
        ...reminderSent(
          { ...documentData(get), offset_days: get("offset_days"), when: get("when"), kind: get("kind") },
          opts,
        ),
      };
    case "alert.unbilled":
      return {
        ...noReply,
        ...alertUnbilled(
          {
            owner_first_name: get("owner_first_name"),
            client_name: get("client_name"),
            admin_url: get("admin_url"),
            milestone_title: get("milestone_title"),
            delivered_date: get("delivered_date"),
            days_since: get("days_since"),
          },
          opts,
        ),
      };
    case "alert.proforma_due":
      return {
        ...noReply,
        ...alertProformaDue(
          {
            owner_first_name: get("owner_first_name"),
            client_name: get("client_name"),
            admin_url: get("admin_url"),
            milestone_title: get("milestone_title"),
            delivered_date: get("delivered_date"),
            days_since: get("days_since"),
            proforma_number: get("proforma_number"),
            balance: get("balance"),
          },
          opts,
        ),
      };
    case "lut.reminder":
      return {
        ...noReply,
        ...lutReminder(
          {
            owner_first_name: get("owner_first_name"),
            fy_label: get("fy_label"),
            state: get("state"),
            admin_url: get("admin_url"),
          },
          opts,
        ),
      };
    case "edf.reminder":
      return {
        ...noReply,
        ...edfReminder(
          {
            owner_first_name: get("owner_first_name"),
            month_label: get("month_label"),
            count: get("count"),
            due_date: get("due_date"),
            link: get("link"),
          },
          opts,
        ),
      };
    case "realisation.alert":
      return {
        ...noReply,
        ...realisationAlert(
          {
            owner_first_name: get("owner_first_name"),
            stage: get("stage"),
            number: get("number"),
            client: get("client"),
            currency: get("currency"),
            outstanding: get("outstanding"),
            due_date: get("due_date"),
            link: get("link"),
          },
          opts,
        ),
      };
    case "lead.acknowledgement":
      return {
        ...hello,
        ...leadAcknowledgement(
          {
            first_name: get("first_name"),
            service_name: get("service_name"),
            ref: get("ref"),
            cal_link: get("cal_link"),
          },
          opts,
        ),
      };
    case "lead.alert":
      return {
        ...hello,
        ...leadAlert(
          {
            ref: get("ref"),
            service_name: get("service_name"),
            budget_band: get("budget_band"),
            country: get("country"),
            name: get("name"),
            email: get("email"),
            phone: get("phone"),
            company: get("company"),
            timeline: get("timeline"),
            currency: get("currency"),
            tools: get("tools"),
            call_window: get("call_window"),
            message: get("message"),
            source_page: get("source_page"),
            type: get("type"),
            plan: get("plan"),
            admin_url: get("admin_url"),
            failed_queue: get("failed_queue"),
          },
          opts,
        ),
      };
    case "portal.magic_link":
      return {
        ...noReply,
        ...portalMagicLink(
          {
            url: get("url"),
            org_name: get("org_name"),
            expires_at: get("expires_at"),
            accounts: get("accounts"),
          },
          opts,
        ),
      };
    case "staff.new_device":
      return {
        ...noReply,
        ...staffNewDevice(
          {
            ...who(get),
            time: get("time"),
            device: get("device"),
            location: get("location"),
            role: get("role"),
          },
          opts,
        ),
      };
    case "staff.2fa_change":
      return {
        ...noReply,
        ...staffTwoFaChange(
          { ...who(get), time: get("time"), change: get("change"), role: get("role") },
          opts,
        ),
      };
    case "staff.lockout":
      return { ...noReply, ...staffLockout({ ...who(get), time: get("time"), role: get("role") }, opts) };
    case "staff.lockout_owner":
      return {
        ...noReply,
        ...staffLockoutOwner(
          {
            ...who(get),
            time: get("time"),
            member_name: get("member_name"),
            admin_url: get("admin_url"),
          },
          opts,
        ),
      };
    case "staff.invite":
      return {
        ...noReply,
        ...staffInvite({ inviter_name: get("inviter_name"), role: get("role"), url: get("url") }, opts),
      };
    case "lead.reply":
      return { ...hello, ...leadReply({ subject: get("subject"), body: get("body") }, opts) };
    case "receipt.sent":
      // M6.5 (Q-P3-5): from billing@, replies to billing@; 07-ZO lines 11 and 12 (the builder's plain template; the designer finishes it).
      return {
        ...billing,
        ...receiptSent(
          {
            number: get("number"),
            amount: get("amount"),
            date: get("date"),
            attached: get("attached"),
            url: get("url"),
          },
          opts,
        ),
      };
    // M7.2: the digest and the staff emails from no-reply@ (Reply-To contact@; docs/05 §11.1), the refund email from billing@ (Q-P3-5, as the receipt).
    case "digest.weekly":
      return { ...noReply, ...digestWeekly(pick(get, DIGEST_KEYS), opts) };
    case "staff.notification":
      return { ...noReply, ...staffNotification(pick(get, STAFF_NOTIFICATION_KEYS), opts) };
    case "refund.sent":
      return { ...billing, ...refundSent(pick(get, REFUND_SENT_KEYS), opts) };
    // M6–M7 audit AU1: a refund that came back, from billing@ like the refund email (07-ZT, behind `APPROVED_07ZT`).
    case "refund.reversed":
      return { ...billing, ...refundReversedEmail(pick(get, REFUND_REVERSED_KEYS), opts) };
    // M7.4 (D.8, L32): the acknowledgement of a portal request, from hello@ like the lead acknowledgement (07-ZR; the builder's plain template).
    case "request.received":
      return { ...hello, ...requestReceived(pick(get, REQUEST_RECEIVED_KEYS), opts) };
    case "staff.signin_unfinished":
      return { ...noReply, ...staffSigninUnfinished(pick(get, SIGNIN_UNFINISHED_KEYS), opts) };
    case "deed.signed":
      // T11: 07-ZJ lines 8 to 11 (approved by the lead under the owner's delegation, 2026-11-01); the sender follows the offer emails (the client's proposal
      // or estimate came from hello@).
      return {
        ...hello,
        ...deedSigned(
          {
            first_name: get("first_name"),
            number: get("number"),
            offer_type: get("offer_type"),
            offer_number: get("offer_number"),
            offer_version: get("offer_version"),
            url: get("url"),
          },
          opts,
        ),
      };
    case "offer.sent":
      return {
        ...hello,
        ...offerSent(
          {
            first_name: get("first_name"),
            kind: get("kind"),
            title: get("title"),
            number: get("number"),
            version: get("version"),
            valid_until: get("valid_until"),
            total: get("total"),
            url: get("url"),
            attached: get("attached"),
            sender_name: get("sender_name"),
          },
          opts,
        ),
      };
    case "offer.accepted.client":
      return { ...hello, ...offerAcceptedClient(acceptedData(get), opts) };
    case "offer.accepted.staff":
      return { ...hello, ...offerAcceptedStaff(acceptedData(get), opts) };
    case "offer.declined.staff":
      return {
        ...hello,
        ...offerDeclinedStaff(
          {
            name: get("name"),
            number: get("number"),
            version: get("version"),
            title: get("title"),
            reason: get("reason"),
            note: get("note"),
            url: get("url"),
          },
          opts,
        ),
      };
    case "approval.requested":
      // M5.1: an invoice issue request rides on the same key with `kind: "issue"` (07-R §3 words, from no-reply@).
      if (get("kind") === "issue")
        return {
          ...noReply,
          ...staffApprovalIssueRequested(
            {
              requester_name: get("requester_name"),
              client_name: get("client_name"),
              amount: get("amount"),
              admin_url: get("admin_url"),
              // M5.3: a credit or debit note names itself and its invoice (07-T §8); absent for an invoice
              document_type: get("document_type"),
              parent_number: get("parent_number"),
            },
            opts,
          ),
        };
      return {
        ...hello,
        ...approvalRequested(
          {
            requester_name: get("requester_name"),
            request_reason: get("request_reason"),
            title: get("title"),
            version: get("version"),
            amount: get("amount"),
            admin_url: get("admin_url"),
          },
          opts,
        ),
      };
    case "approval.decided":
      if (get("kind") === "issue")
        return {
          ...noReply,
          ...staffApprovalIssueDecided(
            {
              decision: get("decision"),
              client_name: get("client_name"),
              number: get("number"),
              decision_note: get("decision_note"),
              admin_url: get("admin_url"),
              document_type: get("document_type"),
            },
            opts,
          ),
        };
      return {
        ...hello,
        ...approvalDecided(
          {
            decision: get("decision"),
            approver_name: get("approver_name"),
            title: get("title"),
            version: get("version"),
            decision_note: get("decision_note"),
            admin_url: get("admin_url"),
          },
          opts,
        ),
      };
    default:
      throw new Error(`Unknown email template: ${template}`);
  }
}
