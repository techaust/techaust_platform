// The navigation's words for Payments › Needs review (its own tiny module, admin-10 b3: the shell imports it on every page, and lib/gateway.ts pulls the
// payment screens' words, the documents' and invoices' words and zod with it; lib/gateway.ts re-exports these).

/** A window event the Needs review tab sends after a change, so the nav count reads again. */
export const REVIEW_CHANGED = "ta:review-changed";

/** The count's words for screen readers (the tab badge and the nav item). */
export const reviewCountLabel = (n: number) => (n === 1 ? "1 needs review" : `${n} need review`);
