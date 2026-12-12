// The catalogue's category, unit and payment-trigger words (07-L): their own tiny module (admin-10 b3), so a document or invoice names a line's unit without
// loading lib/catalogue.ts with zod and the core catalogue. Keyed by the core types; a test pins the keys to core's lists. lib/catalogue.ts re-exports them.

import type { ScheduleTrigger } from "@techaust/core/schedule-text";
import type { CatalogueCategory, CatalogueUnit } from "../api.ts";

export const CATEGORY_LABELS: Record<CatalogueCategory, string> = {
  advise: "Advise",
  build: "Build",
  automate: "Automate",
  connect: "Connect",
  run: "Run",
};

export const UNIT_LABELS: Record<CatalogueUnit, string> = {
  fixed: "Fixed price",
  milestone: "Per milestone",
  month: "Per month",
  hour: "Per hour",
  workflow: "Per workflow",
  connector: "Per connector",
  document: "Per document",
};

/** When a step is paid: the words of core's `scheduleText` (the website's own sentence), as a choice. */
export const TRIGGER_LABELS: Record<ScheduleTrigger, string> = {
  on_accept: "On acceptance",
  milestone: "At a milestone",
  delivery: "On delivery",
  monthly: "Monthly in advance",
};

/** The units in their words' order (the line editor's choice; core's CATALOGUE_UNITS by a test). */
export const UNIT_KEYS = Object.keys(UNIT_LABELS) as CatalogueUnit[];

/** Two hints of a line's fields (07-L), shown by the line editor too. */
export const LINE_HINTS = {
  sacHint: "The six-digit service code printed on invoices.",
  gstHint: "Leave empty to use the rate in Settings › Tax.",
} as const;
