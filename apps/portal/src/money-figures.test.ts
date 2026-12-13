// final-sweep-10 W-1 [POR-03, NFR-4]: a money figure never breaks inside the number. The slip's "Balance due" (the page's one large figure) stays on one
// line and steps down with the width of its column instead, so a balance in crores fits a 320 px screen; the other figures on the slip stay whole too.
// The pool has no browser, so the rules are checked in the stylesheet's source (the reviewer's 320 and 375 px screenshots are the visual proof).
import { describe, expect, it } from "vitest";
import portalCss from "./portal.css?raw";

/** The declarations of the rule whose selector is exactly `selector`. */
function ruleOf(css: string, selector: string): string {
  const at = css.indexOf(`\n${selector} {`);
  if (at === -1) throw new Error(`no rule for ${selector}`);
  return css.slice(at, css.indexOf("}", at));
}

describe("the slip's money figures never break inside the number", () => {
  it("the balance stays on one line and takes at most a tenth of its column, the display size its ceiling", () => {
    const balance = ruleOf(portalCss, ".inv-slip .inv-slip__balance dd");
    expect(balance).toContain("white-space: nowrap;");
    expect(balance).toContain("overflow-wrap: normal;");
    expect(balance).not.toContain("anywhere");
    expect(balance).toContain("font-size: min(var(--text-display-2), 10cqi);");
    expect(ruleOf(portalCss, ".inv-slip__money")).toContain("container-type: inline-size;");
  });

  it("the other figures on the slip (total, paid, TDS, credited) stay whole", () => {
    const figures = ruleOf(portalCss, ".inv-slip .inv-slip__figures dd");
    expect(figures).toContain("white-space: nowrap;");
    expect(figures).not.toContain("anywhere");
  });
});
