// 07-ZM (M6.3): the staff lines word for word with docs/07-content-appendix/ZM-m6.3-stripe.md (read here, so a change to the page that isn't made in the code
// fails): S13 to S15 and S18 as the screens show them (marked until APPROVED_07ZM), S16 and S19's review lines as the finance Worker writes them.
import { describe, expect, it } from "vitest";
import zmPage from "../../../../docs/07-content-appendix/ZM-m6.3-stripe.md?raw";
import {
  ADVANCE_BLOCKER_WORDS,
  NOT_EXPORT_RECEIPT_LINE,
  NOT_PAYABLE_WORDS,
  reviewReason,
  STRIPE_PERMISSION_LINE,
} from "../../worker/gateway/reasons.ts";
import paymentTermsSource from "../routes/settings/payment-terms.tsx?raw";
import { APPROVED_07ZM, APPROVED_ZM_DRAFTS, CARD_ZM, PLACEHOLDER_MARK, ZM, ZM_DRAFTS } from "./copy-zm.ts";
import { CARD_LIMIT_ZM } from "./copy-zm-limits.ts";
import { cardBodyText } from "./gateway.ts";
import { cardFloorAboveMaximum } from "./settings-form.ts";

const mark = APPROVED_07ZM ? "" : `${PLACEHOLDER_MARK} `;

/** The quoted texts of 07-ZM's staff line `Sn`. */
function staff(n: number): string[] {
  const l = zmPage.split("\n").find((x) => x.startsWith(`S${n}. `));
  if (!l) throw new Error(`07-ZM has no line S${n}`);
  return [...l.matchAll(/"([^"]+)"/g)].map((m) => m[1] as string);
}
/** S19's bullet whose text starts with `start`: its quoted words. */
function s19(start: string): string[] {
  const part = zmPage.split("### S19.")[1] as string;
  const l = part.split("\n").find((x) => x.startsWith(`- ${start}`));
  if (!l) throw new Error(`07-ZM S19 has no line ${start}`);
  return [...l.matchAll(/"([^"]+)"/g)].map((m) => m[1] as string);
}

describe("07-ZM staff lines [M6.3]", () => {
  it("S13 to S15 and S18 as the screens show them", () => {
    expect([CARD_ZM.cardTitle, CARD_ZM.cardBody, CARD_ZM.copyPortalLink]).toEqual(
      staff(13).map((s) => `${mark}${s}`),
    );
    expect([
      CARD_ZM.paymentRow("{payment id}"),
      CARD_ZM.inrCredited("{inr}", "{rate}"),
      CARD_ZM.fee("{fee}", "{tax}"),
    ]).toEqual(staff(14).map((s) => `${mark}${s}`));
    expect([CARD_ZM.proofAwaited, CARD_ZM.proofHint]).toEqual(staff(15).map((s) => `${mark}${s}`));
    expect([CARD_ZM.floorLabel, CARD_ZM.maximumLabel, CARD_ZM.maximumHint]).toEqual(
      staff(18).map((s) => `${mark}${s}`),
    );
    expect(ZM("x")).toBe(APPROVED_07ZM ? "x" : "[Placeholder] x");
  });

  it("the designer's lines stay marked under their own switch until the lead approves them, then are on the 07-ZM page word for word", () => {
    for (const line of Object.values(ZM_DRAFTS)) {
      expect(line.startsWith(`${PLACEHOLDER_MARK} `)).toBe(!APPROVED_ZM_DRAFTS);
      if (APPROVED_ZM_DRAFTS) expect(zmPage).toContain(`- "${line}"`);
    }
  });

  it("S16 and S19's review lines are the finance Worker's words", () => {
    expect([ADVANCE_BLOCKER_WORDS.fx_rate_needed]).toEqual(staff(16));
    expect([NOT_EXPORT_RECEIPT_LINE]).toEqual(s19("review reason `not_export_receipt`"));
    expect([STRIPE_PERMISSION_LINE]).toEqual(s19("review reason `refetch_failed`"));
    expect([reviewReason("not_captured", { provider: "stripe" })]).toEqual(
      s19("review reason `not_captured`"),
    );
    expect([
      NOT_PAYABLE_WORDS.client_domestic,
      NOT_PAYABLE_WORDS.not_usd,
      NOT_PAYABLE_WORDS.above_gateway_maximum,
      NOT_PAYABLE_WORDS.payment_pending,
      NOT_PAYABLE_WORDS.use_portal,
    ]).toEqual(s19("`document_not_payable` reasons"));
    // open question 4 of early check 2: the gateway-neutral words replace 07-ZI's "less than ₹1" (the page quotes the old words first, then the new)
    expect(s19("`document_not_payable` reason `below_gateway_minimum`").at(-1)).toBe(
      NOT_PAYABLE_WORDS.below_gateway_minimum,
    );
    expect(NOT_PAYABLE_WORDS.below_gateway_minimum).not.toContain("₹");
    // finding 2: the not_export_receipt line names the tax consequence (08-C RA-38)
    expect(NOT_EXPORT_RECEIPT_LINE).toContain("export receipt under the LUT");
    // finding 9: no `stripe_permission` API message is drafted any more (the review line above stays)
    expect(zmPage).not.toContain("- `stripe_permission` (409)");
    // the M6.2 lines name the item's own gateway and currency
    expect(reviewReason("refetch_failed", { provider: "stripe" })).toBe(
      "Stripe couldn't be reached to confirm this payment. Try again.",
    );
    expect(reviewReason("refetch_failed")).toBe(
      "Razorpay couldn't be reached to confirm this payment. Try again.",
    );
    expect(
      reviewReason("amount_mismatch", { paidMinor: 49_000, expectedMinor: 50_000, currency: "USD" }),
    ).toBe("The amount paid ($490.00) doesn't match the link ($500.00).");
  });
});

/** A bullet of 07-ZM's "Review changes" section that starts with `start`: its quoted words. */
function reviewChange(start: string): string[] {
  const part = zmPage.split("### Review changes (lead, 2026-11-02)")[1];
  if (!part) throw new Error("07-ZM has no Review changes section");
  const l = part.split(/\r?\n/).find((x) => x.startsWith(`- ${start}`));
  if (!l) throw new Error(`07-ZM Review changes has no line ${start}`);
  return [...l.matchAll(/"([^"]+)"/g)].map((m) => m[1] as string);
}

describe("07-ZM review changes [M6.3 review findings 2 and 4]", () => {
  it("S13's body is the new line, which no longer says there is no link to copy over Copy portal link", () => {
    expect(CARD_ZM.cardBody).toBe(`${mark}${reviewChange("S13 body").at(-1)}`);
    expect(CARD_ZM.cardBody).not.toContain("no link to copy");
    expect(CARD_ZM.cardBody).toContain("send the client their portal link instead");
  });

  it("re-check finding 1: without Copy portal link the body ends before the portal clause", () => {
    expect(CARD_ZM.cardBodyNoLink).toBe(`${mark}${reviewChange("S13 body without the button").at(-1)}`);
    expect(CARD_ZM.cardBodyNoLink).not.toContain("portal link");
    expect(cardBodyText(null)).toBe(CARD_ZM.cardBodyNoLink);
    expect(cardBodyText("https://portal.example.test/invoices/x")).toBe(CARD_ZM.cardBody);
  });

  it("re-check finding 2: the maximum-under-minimum line is on the page and on the maximum field of Payment terms", () => {
    expect(CARD_LIMIT_ZM.maximumBelowMinimum).toBe(`${mark}${reviewChange("S18 maximum error").at(-1)}`);
    expect(paymentTermsSource).toMatch(
      /usdMax\.minor < GATEWAY_MIN_MINOR\)\s*e\["f-overseasOnlineMaxUsdMinor"\] = CARD_LIMIT_ZM\.maximumBelowMinimum;/,
    );
  });

  it("the floor-above-maximum line is on the page and on the floor field of Payment terms", () => {
    expect(CARD_LIMIT_ZM.floorAboveMaximum).toBe(`${mark}${reviewChange("S18 error").at(-1)}`);
    expect(paymentTermsSource).toMatch(
      /cardFloorAboveMaximum\(usdMin\.minor, usdMax\.minor\)\)\s*e\["f-onlineMinPartialUsdMinor"\] = CARD_LIMIT_ZM\.floorAboveMaximum;/,
    );
  });

  it("the floor is refused only above a valid maximum", () => {
    expect(cardFloorAboveMaximum(10_000, 5_000)).toBe(true);
    expect(cardFloorAboveMaximum(5_001, 5_000)).toBe(true);
    expect(cardFloorAboveMaximum(5_000, 5_000)).toBe(false);
    expect(cardFloorAboveMaximum(0, 5_000)).toBe(false);
    // a maximum under one cent has its own error on its own field
    expect(cardFloorAboveMaximum(100, 0)).toBe(false);
  });
});
