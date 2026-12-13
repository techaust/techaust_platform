// final-sweep-10 W-4 [WEB-G-04, NFR-4]: with wider text spacing (WCAG 1.4.12) at 80rem and up, the footer's email address was 22 px wider than its
// contact cell. The link now stays within its cell and the address may break inside it, only when it must; the phone number still never breaks.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const footer = readFileSync(new URL("../src/components/SiteFooter.astro", import.meta.url), "utf8");

/** The declarations of the rule whose selector is exactly `selector` (the component's style block). */
function ruleOf(selector: string): string {
  const at = footer.indexOf(`\n  ${selector} {`);
  if (at === -1) throw new Error(`no rule for ${selector}`);
  return footer.slice(at, footer.indexOf("}", at));
}

describe("the footer's email link fits its cell (W-4)", () => {
  it("the link is no wider than its cell and the address can wrap inside it", () => {
    expect(footer).toContain('<a class="site-footer__mail" href={');
    expect(footer).toContain('<span class="site-footer__email">{emailLocal}@<wbr />{emailDomain}</span>');
    expect(footer).toContain('const [emailLocal, emailDomain] = site.email.split("@");');
    expect(ruleOf(".site-footer__mail")).toContain("max-inline-size: 100%;");
    const email = ruleOf(".site-footer__email");
    expect(email).toContain("min-inline-size: 0;");
    expect(email).toContain("overflow-wrap: anywhere;");
  });

  it("the phone number keeps its own rule and never breaks", () => {
    expect(ruleOf(".site-footer__number")).toContain("white-space: nowrap;");
  });
});
