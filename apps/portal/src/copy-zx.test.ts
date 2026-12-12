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

  it("X1–X11, X14–X17, X21, X22: the screens' lines (designer P)", () => {
    at(1, ZX_COPY.viewAndPay);
    at(2, ZX_COPY.allInvoices);
    at(2, ZX_COPY.allProjects);
    at(3, ZX_COPY.projectsEmpty);
    at(3, ZX_COPY.receiptsEmpty);
    at(4, ZX_COPY.startsOn("{date}"));
    at(5, ZX_COPY.formIntro);
    at(6, ZX_COPY.detailsOptional);
    at(7, ZX_COPY.requestSentBy("{date}"));
    at(7, ZX_COPY.requestSent);
    at(8, ZX_COPY.requestQuestion);
    at(9, ZX_COPY.payTitle("{number}"));
    at(10, ZX_COPY.saveHint);
    for (const t of Object.values(ZX_COPY.returnTitle)) at(11, t);
    at(14, ZX_COPY.linkEndedTitle);
    at(52, ZX_COPY.linkEndedBody);
    at(52, ZX_COPY.offerLinkEndedBody);
    at(15, ZX_COPY.offerLinkDecided);
    at(16, ZX_COPY.badSignInTitle);
    at(16, ZX_COPY.badSignInBody);
    at(17, ZX_COPY.checkCantLoad);
    at(21, ZX_COPY.acceptingAs);
    at(22, ZX_COPY.navName);
    at(22, ZX_COPY.linesCaption);
  });

  it("no key carries a mark, an ampersand or an arrow", () => {
    const all = [
      ZX_COPY.viewAndPay,
      ZX_COPY.allInvoices,
      ZX_COPY.allProjects,
      ZX_COPY.projectsEmpty,
      ZX_COPY.receiptsEmpty,
      ZX_COPY.startsOn("1 Jan 2027"),
      ZX_COPY.formIntro,
      ZX_COPY.detailsOptional,
      ZX_COPY.requestSentBy("1 Jan 2027"),
      ZX_COPY.requestSent,
      ZX_COPY.requestQuestion,
      ZX_COPY.payTitle("TH/INV/2627/0001"),
      ZX_COPY.saveHint,
      ...Object.values(ZX_COPY.returnTitle),
      ZX_COPY.linkEndedTitle,
      ZX_COPY.linkEndedBody,
      ZX_COPY.offerLinkEndedBody,
      ZX_COPY.offerLinkDecided,
      ZX_COPY.badSignInTitle,
      ZX_COPY.badSignInBody,
      ZX_COPY.checkCantLoad,
      ZX_COPY.acceptingAs,
      ZX_COPY.navName,
      ZX_COPY.linesCaption,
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
