// 07-ZX (POR-06, ADM-PROP-07): every portal-10 key word for word with docs/07-content-appendix/ZX-portal-10.md (read here, so a change to the page that isn't
// made in the code fails). All of X1–X26 are approved (owner, 2026-12-12): no mark.
import { describe, expect, it } from "vitest";
import zxPage from "../../../docs/07-content-appendix/ZX-portal-10.md?raw";
import { APPROVED_07ZX, ZX_COPY } from "./copy-zx.ts";

/** The text of 07-ZX's line `Xn` (its bullet and the sub-bullets under it). */
function section(n: number): string {
  const lines = zxPage.split("\n");
  const at = lines.findIndex((l) => l.startsWith(`- **X${n}.**`));
  if (at < 0) throw new Error(`07-ZX has no line X${n}`);
  const out = [lines[at] as string];
  for (const l of lines.slice(at + 1)) {
    if (!l.startsWith("  ")) break;
    out.push(l);
  }
  return out.join("\n");
}

/** The quoted words of line `Xn` that come after its decision (the recommendation, the owner's words, or "approved as written"). */
function decided(n: number): string[] {
  const s = section(n);
  const cut = s.search(/\*\*(Recommended|Owner \(|Approved as written)/);
  expect(cut, `X${n} has a decision`).toBeGreaterThanOrEqual(0);
  return [...s.slice(cut).matchAll(/"([^"]+)"/g)].map((m) => m[1] as string);
}

const at = (n: number, words: string) => {
  expect(decided(n), `X${n}`).toContain(words);
};

describe("07-ZX portal keys [POR-06, ADM-PROP-07]", () => {
  it("are approved (owner, 2026-12-12): one switch, no mark", () => {
    expect(APPROVED_07ZX).toBe(true);
    expect(zxPage).toContain('X23 ("Open document") and X24 APPROVED by the owner');
  });

  it("X12: the signed-out PayPal return's two lines (the new words after each arrow)", () => {
    at(12, ZX_COPY.payReturn.paypalOtherWay);
    at(12, ZX_COPY.payReturn.paypalStartAgain);
    expect(section(12)).toContain(`→ "${ZX_COPY.payReturn.paypalOtherWay}"`);
    expect(section(12)).toContain(`→ "${ZX_COPY.payReturn.paypalStartAgain}"`);
  });

  it("X13: Processing and the balance line", () => {
    at(13, ZX_COPY.status.processing);
    at(13, ZX_COPY.balanceAfterConfirm("{amount}"));
  });

  it("X18, X19: the missing PDF lines", () => {
    at(18, ZX_COPY.pdfMissing);
    at(19, ZX_COPY.offerDocGone);
  });

  it("X23, X24: the emailed link's one press (the owner's chosen label)", () => {
    expect(section(23)).toContain(`**Owner (2026-12-12, 16:15 IST): "${ZX_COPY.openDocument}"**`);
    at(24, ZX_COPY.openLede);
  });

  it("X25, X26: the signed-in rate limit and the refused details (approved 2026-12-12, 16:35 IST)", () => {
    at(25, ZX_COPY.rateLimitedSignedIn("{wait}"));
    expect(ZX_COPY.rateLimitedSignedIn("a minute")).toBe(
      "Too many requests from this network. Wait a minute, then reload the page.",
    );
    at(26, ZX_COPY.detailsInvalid);
  });

  it("no key carries a mark, an ampersand or an arrow", () => {
    const all = [
      ZX_COPY.payReturn.paypalOtherWay,
      ZX_COPY.payReturn.paypalStartAgain,
      ZX_COPY.status.processing,
      ZX_COPY.balanceAfterConfirm("₹1,000.00"),
      ZX_COPY.pdfMissing,
      ZX_COPY.offerDocGone,
      ZX_COPY.openDocument,
      ZX_COPY.openLede,
      ZX_COPY.rateLimitedSignedIn("a minute"),
      ZX_COPY.detailsInvalid,
    ];
    for (const line of all) {
      expect(line).not.toMatch(/[&→]/);
      expect(line).not.toContain("[Placeholder]");
    }
  });
});
