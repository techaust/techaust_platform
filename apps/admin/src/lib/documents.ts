// The words and the pure rules of the M4.3 screens (ADM-PROP-01..07, ADM-EST-01..02, ADM-APR-01..02, ADM-G-04): 07-O word for word, the
// status labels and pills, the error sentences by API code, the editor's state (what a person typed, as text) and the two pure steps of
// autosave: `buildPatch` (the parts that changed, in the API's units) and `applySave` (the server's figures and ids onto the screen, never
// replacing what the person is typing). Pure, so the copy and the rules are tested without a browser.
//
// Copy: 07-O (docs/07-content-appendix/O-m4.3-proposal-screens.md) is approved by the owner (with 07-Q, 2026-10-26). The sentences
// the screens added after 07-O §3–§8 are 07-O §9 (`DOC_PENDING`: the lead accepted them as drafts, so they no longer carry a tag) and
// §10 (the review fixes). Labels (buttons, columns, field names) come from 07-O, the PRD and the existing screens.
//
// Money: amounts are the server's minor units, formatted through core (`moneyText`); typed amounts are parsed through core
// (`moneyFrom`). Nothing here adds, multiplies or rounds money.
import { type CareFromEstimate, careFromEstimate, type EstimateCareLine } from "@techaust/core/care";
import { REQUIRED_SECTIONS, UNRESOLVED_RE } from "@techaust/core/documents";
import type { ScheduleTrigger } from "@techaust/core/schedule-text";
import type { Currency } from "../api.ts";
import { X } from "./copy-x.ts";
import {
  type DiscountSources,
  DOC_COPY,
  DOC_PENDING,
  discountSources,
  errorFor,
  formatIstDay,
  type LineDraft,
  lineErrors,
  lineIn,
  NOTHING_TO_FILL,
  nul,
  type Pill,
  parseDiscount,
  sentDiscounts,
  uid,
} from "./doc-shared.ts";
import type {
  ApprovalInfo,
  ApprovalState,
  Blocker,
  CatalogueGap,
  Discount,
  DiscountKind,
  DocumentPatch,
  DocumentView,
  FieldsIn,
  Guard,
  Issue,
  LineFigures,
  PlaceholderWhere,
  QuoteStatus,
  QuoteType,
  SaveAnswer,
  SectionIn,
  StepIn,
  SummaryRow,
  Supply,
  Totals,
  ViewLine,
} from "./documents-api.ts";
import { milliToQty } from "./qty.ts";
import { bpToPercent, intIn, moneyInput, percentToBp } from "./settings-form.ts";

// admin-10 b4 (NFR-3): the names the invoice, note, payment and dashboard screens use live in lib/doc-shared.ts (so those screens don't load this
// module); they are re-exported here unchanged for the proposal and estimate screens.
export {
  APPROVAL_LABELS,
  APPROVAL_PILLS,
  type DiscountSources,
  DOC_COPY,
  DOC_ERRORS,
  DOC_PENDING,
  DOC_TOASTS,
  dayText,
  discountRowLabel,
  discountSources,
  docErrorText,
  formatIstDay,
  inWords,
  type LineDraft,
  type LineErrors,
  lineColumns,
  lineErrors,
  lineIn,
  lineTaxText,
  mappedError,
  moneyText,
  notSaved,
  OPEN_IT,
  type PillIcon,
  parseDiscount,
  pendingBadge,
  placeOfSupplyLabel,
  placeOfSupplyText,
  rateText,
  STATUS_LABELS,
  sentDiscounts,
  taxLinesOf,
  uid,
  waitForInflight,
} from "./doc-shared.ts";

export const chooseDefaultLines = (service: string) => `Choose the default lines for ${service}`;
export const validFor = (n: number) => `Valid for ${n} days from sending`;
export const newerTerms = (n: number) =>
  `Newer terms (version ${n}) exist. Use them? This changes the content, so any approval has to be asked for again.`;
/** 07-O's sentence around its list (superseded on screen by 07-X §1's list in plain words; kept for its test until the owner approves 07-X). */
export const UNRESOLVED_AROUND = [
  "These placeholders have no value yet: ",
  ". Fill them in before sending.",
] as const;
export const unresolvedLine = (list: string) => `${UNRESOLVED_AROUND[0]}${list}${UNRESOLVED_AROUND[1]}`;

// ---- 07-X (M5 owner fixes): new lines, PENDING the owner ---------------------------------------------------------------------
// docs/07-content-appendix/X-m5-owner-fixes.md, marked through `X` (lib/copy-x.ts) until the owner approves the page. The line's section on
// the X page is in its comment. Lines the brief gave word for word ("Use Catalogue text", "Text of {section}") carry no mark.

/**
 * 07-X §2: what each template value is called on screen. Staff never see the `{{…}}` syntax: a name outside this list (typed by hand) is
 * "a value that can't be filled in".
 */
export const PLACEHOLDER_WORDS: Readonly<Record<string, string>> = {
  "client.name": "the client's name",
  "client.contact": "the contact's name",
  "company.name": "the company name",
  "proposal.validity_days": "the validity in days",
  "service.code": "the service code",
  "service.name": "the service name",
  "service.short": "the service summary",
  "service.deliverables": "the deliverables",
  "service.assumptions": "the assumptions",
  "service.exclusions": "the exclusions",
  "service.schedule": "the service's payment schedule",
};
const UNKNOWN_VALUE = "a value that can't be filled in"; // 07-X §2.12
export const placeholderWords = (name: string): string =>
  Object.hasOwn(PLACEHOLDER_WORDS, name) ? (PLACEHOLDER_WORDS[name] as string) : UNKNOWN_VALUE;
/** "a, b and c": a list in a sentence. */
const andList = (w: readonly string[]): string =>
  w.length <= 1 ? (w[0] ?? "") : `${w.slice(0, -1).join(", ")} and ${w.at(-1)}`;
/** The values, each once, as a list in a sentence ("the assumptions and the exclusions"). */
export const placeholderList = (names: readonly string[]): string =>
  andList([...new Set(names.map(placeholderWords))]);
/** "Deliverables", "Assumptions and exclusions": the Catalogue fields, as a list in a sentence. */
const FIELD_WORDS = {
  deliverables: "deliverables",
  assumptions: "assumptions",
  exclusions: "exclusions",
} as const;
export const fieldList = (fields: readonly (keyof typeof FIELD_WORDS)[]): string =>
  andList(fields.map((f) => FIELD_WORDS[f]));

export const GAP_COPY = {
  /** §1.1: above the list of values still missing (the Send card; replaces 07-O's "These placeholders have no value yet: …"). */
  unresolvedLead: /* @__PURE__ */ X("Fill these in before sending:"),
  /** §1.4, §1.5: the fix beside a value only a service line or a contact can give. */
  addService: /* @__PURE__ */ X("Add a service line"),
  chooseContact: /* @__PURE__ */ X("Choose a contact"),
  /** §3.4: the link to the service in Catalogue. */
  addInCatalogue: /* @__PURE__ */ X("Add the text in Catalogue"),
  /** §3.10 (round 4, M3): the link to a service whose text was left out for the length limit. */
  openInCatalogue: /* @__PURE__ */ X("Open it in Catalogue"),
  /** §3.5: unhide a hidden section and put the cursor in its text. */
  writeHere: /* @__PURE__ */ X("Write it here"),
  /** The brief's own words (B2's action). */
  useCatalogue: "Use Catalogue text",
  /** §3.6, §3.7 */
  filled: /* @__PURE__ */ X("Catalogue text added."),
  nothingToFill: NOTHING_TO_FILL,
} as const;
/** §1.2: one place and the values it still waits for ("Acceptance: waiting for the contact's name."). */
export const unresolvedItem = (place: string | null, names: readonly string[]): string =>
  X(place ? `${place}: waiting for ${placeholderList(names)}.` : `Waiting for ${placeholderList(names)}.`);
/** §1.3: inside a section, the values its text still waits for. */
export const sectionHolesLine = (names: readonly string[]): string =>
  X(`This text is waiting for ${placeholderList(names)}.`);
/** §3.1: a service with no text in Catalogue for this section. */
export const gapLine = (
  service: string,
  fields: readonly ("deliverables" | "assumptions" | "exclusions")[],
) => X(`${service} has no ${fieldList(fields)} in Catalogue.`);
/** §3.2: Catalogue has been filled in since the draft was made. */
export const gapNowLine = (
  service: string,
  fields: readonly ("deliverables" | "assumptions" | "exclusions")[],
) => X(`Catalogue now has the ${fieldList(fields)} for ${service}.`);
/** §3.9 (round 4, M3): Catalogue has the text, but it would make the section or the proposal too long, so it was left out. */
export const gapNoRoomLine = (
  service: string,
  fields: readonly ("deliverables" | "assumptions" | "exclusions")[],
) =>
  X(
    `The ${fieldList(fields)} for ${service} were left out: this section has no room for them. To add them, shorten the section and copy them from Catalogue.`,
  );
/** §3.3: why a section is hidden. */
export const GAP_HIDDEN = /* @__PURE__ */ X("This section is hidden until it has text.");
/** §4.1: the list's empty state when it shows one type (sweep finding 8; 07-O's line names both). */
export const LIST_EMPTY_BY_TYPE: Record<QuoteType, string> = {
  proposal: /* @__PURE__ */ X("No proposals yet"),
  estimate: /* @__PURE__ */ X("No estimates yet"),
};
/** The brief's own words for a section's text box (finding 6), like 07-O §10's "Title of {section}". */
export const sectionTextName = (section: string) => `Text of ${section}`;
/** 07-O §1, the Terms section's line (the terms text itself is the versioned block). */
export const termsLine = (n: number) => `The terms below are version ${n} of our terms.`;
export const guardLine = (bp: number) => `${bpToPercent(bp)} % off catalogue prices`;
export const approvedBy = (person: string, date: string) => `Approved by ${person} on ${date}`;
export const rejectedBy = (person: string, note: string) => `Rejected by ${person}: ${note}`;
export const decisionTitle = (title: string, version: number) => `Approve ${title} v${version}?`;
export const decisionLine = (bp: number, total: string) =>
  `${bpToPercent(bp)} % off catalogue prices, ${total} total`;
export const bellDecided = (approved: boolean, title: string, version: number) =>
  `${approved ? "Approved" : "Rejected"}: ${title} v${version}`;
export const sendLine = (total: string, client: string) => `${total} to ${client}`;
export const sentAs = (number: string, version: number) => `Sent as ${number} v${version}.`;
export const versionLine = (n: number, status: string, date: string | null) =>
  date ? `v${n}, ${status}, ${date}` : `v${n}, ${status}`;
export const reviseBody = (version: number) =>
  `v${version} stays acceptable until the new version is sent; then it shows as Revised.`;
export const invoiceTitle = (number: string, version: number) =>
  `Create an invoice draft from ${number} v${version}?`;
/** 07-ZW S34 (admin-10 M12): the convert dialog's question names what it will make (`convertsTo` from the read; a proforma in the advance mode `proforma`). */
export const convertTitle = (type: string | null | undefined, number: string, version: number) =>
  type === "proforma" ? `Create a proforma draft from ${number} v${version}?` : invoiceTitle(number, version);
export const careTitle = (number: string, version: number) =>
  `Create a care plan from ${number} v${version}?`;
export const careDone = (client: string, tier: string) => `Care plan for ${client} (${tier}) created.`;

// 07-O §7's audit labels live with the others in lib/audit.ts (ACTION_LABELS).

// ---- 07-O §10 (added after the review; PENDING the owner) -------------------------------------------------------------------

/** The care plan dialog's included-hours hint: Essential has a default; the other tiers are agreed per client. */
export const CARE_HOURS_HINT = {
  essential: "Leave empty to use the plan's 2 hours.",
  required: "Required: this plan's hours are agreed per client.",
} as const;
/** ADM-G-04 for the care plan: what the estimate makes (the server's figures, formatted only). */
export const careSummary = (tier: string, client: string, price: string) =>
  `${tier} care plan for ${client}: ${price} a month before GST`;
export const careAiOps = (aiOps: string) => `plus ${aiOps} a month for AI Ops`;
export const CONVERTED_TO_INVOICE = "Converted to an invoice draft.";
/** With the tier when it is known (the estimate's lines name it); without it while the lines are still loading. */
export const convertedToCare = (client: string, tier: string | null) =>
  tier ? `Converted to a care plan for ${client} (${tier}).` : `Converted to a care plan for ${client}.`;
/** 07-ZW S33, S34 (admin-10 M11, M12): what a conversion made, named by its type (a proforma in the advance mode `proforma`), one wording for every role. */
export const isProformaType = (type: string | null | undefined) => type === "proforma";
export const convertedDraftLine = (type: string | null | undefined) =>
  isProformaType(type) ? "Converted to a proforma draft." : CONVERTED_TO_INVOICE;
/**
 * 07-ZW S46 (approved 2026-12-13 03:45 IST): the line of a role that can't open invoices (Sales; no number is shown), once the invoice the estimate became is
 * issued: "Converted to a proforma." / "Converted to an invoice."; before that (or an older answer with no status) S34's draft line.
 */
export const convertedLine = (type: string | null | undefined, status: string | null | undefined) =>
  status === "issued"
    ? isProformaType(type)
      ? "Converted to a proforma."
      : "Converted to an invoice."
    : convertedDraftLine(type);
export const convertDoneTitle = (type: string | null | undefined) =>
  isProformaType(type) ? "Proforma draft created." : "Invoice draft created.";
export const openDraftLabel = (type: string | null | undefined) =>
  isProformaType(type) ? "Open the proforma draft" : "Open the invoice draft";
export const sectionTitleName = (section: string) => `Title of ${section}`;
/** `section_empty`, around its list of sections (each one a link to the section). */
export const SECTION_EMPTY_AROUND = ["Write these sections or hide them before sending: ", "."] as const;
export const sectionEmptyLine = (list: string) =>
  `${SECTION_EMPTY_AROUND[0]}${list}${SECTION_EMPTY_AROUND[1]}`;
/**
 * Who a document is for, as the read page shows it (M4.3 re-check 2, owner's rule of 2026-10-26). The server already put "Anonymised
 * client" in place of every personal name, so this only decides how many parts to print: a client that was anonymised reads as that
 * one name, with no contact part; a contact that was anonymised alone leaves the client's name alone; otherwise the name and the contact.
 * The name is the server's `client.name` (the frozen recipient's name for a sent version, by the one `nameOrLegal` rule).
 */
export const recipientLine = (v: {
  client: { name: string; anonymised: boolean };
  contact: { name: string; anonymised: boolean } | null;
}): { name: string; contact: string | null } => {
  const name = v.client.name;
  const contact = v.client.anonymised || !v.contact || v.contact.anonymised ? null : v.contact.name;
  return { name, contact };
};
// ---- labels ------------------------------------------------------------------------------------------------------------------

export const TYPE_LABELS: Record<QuoteType, string> = { proposal: "Proposal", estimate: "Estimate" };
export const QUOTE_STATUSES: readonly QuoteStatus[] = [
  "draft",
  "sent",
  "viewed",
  "accepted",
  "rejected",
  "expired",
  "revised",
];

/** docs/06 §5.5: icon + text + colour, never colour alone. */
export const STATUS_PILLS: Record<QuoteStatus | "pending_approval", Pill> = {
  draft: { tone: "neutral", icon: "pencil" },
  pending_approval: { tone: "warning", icon: "clock" },
  sent: { tone: "info", icon: "send" },
  viewed: { tone: "info", icon: "eye", outline: true },
  accepted: { tone: "success", icon: "check" },
  rejected: { tone: "muted", icon: "ban" },
  expired: { tone: "muted", icon: "archive" },
  revised: { tone: "muted", icon: "archive" },
};

/** What the screen calls a version's state: a draft waiting for the owner reads "Pending approval". */
export const shownStatus = (
  status: QuoteStatus,
  approval: ApprovalState,
): QuoteStatus | "pending_approval" =>
  status === "draft" && approval === "pending" ? "pending_approval" : status;

export const APPROVAL_FILTERS: readonly ApprovalState[] = ["pending", "approved", "rejected", "expired"];

/** Section names (07-O §1, ADM-PROP-02, docs/06 §7.4). */
export const SECTION_LABELS: Record<string, string> = {
  cover: "Cover",
  summary: "Summary",
  problem_goals: "Problem and goals",
  scope: "Scope",
  deliverables: "Deliverables",
  timeline: "Timeline",
  team: "Team",
  how_we_work: "How we work",
  estimate: "Estimate",
  assumptions_exclusions: "Assumptions and exclusions",
  terms: "Terms",
  acceptance: "Acceptance",
  custom: "Custom section",
};
export const sectionLabel = (kind: string) => SECTION_LABELS[kind] ?? DOC_PENDING.sectionKind;
export const isRequiredSection = (kind: string) => (REQUIRED_SECTIONS as readonly string[]).includes(kind);
/** The kinds a person may add (each once; up to 3 custom ones). */
export const ADDABLE_KINDS = [
  "cover",
  "summary",
  "problem_goals",
  "scope",
  "deliverables",
  "timeline",
  "team",
  "how_we_work",
  "assumptions_exclusions",
] as const;

export const titleOf = (t: string | null | undefined) =>
  t && t.trim() !== "" ? t.trim() : DOC_PENDING.untitled;

/** What stops a draft being sent, in 07-O's words (the server's list, in its order). */
export function blockerText(b: Blocker, sections: readonly SectionDraft[] = []): string {
  if (b.code === "section_empty")
    return sectionEmptyLine(emptySectionsOf(b, sections).map(sectionName).join(", "));
  return errorFor(b.code) ?? b.code;
}

// ---- the editor's state ------------------------------------------------------------------------------------------------------

export type Part = "fields" | "lines" | "sections" | "schedule";
export const PARTS: readonly Part[] = ["fields", "lines", "sections", "schedule"];

export type SectionDraft = {
  uid: string;
  id: string | null;
  kind: string;
  title: string;
  bodyMd: string;
  hidden: boolean;
};
export type StepDraft = {
  uid: string;
  id: string | null;
  label: string;
  trigger: ScheduleTrigger;
  pct: string;
  detail: string;
  targetDate: string;
};
export type FieldsDraft = {
  title: string;
  validityDays: string;
  discKind: DiscountKind;
  disc: string;
  contactId: string | null;
  refreshTerms: boolean;
};

/** What the server worked out, shown beside what the person types. */
export type Figures = {
  totals: Totals | null;
  supply: Supply | null;
  summary: SummaryRow[] | null;
  /** By line uid. */
  lines: Record<string, LineFigures>;
  /** By step uid. */
  steps: Record<string, number | null>;
  guard: Guard | null;
  approval: ApprovalInfo;
  blockers: Blocker[];
  errors: Issue[];
  warnings: Issue[];
  unresolved: string[];
  /** The draft's Catalogue gaps (B2): from the read, and from a save answer when it carries them. */
  gaps: CatalogueGap[];
  canSend: boolean;
  needsResave: boolean;
  termsOutdated: boolean;
  newestTermsVersion: number | null;
  /** `bodyMd` is the pinned version's frozen text, on the read only (a save answer leaves it out). */
  terms: { id: string; version: number; sha256: string; bodyMd?: string | null } | null;
  /** Review L1: where the SAVED draft's discount comes from, so the totals row is named for the amount it shows (never for what is typed). */
  discounts: DiscountSources;
};

export type SaveStatus = "idle" | "saving" | "saved" | "error" | "stale" | "frozen";

export type EditorState = {
  id: string;
  currency: Currency;
  updatedAt: number;
  fields: FieldsDraft;
  lines: LineDraft[];
  sections: SectionDraft[];
  schedule: StepDraft[];
  figures: Figures;
  /** The uids in the order the server holds the rows (the order of the last save of each part). */
  server: { lines: string[]; sections: string[]; schedule: string[] };
  /** A counter per part: it moves with every edit, so a save knows whether the part changed again while it was in flight. */
  rev: Record<Part, number>;
  /** The revision of each part the server has. */
  savedRev: Record<Part, number>;
  saving: boolean;
  status: SaveStatus;
  error: string | null;
  /** A save was refused for the person's own input: show every field error, not only the ones they left. */
  showErrors: boolean;
  /**
   * The sections that were hidden or empty in the server's copy the gaps (`figures.gaps`) were worked out from: when the draft was read, or
   * at the last answer that carried gaps (review round 3, finding 3). A gap on any other section is the partial case (one text missing); a
   * gap on one of these that the person has since shown and written in is behind the screen, and is left out (`gapGroups`).
   */
  gapBase: string[];
};

const discString = (d: { kind: DiscountKind; value: number } | null, currency: Currency) =>
  !d ? "" : d.kind === "percent" ? bpToPercent(d.value) : moneyInput(d.value, currency);

export function figuresOf(v: DocumentView, lineUids: string[], stepUids: string[]): Figures {
  const lines: Record<string, LineFigures> = {};
  v.lines.forEach((l, i) => {
    const u = lineUids[i];
    if (u)
      lines[u] = {
        taxableMinor: l.taxableMinor,
        cgstMinor: l.cgstMinor,
        sgstMinor: l.sgstMinor,
        igstMinor: l.igstMinor,
        lineTotalMinor: l.lineTotalMinor,
      };
  });
  const steps: Record<string, number | null> = {};
  v.schedule.forEach((s, i) => {
    const u = stepUids[i];
    if (u) steps[u] = s.amountMinor;
  });
  return {
    totals: v.totals,
    supply: v.supply,
    summary: v.summary,
    lines,
    steps,
    guard: v.guard,
    approval: v.approval,
    blockers: v.blockers,
    errors: v.errors,
    warnings: v.warnings,
    unresolved: v.unresolved,
    gaps: v.catalogueGaps ?? [],
    canSend: v.canSend,
    needsResave: v.needsResave,
    termsOutdated: v.termsOutdated,
    newestTermsVersion: v.newestTermsVersion ?? null,
    terms: v.terms,
    discounts: discountSources(v),
  };
}

const ZERO: Record<Part, number> = { fields: 0, lines: 0, sections: 0, schedule: 0 };

export function initEditor(v: DocumentView): EditorState {
  const lines: LineDraft[] = v.lines.map((l) => ({
    uid: uid("l"),
    id: l.id,
    catalogueItemId: l.catalogueItemId,
    catalogueLine: l.catalogueLine,
    catalogueRateMinor: l.catalogueRateMinor,
    defaultLine: null,
    code: null,
    description: l.description,
    detail: l.detail ?? "",
    sac: l.sac ?? "",
    gstRate: bpToPercent(l.gstRateBp),
    unit: l.unit,
    qty: milliToQty(l.qtyMilli),
    rate: moneyInput(l.rateMinor, v.currency),
    discKind: l.discount?.kind ?? "percent",
    disc: discString(l.discount, v.currency),
  }));
  const sections: SectionDraft[] = v.sections.map((s) => ({
    uid: uid("s"),
    id: s.id,
    kind: s.kind,
    title: s.title ?? "",
    bodyMd: s.bodyMd ?? "",
    hidden: s.hidden,
  }));
  const schedule: StepDraft[] = v.schedule.map((s) => ({
    uid: uid("p"),
    id: s.id,
    label: s.label,
    trigger: s.trigger,
    pct: bpToPercent(s.pctBp),
    detail: s.detail ?? "",
    targetDate: s.targetDate ?? "",
  }));
  return {
    id: v.id,
    currency: v.currency,
    updatedAt: v.updatedAt,
    fields: {
      title: v.title ?? "",
      validityDays: v.validityDays === null ? "" : String(v.validityDays),
      discKind: v.discount?.kind ?? "percent",
      disc: discString(v.discount, v.currency),
      contactId: v.contact?.id ?? null,
      refreshTerms: false,
    },
    lines,
    sections,
    schedule,
    figures: figuresOf(
      v,
      lines.map((l) => l.uid),
      schedule.map((s) => s.uid),
    ),
    server: {
      lines: lines.map((l) => l.uid),
      sections: sections.map((s) => s.uid),
      schedule: schedule.map((s) => s.uid),
    },
    rev: { ...ZERO },
    savedRev: { ...ZERO },
    saving: false,
    status: "idle",
    error: null,
    showErrors: false,
    gapBase: closedSections(v.sections),
  };
}

/** The ids of the sections that are hidden or have no text (the base of `gapGroups`). */
const closedSections = (list: readonly { id: string | null; hidden: boolean; bodyMd: string | null }[]) =>
  list.flatMap((x) => (x.id !== null && (x.hidden || (x.bodyMd ?? "").trim() === "") ? [x.id] : []));

export const dirtyParts = (s: EditorState): Part[] => PARTS.filter((p) => s.rev[p] !== s.savedRev[p]);
export const isDirty = (s: EditorState) => dirtyParts(s).length > 0;

// ---- field rules (what is typed → the API's units) -------------------------------------------------------------------------

export type StepErrors = Partial<Record<"label" | "pct", string>>;
export function stepErrors(s: StepDraft): StepErrors {
  const e: StepErrors = {};
  if (s.label.trim() === "") e.label = DOC_PENDING.enterLabel;
  if (percentToBp(s.pct) === null) e.pct = DOC_PENDING.enterPercent;
  return e;
}

export type FieldErrorsOf = Partial<Record<"validityDays" | "disc", string>>;
export function fieldErrors(f: FieldsDraft, currency: Currency): FieldErrorsOf {
  const e: FieldErrorsOf = {};
  if (f.validityDays.trim() !== "" && intIn(f.validityDays, 1, 90) === null)
    e.validityDays = DOC_PENDING.enterValidity;
  const d = parseDiscount(f.discKind, f.disc, currency);
  if (!d.ok) e.disc = d.error;
  return e;
}

export type Sent = {
  parts: Part[];
  rev: Record<Part, number>;
  uids: Partial<Record<"lines" | "sections" | "schedule", string[]>>;
  /**
   * Each section as it was when the save was sent (by uid; the objects themselves, since every edit makes a new one): a section the server
   * rewrote is applied from the answer only if the person has not touched it since, so nothing typed is lost.
   */
  sectionsAt?: Readonly<Record<string, SectionDraft>>;
  /** Review L1: where this save's discounts come from, for the parts it sends; they become the saved state when the server answers. */
  discounts?: Partial<DiscountSources>;
};

/**
 * The PATCH for the parts that changed since the last save (each part whole, as the API takes it), or the first problem that stops it.
 * Nothing is sent for a part with an invalid field; the save waits until the person fixes it.
 */
export function buildPatch(
  s: EditorState,
): { ok: true; patch: DocumentPatch; sent: Sent } | { ok: false; error: string } | { ok: true; patch: null } {
  const parts = dirtyParts(s);
  if (parts.length === 0) return { ok: true, patch: null };
  const patch: DocumentPatch = { expectedUpdatedAt: s.updatedAt };
  const uids: Sent["uids"] = {};
  for (const p of parts) {
    if (p === "fields") {
      const e = fieldErrors(s.fields, s.currency);
      const first = Object.values(e)[0];
      if (first) return { ok: false, error: first };
      const f: FieldsIn = {
        title: nul(s.fields.title),
        contactId: s.fields.contactId,
        discount: (
          parseDiscount(s.fields.discKind, s.fields.disc, s.currency) as { ok: true; value: Discount | null }
        ).value,
      };
      const days = intIn(s.fields.validityDays, 1, 90);
      if (days !== null) f.validityDays = days;
      if (s.fields.refreshTerms) f.refreshTerms = true;
      patch.fields = f;
    } else if (p === "lines") {
      for (const l of s.lines) {
        const first = Object.values(lineErrors(l, s.currency))[0];
        if (first) return { ok: false, error: first };
      }
      patch.lines = s.lines.map((l) => lineIn(l, s.currency));
      uids.lines = s.lines.map((l) => l.uid);
    } else if (p === "sections") {
      patch.sections = s.sections.map(
        (x): SectionIn => ({
          ...(x.id ? { id: x.id } : {}),
          kind: x.kind,
          title: nul(x.title),
          bodyMd: x.bodyMd.trim() === "" ? null : x.bodyMd,
          hidden: x.hidden,
        }),
      );
      uids.sections = s.sections.map((x) => x.uid);
    } else {
      for (const x of s.schedule) {
        const first = Object.values(stepErrors(x))[0];
        if (first) return { ok: false, error: first };
      }
      patch.schedule = s.schedule.map(
        (x): StepIn => ({
          ...(x.id ? { id: x.id } : {}),
          label: x.label.trim(),
          trigger: x.trigger,
          pctBp: percentToBp(x.pct) as number,
          detail: nul(x.detail),
          targetDate: nul(x.targetDate),
        }),
      );
      uids.schedule = s.schedule.map((x) => x.uid);
    }
  }
  const sectionsAt = Object.fromEntries(s.sections.map((x) => [x.uid, x]));
  return {
    ok: true,
    patch,
    sent: { parts, rev: { ...s.rev }, uids, sectionsAt, discounts: sentDiscounts(patch) },
  };
}

const sameFigures = (a: LineFigures | undefined, b: LineFigures) =>
  !!a &&
  a.taxableMinor === b.taxableMinor &&
  a.cgstMinor === b.cgstMinor &&
  a.sgstMinor === b.sgstMinor &&
  a.igstMinor === b.igstMinor &&
  a.lineTotalMinor === b.lineTotalMinor;

/**
 * A server's change to a text, put into what the person typed while the save was in flight (round 4, M2): `sent` is the text the save
 * carried, `server` the text the server stored, `typed` what is on screen now. The server's change is one span (a common start and end
 * around it): text added at the end (Catalogue text under a service's name) is added at the end of what was typed; a span changed inside
 * (a part put into a service's block, the contact's name) is changed where it still stands, found from the start or from the end. Null when
 * it can't be placed (the person changed that very span).
 */
export function mergeServerEdit(sent: string, server: string, typed: string): string | null {
  if (server === sent) return typed;
  if (typed === sent) return server;
  // the server emptied it (a text that was only a value with nothing to fill it): what was typed since is the person's, kept whole
  if (server.trim() === "") return null;
  // a section that was empty: the server's whole text is a block of its own after what was typed
  if (sent.trim() === "") return typed.trim() === "" ? server : `${typed.trimEnd()}\n\n${server.trimStart()}`;
  if (server.startsWith(sent)) return `${typed}${server.slice(sent.length)}`;
  let pre = 0;
  const max = Math.min(sent.length, server.length);
  while (pre < max && sent[pre] === server[pre]) pre++;
  let suf = 0;
  while (suf < max - pre && sent[sent.length - 1 - suf] === server[server.length - 1 - suf]) suf++;
  const removed = sent.slice(pre, sent.length - suf);
  const inserted = server.slice(pre, server.length - suf);
  const head = sent.slice(0, pre);
  const tail = sent.slice(sent.length - suf);
  // the person typed after the changed span: it still stands right after the same start
  if (typed.startsWith(head + removed)) return `${head}${inserted}${typed.slice(pre + removed.length)}`;
  // the person typed before it: it still stands right before the same end
  if (typed.endsWith(removed + tail)) {
    const at = typed.length - tail.length - removed.length;
    return `${typed.slice(0, at)}${inserted}${typed.slice(at + removed.length)}`;
  }
  return null;
}

/**
 * The answer of a save onto the screen: the new `updatedAt`, the server's ids for the rows it made (by position in what was sent) and
 * every figure. What the person typed meanwhile stays; a part edited again while the save was in flight stays dirty. A line whose
 * figures did not change keeps the same object, so its row does not draw again.
 */
export function applySave(s: EditorState, a: SaveAnswer, sent: Sent): EditorState {
  const server = {
    lines: sent.uids.lines ?? s.server.lines,
    sections: sent.uids.sections ?? s.server.sections,
    schedule: sent.uids.schedule ?? s.server.schedule,
  };
  const ids = (list: { id: string }[], order: string[]) => {
    const m = new Map<string, string>();
    list.forEach((x, i) => {
      const u = order[i];
      if (u) m.set(u, x.id);
    });
    return m;
  };
  const lineIds = ids(a.lines, server.lines);
  const sectionIds = ids(a.sections, server.sections);
  const stepIds = ids(a.schedule, server.schedule);
  const lineFigures: Record<string, LineFigures> = {};
  a.lines.forEach((x, i) => {
    const u = server.lines[i];
    if (!u) return;
    const f: LineFigures = {
      taxableMinor: x.taxableMinor,
      cgstMinor: x.cgstMinor,
      sgstMinor: x.sgstMinor,
      igstMinor: x.igstMinor,
      lineTotalMinor: x.lineTotalMinor,
    };
    const old = s.figures.lines[u];
    lineFigures[u] = old && sameFigures(old, f) ? old : f;
  });
  const steps: Record<string, number | null> = {};
  a.schedule.forEach((x, i) => {
    const u = server.schedule[i];
    if (u) steps[u] = x.amountMinor;
  });
  const savedRev = { ...s.savedRev };
  for (const p of sent.parts) savedRev[p] = sent.rev[p];
  // The sections the server wrote (review round 2, finding 5): applied from the answer, so the screen holds what is stored and a later save
  // never writes the old text (a `{{service.…}}` value, the old contact's name) back. A section the person edited while the save was in
  // flight keeps what they typed (it saves next; anything left unfilled is named by the send check).
  const rewritten = new Map((a.sectionsChanged ?? []).map((x) => [x.id, x]));
  // Fresh gaps come with the server's copy they were worked out from: what this save sent (each section as it was when the save was built),
  // with the sections the server wrote in their stored form. Their base is taken from that copy (round 3, finding 3), so the note for a
  // service whose text is still missing stays on a section that a fill or the save just showed.
  const gapBase =
    a.catalogueGaps === undefined
      ? s.gapBase
      : closedSections(
          s.sections.flatMap((x) => {
            const at = sent.sectionsAt?.[x.uid] ?? x;
            const id = sectionIds.get(x.uid) ?? at.id;
            if (id === null) return [];
            const r = rewritten.get(id);
            return [
              r ? { id, hidden: r.hidden, bodyMd: r.bodyMd } : { id, hidden: at.hidden, bodyMd: at.bodyMd },
            ];
          }),
        );
  const next: EditorState = {
    ...s,
    updatedAt: a.updatedAt,
    lines: s.lines.map((l) =>
      l.id === null && lineIds.has(l.uid) ? { ...l, id: lineIds.get(l.uid) as string } : l,
    ),
    sections: s.sections.map((x) => {
      const id = sectionIds.get(x.uid) ?? x.id;
      const r = id === null ? undefined : rewritten.get(id);
      const at = sent.sectionsAt?.[x.uid];
      // untouched since the save was sent: the very object the save was built from
      if (r && id !== null && at === x)
        return { ...x, id, title: r.title ?? "", bodyMd: r.bodyMd ?? "", hidden: r.hidden };
      // Typed into while the save was in flight (round 4, M2): the server's own change (Catalogue text it added, the contact's name) goes
      // into what was typed, and the section stays dirty, so the next save keeps both. Text the merge can't place is left as typed.
      if (r && id !== null && at) {
        const bodyMd = mergeServerEdit(at.bodyMd, r.bodyMd ?? "", x.bodyMd) ?? x.bodyMd;
        const title = mergeServerEdit(at.title, r.title ?? "", x.title) ?? x.title;
        const hidden = r.hidden !== at.hidden && x.hidden === at.hidden ? r.hidden : x.hidden;
        return { ...x, id, bodyMd, title, hidden };
      }
      return id !== null && id !== x.id ? { ...x, id } : x;
    }),
    schedule: s.schedule.map((x) =>
      stepIds.has(x.uid) && x.id !== stepIds.get(x.uid) ? { ...x, id: stepIds.get(x.uid) as string } : x,
    ),
    fields:
      sent.parts.includes("fields") && s.fields.refreshTerms
        ? { ...s.fields, refreshTerms: false }
        : s.fields,
    server,
    savedRev,
    saving: false,
    error: null,
    showErrors: false,
    gapBase,
    figures: {
      totals: a.totals,
      supply: a.supply,
      summary: a.summary,
      lines: lineFigures,
      steps,
      guard: a.guard,
      approval: a.approval,
      blockers: a.blockers,
      errors: a.errors,
      warnings: a.warnings,
      unresolved: a.unresolved,
      gaps: a.catalogueGaps ?? s.figures.gaps,
      canSend: a.canSend,
      needsResave: a.needsResave,
      termsOutdated: a.termsOutdated,
      newestTermsVersion: a.newestTermsVersion ?? s.figures.newestTermsVersion,
      terms: a.terms,
      discounts: { ...s.figures.discounts, ...sent.discounts },
    },
  };
  return { ...next, status: isDirty(next) ? "idle" : "saved" };
}

// ---- edits -------------------------------------------------------------------------------------------------------------------

export type EditorAction =
  | { type: "fields"; patch: Partial<FieldsDraft> }
  | { type: "line"; uid: string; patch: Partial<LineDraft> }
  | { type: "lines"; lines: LineDraft[] }
  | { type: "section"; uid: string; patch: Partial<SectionDraft> }
  | { type: "sections"; sections: SectionDraft[] }
  | { type: "step"; uid: string; patch: Partial<StepDraft> }
  | { type: "schedule"; schedule: StepDraft[] }
  | { type: "saving" }
  | { type: "saved"; answer: SaveAnswer; sent: Sent }
  | { type: "invalid"; error: string }
  | { type: "failed"; status: SaveStatus; error: string }
  | { type: "approval"; approval: ApprovalInfo; updatedAt?: number };

const bump = (s: EditorState, p: Part): EditorState => ({
  ...s,
  rev: { ...s.rev, [p]: s.rev[p] + 1 },
  status: s.status === "stale" || s.status === "frozen" ? s.status : "idle",
});

export function editor(s: EditorState, a: EditorAction): EditorState {
  switch (a.type) {
    case "fields":
      return bump({ ...s, fields: { ...s.fields, ...a.patch } }, "fields");
    case "line":
      return bump({ ...s, lines: s.lines.map((l) => (l.uid === a.uid ? { ...l, ...a.patch } : l)) }, "lines");
    case "lines":
      return bump({ ...s, lines: a.lines }, "lines");
    case "section":
      return bump(
        { ...s, sections: s.sections.map((x) => (x.uid === a.uid ? { ...x, ...a.patch } : x)) },
        "sections",
      );
    case "sections":
      return bump({ ...s, sections: a.sections }, "sections");
    case "step":
      return bump(
        { ...s, schedule: s.schedule.map((x) => (x.uid === a.uid ? { ...x, ...a.patch } : x)) },
        "schedule",
      );
    case "schedule":
      return bump({ ...s, schedule: a.schedule }, "schedule");
    case "saving":
      return { ...s, saving: true, status: "saving" };
    case "saved":
      return applySave(s, a.answer, a.sent);
    case "invalid":
      return { ...s, saving: false, status: "error", error: a.error, showErrors: true };
    case "failed":
      return { ...s, saving: false, status: a.status, error: a.error };
    case "approval":
      return {
        ...s,
        updatedAt: a.updatedAt ?? s.updatedAt,
        figures: { ...s.figures, approval: a.approval },
      };
  }
}

/** Move an item of a list one place up (-1) or down (+1). */
export function moved<T>(list: readonly T[], index: number, by: -1 | 1): T[] {
  const to = index + by;
  if (to < 0 || to >= list.length) return [...list];
  const out = [...list];
  const [x] = out.splice(index, 1);
  out.splice(to, 0, x as T);
  return out;
}

/** The placeholders still in a text (`{{client.name}}`), in order, each once. */
export function placeholdersIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(new RegExp(UNRESOLVED_RE.source, "g"))) {
    const name = `{{${m[1]}}}`;
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

/** "Approved by …", "Rejected by …", "Approval pending" or "Approval expired …" for the draft's approval, or null when there is none. */
export function approvalLine(a: ApprovalInfo, someone: string): string | null {
  if (a.state === "pending") return DOC_COPY.approvalPending;
  if (a.state === "expired") return DOC_COPY.approvalExpired;
  if (a.state === "approved")
    return approvedBy(a.decidedByName ?? someone, a.decidedAt ? formatIstDay(a.decidedAt) : "");
  if (a.state === "rejected") return rejectedBy(a.decidedByName ?? someone, a.note ?? "");
  return null;
}

/** A section that `section_empty` names: shown, optional (not estimate, terms or acceptance) and with no text. */
export const isEmptyOptional = (s: SectionDraft) =>
  !s.hidden && !isRequiredSection(s.kind) && s.bodyMd.trim() === "";

/**
 * The sections a `section_empty` blocker is about, in the editor's order. The server names them twice, by `sections` (ids) and `kinds`
 * (same order); a name may be an id or a kind. Without names (or none that match), the editor's own empty visible optional sections are
 * the list.
 */
export function emptySectionsOf(b: Blocker, sections: readonly SectionDraft[]): SectionDraft[] {
  const keys = b.sections ?? b.kinds ?? [];
  const out: SectionDraft[] = [];
  for (const k of keys) {
    const hit =
      sections.find((s) => s.id === k && !out.includes(s)) ??
      sections.find((s) => s.kind === k && !out.includes(s) && isEmptyOptional(s)) ??
      sections.find((s) => s.kind === k && !out.includes(s));
    if (hit) out.push(hit);
  }
  const list = out.length > 0 ? out : sections.filter(isEmptyOptional);
  return sections.filter((s) => list.includes(s));
}

/**
 * The care plan an accepted estimate describes, for the dialog's ADM-G-04 summary: core's own mapping (`careFromEstimate`, the one the
 * convert route uses) over the version's lines as the server worked them out, with each line's service code from the catalogue. No sum is
 * made here; null when the lines describe no care plan or a code is unknown.
 */
export function careOfLines(
  lines: readonly ViewLine[],
  codeOf: (catalogueItemId: string) => string | undefined,
): CareFromEstimate | null {
  const mapped: EstimateCareLine[] = [];
  for (const l of lines) {
    if (l.taxableMinor === null) return null;
    mapped.push({
      code: l.catalogueItemId ? (codeOf(l.catalogueItemId) ?? null) : null,
      catalogueLine: l.catalogueLine,
      qtyMilli: l.qtyMilli,
      unit: l.unit,
      taxableMinor: l.taxableMinor,
    });
  }
  return careFromEstimate(mapped);
}

/** A section's name on the screen: its own title, else its kind's name. */
export const sectionName = (s: { title: string | null; kind: string }) =>
  s.title?.trim() || sectionLabel(s.kind);

// ---- the send check in plain words, and the Catalogue gaps (M5 owner fixes, D1) ----------------------------------------------------------

/** Where a value still missing sits: a section (its row opens), the title, the lines or the payment schedule; null when nobody said. */
export type HolePlace =
  | { kind: "section"; uid: string; name: string }
  | { kind: "title" | "lines" | "schedule" | "kind"; name: string }
  | null;
export type UnresolvedItem = {
  key: string;
  /** The values this place waits for, in the server's order. */
  names: string[];
  place: HolePlace;
  /** What fills them besides typing: a service line (service values with no service yet) or a contact (the contact's name). */
  fixes: ("service" | "contact")[];
  text: string;
};

/** The names of the places, as the editor's own headings and labels say them. */
const PLACE_NAMES = { title: "Title", lines: "Lines", schedule: "Payment schedule" } as const;

type HoleSource = {
  title: string;
  lines: readonly { description: string; detail: string; catalogueItemId: string | null }[];
  sections: readonly SectionDraft[];
  schedule: readonly { label: string; detail: string }[];
  contactId: string | null;
};

/** The places of the names, from the editor's own text: what an API without `where` leaves the screen to work out. */
function localWhere(names: readonly string[], s: HoleSource): PlaceholderWhere[] {
  const out: PlaceholderWhere[] = [];
  const scan = (text: string, part: PlaceholderWhere["part"], sec?: SectionDraft) => {
    for (const n of placeholdersIn(text)) {
      const name = n.slice(2, -2);
      if (names.includes(name))
        out.push({ name, sectionId: sec?.id ?? null, sectionKind: sec?.kind ?? null, part });
    }
  };
  scan(s.title, "title");
  for (const l of s.lines) scan(`${l.description}\n${l.detail}`, "line");
  for (const x of s.sections) if (!x.hidden) scan(`${x.title}\n${x.bodyMd}`, "section", x);
  for (const x of s.schedule) scan(`${x.label}\n${x.detail}`, "schedule");
  return out;
}

/**
 * `unresolved_placeholders` as a list in plain words (07-X §1): one item per place, in the server's order, naming the place (a section by
 * its name, so the screen can open it) and the values it waits for, never the `{{…}}` syntax. A name the server lists that no place holds
 * any more (typed away since the last save) still shows, without a place.
 */
export function unresolvedItems(b: Blocker, s: HoleSource): UnresolvedItem[] {
  const names = b.names ?? [];
  const where = b.where && b.where.length > 0 ? b.where : localWhere(names, s);
  const hasService = s.lines.some((l) => l.catalogueItemId !== null);
  const fixOf = (name: string): "service" | "contact" | null =>
    name.startsWith("service.") && !hasService
      ? "service"
      : name === "client.contact" && s.contactId === null
        ? "contact"
        : null;
  const out: UnresolvedItem[] = [];
  const push = (name: string, place: HolePlace) => {
    const key = place ? (place.kind === "section" ? place.uid : `${place.kind}:${place.name}`) : "-";
    let item = out.find((i) => i.key === key);
    if (!item) {
      item = { key, names: [], place, fixes: [], text: "" };
      out.push(item);
    }
    if (!item.names.includes(name)) item.names.push(name);
    const fix = fixOf(name);
    if (fix && !item.fixes.includes(fix)) item.fixes.push(fix);
    item.text = unresolvedItem(place?.name ?? null, item.names);
  };
  for (const w of where) {
    if (names.length > 0 && !names.includes(w.name)) continue;
    if (w.part === "section") {
      const sec =
        s.sections.find((x) => x.id !== null && x.id === w.sectionId) ??
        (w.sectionKind ? s.sections.find((x) => x.kind === w.sectionKind) : undefined);
      push(
        w.name,
        sec
          ? { kind: "section", uid: sec.uid, name: sectionName(sec) }
          : w.sectionKind
            ? { kind: "kind", name: sectionLabel(w.sectionKind) }
            : null,
      );
    } else {
      const kind = w.part === "line" ? "lines" : w.part;
      push(w.name, { kind, name: PLACE_NAMES[kind] });
    }
  }
  for (const n of names) if (!out.some((i) => i.names.includes(n))) push(n, null);
  return out;
}

export type GapField = CatalogueGap["field"];
const FIELD_ORDER: readonly GapField[] = ["deliverables", "assumptions", "exclusions"];
export type GapGroup = {
  key: string;
  /** The section's row in the editor; null when the draft has no such section (the item then names the kind and links to Catalogue only). */
  uid: string | null;
  sectionId: string | null;
  name: string;
  hidden: boolean;
  /** Per service: no text in Catalogue (`missing`), text added there since (`now`), text left out for the length limit (`noRoom`). */
  services: { id: string; name: string; missing: GapField[]; now: GapField[]; noRoom: GapField[] }[];
  /** Catalogue has some of the text now: "Use Catalogue text" can add it (to a section the draft holds). */
  canFill: boolean;
};

/**
 * The Catalogue gaps by section (07-X §3), as the editor stands now: a gap shows while its section is hidden or has no text, and in the
 * partial case (the section had text when the draft was read, but a service lacks one of its texts). A section the person has since
 * shown and written in is theirs: its gap goes.
 */
export function gapGroups(
  gaps: readonly CatalogueGap[],
  sections: readonly SectionDraft[],
  base: readonly string[],
): GapGroup[] {
  const groups = new Map<string, GapGroup>();
  for (const g of gaps) {
    const sec = g.sectionId ? sections.find((x) => x.id === g.sectionId) : undefined;
    if (sec?.id && !sec.hidden && sec.bodyMd.trim() !== "" && base.includes(sec.id)) continue;
    const key = sec ? sec.uid : `kind:${g.sectionKind}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        uid: sec?.uid ?? null,
        sectionId: sec?.id ?? null,
        name: sec ? sectionName(sec) : sectionLabel(g.sectionKind),
        hidden: sec ? sec.hidden : true,
        services: [],
        canFill: false,
      };
      groups.set(key, group);
    }
    let svc = group.services.find((x) => x.id === g.catalogueItemId);
    if (!svc) {
      svc = { id: g.catalogueItemId, name: g.serviceName, missing: [], now: [], noRoom: [] };
      group.services.push(svc);
    }
    const list = g.noRoom ? svc.noRoom : g.catalogueHasTextNow ? svc.now : svc.missing;
    if (!list.includes(g.field)) list.push(g.field);
    if (g.catalogueHasTextNow && !g.noRoom && sec?.id) group.canFill = true;
  }
  const order = (a: GapField, b: GapField) => FIELD_ORDER.indexOf(a) - FIELD_ORDER.indexOf(b);
  for (const group of groups.values())
    for (const s of group.services) {
      s.missing.sort(order);
      s.now.sort(order);
      s.noRoom.sort(order);
    }
  return [...groups.values()];
}
