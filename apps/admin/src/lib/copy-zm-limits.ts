// 07-ZM's two card-limit errors of Settings › Payment terms (the settings API refuses the same pairs with the same words, one copy in core). Their own
// module (admin-10 b3): the words come from @techaust/core/settings, whose module loads the settings schemas with zod, and lib/copy-zm.ts is loaded by every
// invoice's Payments panel.
import { CARD_FLOOR_ABOVE_MAXIMUM, CARD_MAXIMUM_BELOW_MINIMUM } from "@techaust/core/settings";
import { ZM } from "./copy-zm.ts";

export const CARD_LIMIT_ZM = {
  /**
   * Review finding 2 (lead under delegation, 2026-11-02; 07-ZM "Review changes"): the floor above the maximum, on the floor field. Such a pair left Pay by card
   * on a document the finance Worker always refuses; the settings API refuses it too, with the same words (one copy, in core).
   */
  floorAboveMaximum: ZM(CARD_FLOOR_ABOVE_MAXIMUM),
  /** Re-check finding 2: the maximum under the gateway minimum, on the maximum's field (the settings API refuses it too, with these words). */
  maximumBelowMinimum: ZM(CARD_MAXIMUM_BELOW_MINIMUM),
} as const;
