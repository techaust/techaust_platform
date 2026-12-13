// A lead's stages, lost reasons and sources in words: their own tiny module (admin-10 b3), so the dashboard, the board and the reports name a stage
// without loading lib/leads.ts, which brings the quote form's labels, the shared form schemas (classic zod) and the catalogue seed. lib/leads.ts re-exports.
import type { LeadStage, LostReason } from "../api.ts";
import type { PillTone } from "../components/display.tsx";

/** The stages in order (pinned to core's LEAD_STAGES by a test; core's module also loads the settings schemas, so it isn't imported here). */
export const STAGES: readonly LeadStage[] = ["new", "qualified", "proposal_sent", "won", "lost"];

/** docs/04 ADM-LEAD-02: New, Qualified, Proposal sent, Won, Lost. */
export const STAGE_LABELS: Record<LeadStage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal_sent: "Proposal sent",
  won: "Won",
  lost: "Lost",
};

/** docs/04 ADM-LEAD-02: price, timing, scope fit, no response, chose competitor, other. */
export const LOST_REASON_LABELS: Record<LostReason, string> = {
  price: "Price",
  timing: "Timing",
  scope_fit: "Scope fit",
  no_response: "No response",
  competitor: "Chose competitor",
  other: "Other",
};
export const LOST_REASONS = Object.keys(LOST_REASON_LABELS) as LostReason[];

export const SOURCE_LABELS = { web: "Website", manual: "Added by hand" } as const;

/** Each stage's pill: icon + text + colour, never colour alone (docs/06 §5.5). */
export const STAGE_PILL: Record<
  LeadStage,
  { tone: PillTone; icon: "inbox" | "flag" | "send" | "check" | "ban" }
> = {
  new: { tone: "neutral", icon: "inbox" },
  qualified: { tone: "info", icon: "flag" },
  proposal_sent: { tone: "info", icon: "send" },
  won: { tone: "success", icon: "check" },
  lost: { tone: "muted", icon: "ban" },
};

export const isStage = (v: string | null): v is LeadStage => STAGES.includes(v as LeadStage);
