// admin-10 L9, C5 and T6 [NFR-4]: in forced colours (Windows High Contrast) the system paints every ground in its Canvas, while the admin's lockups
// follow the in-app theme. Each lockup therefore keeps its own ground there: the rail's on-dark wordmark on ink (shell.css), and the card's lockup
// (sign-in, invite, loading, failure and recovery cards: components/ui.tsx `Logo`) on the ground of the version shown, picked by the very selectors
// that pick the version (app.css). The pool has no browser, so the rules are checked in the stylesheets' source.
import { describe, expect, it } from "vitest";
import appCss from "./app.css?raw";
import shellCss from "./shell.css?raw";

/** The bodies of every `@media` block whose query is exactly `query` (blocks hold rules one level deep). */
function mediaBlocks(css: string, query: string): string[] {
  const out: string[] = [];
  const head = `@media ${query} {`;
  for (let at = css.indexOf(head); at !== -1; at = css.indexOf(head, at + 1)) {
    let depth = 0;
    const start = at + head.length;
    for (let i = start - 1; i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}" && --depth === 0) {
        out.push(css.slice(start, i));
        break;
      }
    }
  }
  return out;
}

/** The declarations of `selector`'s rule in `block`, or null. */
function ruleOf(block: string, selector: string): string | null {
  const at = block.indexOf(`${selector} {`);
  if (at === -1) return null;
  const open = block.indexOf("{", at);
  return block.slice(open + 1, block.indexOf("}", open)).trim();
}

const FORCED = "(forced-colors: active)";
const FORCED_DARK_OS = "(forced-colors: active) and (prefers-color-scheme: dark)";

describe("lockups in forced colours", () => {
  it("the rail's wordmark keeps its ink ground (L9, C5)", () => {
    const rule = mediaBlocks(shellCss, FORCED)
      .map((b) => ruleOf(b, ".rail__brand"))
      .find(Boolean);
    expect(rule).toContain("forced-color-adjust: none;");
    expect(rule).toContain("background: var(--color-ink-900);");
  });

  it("the card's lockup keeps its own ground, paper by default (T6)", () => {
    const rule = mediaBlocks(appCss, FORCED)
      .map((b) => ruleOf(b, ".logo-pair"))
      .find(Boolean);
    expect(rule).toContain("forced-color-adjust: none;");
    expect(rule).toContain("background: var(--color-white);");
    // clear space around the lockup on its ground (docs/06 §1.4), from the spacing tokens
    expect(rule).toMatch(/padding: var\(--space-\d+\);/);
  });

  it("ink is behind the on-dark lockup wherever that lockup is the one shown: the in-app dark theme, and the OS's dark with no in-app light (T6)", () => {
    // the selectors that show the on-dark lockup outside forced colours
    expect(appCss).toMatch(/:root\[data-theme="dark"\] \.logo--on-dark \{\s*display: block;/);
    const osDark = mediaBlocks(appCss, "(prefers-color-scheme: dark)").find((b) =>
      b.includes(".logo--on-dark {"),
    );
    expect(osDark).toMatch(/:root:not\(\[data-theme="light"\]\) \.logo--on-dark \{\s*display: block;/);
    // the same selectors give the pair its ink ground in forced colours
    const inApp = mediaBlocks(appCss, FORCED)
      .map((b) => ruleOf(b, ':root[data-theme="dark"] .logo-pair'))
      .find(Boolean);
    expect(inApp).toBe("background: var(--color-ink-900);");
    const fromOs = mediaBlocks(appCss, FORCED_DARK_OS)
      .map((b) => ruleOf(b, ':root:not([data-theme="light"]) .logo-pair'))
      .find(Boolean);
    expect(fromOs).toBe("background: var(--color-ink-900);");
  });

  it("uses tokens only: no colour literal in the forced-colour lockup rules", () => {
    for (const block of [...mediaBlocks(appCss, FORCED), ...mediaBlocks(appCss, FORCED_DARK_OS)]) {
      expect(block).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
    }
  });
});
