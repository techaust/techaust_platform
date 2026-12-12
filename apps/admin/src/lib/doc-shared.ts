// admin-10 b4 (NFR-3: a screen's first render at most 250 KB gzipped): the part of `lib/documents.ts` that the invoice, note, payment and dashboard screens
// use (the shared words, the dates, the place of supply, the error sentences by API code, one line as typed and as the API takes it), so they no longer
// load the proposal editor's state and rules with it. Moved verbatim; `lib/documents.ts` re-exports every name, so its importers are unchanged.
// Copy: 07-O (approved with 07-Q) and the lines marked through `X`/`Y`, as before. Money is formatted through core (`moneyText`), never computed here.
import { formatDate, istDate, parseIsoDate } from "@techaust/core/dates";
import { STATE_CODES } from "@techaust/core/gstin";
import type { Currency } from "../api.ts";
import { RequestError } from "../api.ts";
import type { PillTone } from "../components/display.tsx";
import { X } from "./copy-x.ts";
import { Y } from "./copy-y.ts";
import type {
  ApprovalState,
  Discount,
  DiscountKind,
  LineFigures,
  LineIn,
  QuoteStatus,
  Supply,
} from "./documents-api.ts";
import { moneyText, sentence } from "./format.ts";
import { qtyToMilli } from "./qty.ts";
import { bpToPercent, moneyFrom, percentToBp } from "./settings-form.ts";

export { moneyText };

/** 07-X §3.7: Catalogue has no text for a section (the fill route's refusal, and `GAP_COPY.nothingToFill` in lib/documents.ts). */
export const NOTHING_TO_FILL = X("Catalogue has no text for this section yet.");

// ---- 07-O copy, word for word (approved, 07-Q) ---------------------------------------------------------------------

export const DOC_COPY = {
  listHeading: "Proposals and estimates",
  // 07-O's list lines in two parts (the M3.4 pattern): the first sentence is the empty state's heading, the second its body.
  listEmptyTitle: "No proposals or estimates yet",
  listEmptyBody: "Start one from a lead or a client.",
  listNoMatch: "Try fewer filters, or search for the start of a number.",
  createTitle: "New proposal or estimate",
  forClient: "For a client",
  forLead: "For a lead",
  type: "Type",
  services: "Services",
  createButton: "Create draft",
  createHint:
    "The matching template fills in the sections, lines and payment schedule. You can change everything before sending.",
  writtenPerProposal: "Write this section for this client, or hide it.",
  alwaysIncluded: "Always included: the estimate, terms and acceptance sections can't be hidden.",
  lineDiscount: "Line discount",
  documentDiscount: "Document discount",
  fixed: "Fixed",
  percent: "Percent",
  cgst: "CGST",
  sgst: "SGST",
  igst: "IGST",
  roundOff: "Round-off",
  total: "Total",
  previewNote: "A preview: the tax is fixed on the invoice.",
  instalment: "Instalment",
  when: "When",
  share: "Share",
  amount: "Amount",
  whatYouGet: "What you get",
  targetDate: "Target date",
  scheduleRule: "Instalments always add up to the total.",
  sendTo: "Send to",
  noContact: "No contact chosen yet: you choose recipients when sending.",
  useNewerTerms: "Use newer terms",
  saving: "Saving…",
  saved: "Saved",
  needsResave: "Prices or tax rules changed since this draft was saved. Save it once to update the figures.",
  customLine: "Custom line: not from the catalogue",
  // §4
  overTen: "More than 10 % off catalogue prices needs the owner's approval before sending.",
  overTenOwner: "More than 10 % off catalogue prices. As the owner, you can send it without approval.",
  requestTitle: "Ask the owner to approve",
  reason: "Reason",
  sendRequest: "Send request",
  requestNote: "The approval applies to this version only. Any change afterwards needs a new approval.",
  approvalPending: "Approval pending",
  approvalExpired: "Approval expired: the document changed after the request.",
  approvalsHeading: "Approvals",
  approvalsEmpty: "Nothing waiting for your approval.",
  colDocument: "Document",
  colRequestedBy: "Requested by",
  colDiscount: "Discount",
  colTotal: "Total",
  colRequested: "Requested",
  noteOptional: "Note (optional)",
  approve: "Approve",
  reject: "Reject",
  // §5
  sendIntro: "Sending gives this version its number and freezes it. Changes afterwards make a new version.",
  send: "Send",
  versionsHeading: "Versions",
  reviseTitle: "Make a new version?",
  reviseButton: "Make new version",
  discardTitle: "Discard this draft?",
  discardBody: "This can't be undone.",
  discardButton: "Discard",
  invoiceButton: "Create invoice draft",
  invoiceDone: "Invoice draft created.",
  startDate: "Start date",
  billingDay: "Billing day",
  careButton: "Create care plan",
  // §7
  clientTab: "Proposals and estimates",
  clientTabEmptyTitle: "No proposals or estimates for this client yet",
} as const;

export const lineColumns = {
  description: "Description",
  quantity: "Quantity",
  rate: "Rate",
  discount: "Discount",
  taxable: "Taxable",
  tax: "Tax",
  amount: "Amount",
} as const;

/**
 * FX-4 (full audit A5 3; 07-Y, PENDING, marked until approved): the totals row's name says where its discount comes from, never "Document discount" for a
 * line's own discount. The amount is the server's one `discountMinor` (lines and document together); the screen never splits or adds it, so a draft
 * with both says so in the row's name, and each line's own discount stays in its row of the lines.
 */
export function discountRowLabel(has: { lines: boolean; document: boolean }): string {
  if (has.lines && has.document) return Y("Discounts (lines and document)");
  if (has.lines) return Y("Line discounts");
  return DOC_COPY.documentDiscount;
}

/** Whether a stored discount takes anything off (a zero discount takes nothing). */
const takesOff = (d: { value: number } | null | undefined): boolean => !!d && d.value > 0;

export type DiscountSources = { lines: boolean; document: boolean };

/** Where a stored view's discount comes from (a frozen view, or a draft as last saved): its lines' own discounts, the document's, or both. */
export const discountSources = (v: {
  lines: readonly { discount: { value: number } | null }[];
  discount: { value: number } | null;
}): DiscountSources => ({ lines: v.lines.some((l) => takesOff(l.discount)), document: takesOff(v.discount) });

/**
 * FX-4 review L1: a draft's row is named from what is SAVED, never from what is typed, so its name and its amount (the server's `discountMinor`, from the
 * last save) always describe the same discount. The proposal editor keeps these in `figures.discounts`: from the read (`discountSources`), then from
 * each save's own lines and discount as sent (`sentDiscounts`), taken only when the server answers. The invoice editor reads its saved view.
 */
export const sentDiscounts = (patch: {
  lines?: readonly { discount?: { value: number } | null | undefined }[] | undefined;
  fields?: { discount?: { value: number } | null | undefined } | undefined;
}): Partial<DiscountSources> => ({
  ...(patch.lines ? { lines: patch.lines.some((l) => takesOff(l.discount)) } : {}),
  ...(patch.fields ? { document: takesOff(patch.fields.discount) } : {}),
});

export const placeOfSupplyText = (label: string) => `Place of supply: ${label}`;
export const inWords = (words: string) => `In words: ${words}`;

// ---- 07-O §9: the designer's drafts, accepted by the lead as wording (approved with 07-Q) ----------

export const DOC_PENDING = {
  enterQty: "Enter a quantity like 1 or 2.5.",
  enterPercent: "Enter a percentage like 10 or 12.5.",
  enterDescription: "Enter a description.",
  enterLabel: "Enter a name for this instalment.",
  enterSac: "Enter the six-digit SAC code.",
  enterValidity: "Enter a number of days from 1 to 90.",
  /** No title yet: what a version is called in a title or a list until it has one. */
  untitled: "Untitled",
  sectionKind: "Section",
  noLines: "No lines yet. Add a line from the catalogue or a custom line.",
  addCatalogueLine: "Add from the catalogue",
  addCustomLine: "Add a custom line",
  addStep: "Add an instalment",
  addSection: "Add a section",
  chooseService: "Choose a service",
  chooseLead: "Search by the start of a lead reference or email",
  leadNoClient: "Convert this lead to a client first.",
  pickServices: "Choose at least one service.",
  pickClient: "Choose a client.",
  pickLead: "Choose a lead.",
  /** The heading of a sent version's actions panel (a new version, the conversions). */
  nextHeading: "Next steps",
  showMoreRequests: "Show more requests",
  /** When the API cannot name the person (a removed member). */
  theOwner: "the owner",
  noOpenApprovals: "No requests match these filters.",
  linesLoadFailed: "Couldn't load this service's lines. Close the dialog and try again.",
  /** 07-O §9 ends it with a full stop; as an empty state's heading it goes without (the M3.4 pattern). */
  listNoMatchTitle: "No proposals or estimates match these filters",
  searchNumber: "Search by number",
  /** M7.3 C23 (ADM-G-05): the list's search, by a number or a client's code or name. */
  searchNumberOrClient: "Search by number or client",
  /**
   * M7.3, the lead's triage of D1 (Q2): a search that matches nothing, "No proposals or estimates match. Search for the start of a number, a client code or a
   * client name." Its first sentence is the empty state's heading (without its full stop, the M3.4 pattern), the second its body.
   */
  searchNoMatchTitle: "No proposals or estimates match",
  searchNoMatchBody: "Search for the start of a number, a client code or a client name.",
  searchNoMatch: "No proposal or estimate has a number starting with that.",
  customLinesCount: (n: number) => (n === 1 ? "1 custom line" : `${n} custom lines`),
  customLinesHint: "Custom lines don't count towards the discount limit.",
  readOnlyDraft: "Your role can read this draft but not change it.",
  openCarePlan: "Open the care plan",
  newerDraftExists: "A newer version of this document exists.",
  openLatest: "Open the newest version",
} as const;

/** "05 Nov 2026" from a stored IST day. */
export function dayText(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = parseIsoDate(iso);
  return d ? formatDate(d) : null;
}

/** "West Bengal (19)", or "Outside India (96)" for an export (docs/06 §7.3). */
export function placeOfSupplyLabel(code: string): string {
  if (code === "96") return "Outside India (96)";
  const s = (STATE_CODES as Record<string, { name: string } | undefined>)[code];
  return s ? `${s.name} (${code})` : code;
}

/** CGST and SGST for a supply within the state, IGST otherwise (export with IGST included); LUT exports carry no tax lines. */
export const taxLinesOf = (supply: Supply | null): ("cgst" | "sgst" | "igst")[] =>
  !supply ? [] : supply.type === "intra" ? ["cgst", "sgst"] : supply.type === "export_lut" ? [] : ["igst"];

/** The tax of one line, as the server worked it out (CGST + SGST is shown as the pair, never added here). */
export function lineTaxText(f: LineFigures | undefined, currency: Currency, supply: Supply | null): string {
  if (!f || f.taxableMinor === null) return "";
  const kinds = taxLinesOf(supply);
  if (kinds.length === 0) return moneyText(0, currency);
  if (kinds[0] === "igst") return moneyText(f.igstMinor ?? 0, currency);
  return `${moneyText(f.cgstMinor ?? 0, currency)} + ${moneyText(f.sgstMinor ?? 0, currency)}`;
}

export const rateText = (bp: number) => `${bpToPercent(bp)} %`;

// ---- errors ------------------------------------------------------------------------------------------------------------------

/** 07-O §6, by API code. */
export const DOC_ERRORS = {
  approval_required: "This needs the owner's approval before sending.",
  approval_not_needed: "No approval is needed: the discount is 10 % or less.",
  approval_pending: "An approval request is already waiting.",
  approval_exists: "This version is already approved.",
  approval_expired: "This approval expired because the document changed.",
  approval_decided: "This request has already been decided.",
  stale_version: "Someone else saved this at the same moment. Reload and try again.",
  frozen: "This version has been sent and can't be changed. Make a new version instead.",
  not_draft: "This version has been sent and can't be changed. Make a new version instead.",
  draft_exists: "A draft of the next version already exists.",
  not_latest: "Only the newest version can be revised.",
  already_accepted: "This proposal has been accepted and can't be revised.",
  unresolved_placeholders: "Some placeholders have no value yet.",
  terms_missing: "There are no proposal terms yet. Add them in Settings, Terms.",
  choose_default_lines: "Choose the default lines for {service}.",
  service_duplicate: "This service is listed twice.",
  default_line_duplicate: "This default line is chosen twice.",
  too_many_lines: "A document can have up to 100 lines.",
  line_catalogue_changed: "The catalogue price of this line changed. Save to update it.",
  line_tax_fixed: "The tax on this line comes from the catalogue and can't be changed here.",
  content_changed: "The document changed while it was being sent. Reload and try again.",
  numbering_changed: "The numbering settings changed while it was being sent. Try again.",
  schedule_missing: "Add a payment schedule before sending.",
  title_required: "Add a title.",
  no_lines: "Add at least one line.",
  tax_errors: "Fix the tax problems shown before sending.",
  sections_invalid: "A required section is missing or too long.",
  client_anonymised: "This client's or contact's details were erased, so this can't be sent.",
  contact_anonymised: "This client's or contact's details were erased, so this can't be sent.",
  not_accepted: "Only an accepted version can be converted.",
  already_converted: "This version has already been converted.",
  converted_to_care_plan:
    "This estimate has already become a care plan, so it can't also become an invoice draft.",
  converted_to_invoice: "This estimate already has an invoice draft, so it can't also become a care plan.",
  included_minutes_required: "Enter the included hours for this plan.",
  not_an_estimate: "Only an estimate can be converted this way.",
  not_a_care_estimate: "Only a care-plan estimate can become a care plan.",
  currency_mismatch: "The currencies don't match.",
  monthly_line_in_proposal: "Monthly lines belong in a care-plan estimate, not a proposal.",
  lead_has_proposal: "This lead already has a proposal.",
  lead_client_mismatch: "This lead belongs to a different client.",
  // 07-O §10
  approval_rejected: "The owner rejected this version. Change it before asking again.",
  // 07-X §3.7 (B2's fill route)
  nothing_to_fill: NOTHING_TO_FILL,
  // FX-3 (FX-1 follow-up): a send refused because the proposal or estimate series has no number left this FY; the meaning of the invoice line
  // (lib/invoices.ts `series_full`). 07-Y, pending the owner.
  series_full: Y(
    "This series has run out of numbers for the year. Change the numbering format in Settings › Numbering.",
  ),
} as const;
export const errorFor = (code: string): string | undefined =>
  Object.hasOwn(DOC_ERRORS, code) ? (DOC_ERRORS as Record<string, string>)[code] : undefined;

/** Codes whose 07-O sentence names a service: `{service}` is filled in by the caller when it knows which. */
const SERVICE_ERRORS: Record<string, (service: string, currency: string) => string> = {
  service_inactive: (s) => `${s} is retired and can't be added.`,
  service_not_priced: (s, c) => `${s} has no price in ${c}.`,
  choose_default_lines: (s) => `Choose the default lines for ${s}.`,
};

/** The sentence for a failed M4.3 request: 07-O by code, else the server's own words as a sentence. */
export function docErrorText(
  e: unknown,
  ctx: { service?: string | undefined; currency?: string | undefined } = {},
): string {
  if (!(e instanceof RequestError)) return "Couldn't reach the server. Check your connection and try again.";
  const svc = Object.hasOwn(SERVICE_ERRORS, e.code) ? SERVICE_ERRORS[e.code] : undefined;
  if (svc && ctx.service) return svc(ctx.service, ctx.currency ?? "");
  return errorFor(e.code) ?? sentence(e.message);
}

/** The same failure with 07-O's sentence as its message (for the confirm dialog, which shows the message as it is). */
export const mappedError = (e: unknown): unknown =>
  e instanceof RequestError ? new RequestError(e.status, e.code, docErrorText(e), e.requestId) : e;

export type LineDraft = {
  /** The screen's key: stable from the moment the line exists, before and after the server gives it an id. */
  uid: string;
  id: string | null;
  catalogueItemId: string | null;
  catalogueLine: string | null;
  catalogueRateMinor: number | null;
  /** A catalogue line added on this screen: the service's default line it came from (sent once, with the new line). */
  defaultLine: string | null;
  /** The service's code, for the marker (only known for lines added on this screen). */
  code: string | null;
  description: string;
  detail: string;
  sac: string;
  gstRate: string;
  unit: string;
  qty: string;
  rate: string;
  discKind: DiscountKind;
  disc: string;
};

let seq = 0;
export const uid = (p = "u") => `${p}${++seq}`;

export type LineErrors = Partial<Record<"description" | "qty" | "rate" | "disc" | "sac" | "gstRate", string>>;

/** A typed discount in the API's units (basis points or minor units), or the sentence that says what is wrong. */
export const parseDiscount = (
  kind: DiscountKind,
  text: string,
  currency: Currency,
): { ok: true; value: { kind: DiscountKind; value: number } | null } | { ok: false; error: string } => {
  if (text.trim() === "") return { ok: true, value: null };
  if (kind === "percent") {
    const bp = percentToBp(text);
    return bp === null
      ? { ok: false, error: DOC_PENDING.enterPercent }
      : { ok: true, value: { kind, value: bp } };
  }
  const m = moneyFrom(text, currency);
  return m.ok ? { ok: true, value: { kind, value: m.minor } } : { ok: false, error: m.error };
};

/** The problems with one line as typed (empty = it can be saved). */
export function lineErrors(l: LineDraft, currency: Currency): LineErrors {
  const e: LineErrors = {};
  if (l.description.trim() === "") e.description = DOC_PENDING.enterDescription;
  if (qtyToMilli(l.qty) === null) e.qty = DOC_PENDING.enterQty;
  // A catalogue line added here may leave its rate empty: the server then takes the catalogue price.
  if (!(l.id === null && l.catalogueItemId && l.rate.trim() === "")) {
    const r = moneyFrom(l.rate, currency);
    if (!r.ok) e.rate = r.error;
  }
  const d = parseDiscount(l.discKind, l.disc, currency);
  if (!d.ok) e.disc = d.error;
  if (l.catalogueItemId === null) {
    if (l.sac.trim() !== "" && !/^\d{6}$/.test(l.sac.trim())) e.sac = DOC_PENDING.enterSac;
    if (l.gstRate.trim() !== "" && percentToBp(l.gstRate) === null) e.gstRate = DOC_PENDING.enterPercent;
  }
  return e;
}

export const nul = (s: string) => (s.trim() === "" ? null : s.trim());

/** One line as the API takes it (the invoice editor sends the same shape). */
export function lineIn(l: LineDraft, currency: Currency): LineIn {
  const out: LineIn = {
    description: l.description.trim(),
    detail: nul(l.detail),
    qtyMilli: qtyToMilli(l.qty) as number,
    unit: l.unit,
    discount: (parseDiscount(l.discKind, l.disc, currency) as { ok: true; value: Discount | null }).value,
  };
  if (l.id !== null) out.id = l.id;
  else if (l.catalogueItemId) {
    out.catalogueItemId = l.catalogueItemId;
    if (l.defaultLine) out.defaultLine = l.defaultLine;
  }
  if (l.rate.trim() !== "")
    out.rateMinor = (moneyFrom(l.rate, currency) as { ok: true; minor: number }).minor;
  if (l.catalogueItemId === null) {
    out.sac = nul(l.sac);
    const bp = l.gstRate.trim() === "" ? null : percentToBp(l.gstRate);
    if (bp !== null) out.gstRateBp = bp;
  }
  return out;
}

/** An instant as its IST day ("05 Nov 2026"). */
export const formatIstDay = (ms: number): string => formatDate(istDate(ms));

// ---- moved with the invoice screens' imports (admin-10 b4) ----

export const DOC_TOASTS = {
  created: "Draft created.",
  saved: "Draft saved.",
  revised: "New version made.",
  discarded: "Draft discarded.",
  requested: "Approval requested.",
  approved: "Approved.",
  rejected: "Rejected.",
} as const;

export const notSaved = (reason: string) => `Not saved: ${reason}`;

export const OPEN_IT = "Open it";

/** 07-O §5. "Pending approval" is never stored: it is the draft's approval record (owner, 2026-10-07). */
export const STATUS_LABELS: Record<QuoteStatus | "pending_approval", string> = {
  draft: "Draft",
  pending_approval: "Pending approval",
  sent: "Sent",
  viewed: "Viewed",
  accepted: "Accepted",
  // The client's word since M4.5 (owner's approval of the preview, 2026-10-25: docs/06 §5.5 "Rejected" becomes "Declined").
  rejected: "Declined",
  expired: "Expired",
  revised: "Revised",
};

export const APPROVAL_LABELS: Record<Exclude<ApprovalState, "none">, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  expired: "Expired",
};

/** A tab's count of the requests waiting in it ("3", or "50+" past the first page), read out as "3 pending"; nothing when none wait. */
export function pendingBadge(w: { n: number; more: boolean } | null): { text: string; label: string } | null {
  if (!w || w.n === 0) return null;
  const text = `${w.n}${w.more ? "+" : ""}`;
  return { text, label: `${text} ${APPROVAL_LABELS.pending.toLowerCase()}` };
}

/**
 * Waits until no save or fill is in flight (round 4, L5): a request started while the one awaited ran (a fill after a save, say) is
 * waited for too, so a save never builds its request on a version that is about to change. Each promise is awaited once: one that stays
 * in the slot after it settled ends the wait instead of spinning.
 */
export async function waitForInflight(slot: { current: Promise<unknown> | null }): Promise<void> {
  let seen: Promise<unknown> | null = null;
  while (slot.current !== null && slot.current !== seen) {
    seen = slot.current;
    await seen.catch(() => null);
  }
}

export type PillIcon = "pencil" | "clock" | "send" | "eye" | "check" | "ban" | "archive";
export type Pill = { tone: PillTone; icon: PillIcon; outline?: boolean };
export const APPROVAL_PILLS: Record<Exclude<ApprovalState, "none">, Pill> = {
  pending: { tone: "warning", icon: "clock" },
  approved: { tone: "success", icon: "check" },
  rejected: { tone: "muted", icon: "ban" },
  expired: { tone: "muted", icon: "archive" },
};
