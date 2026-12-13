// final-sweep-10 W-2 [NFR-4]: the dark "kinds of work" tones (Recurring, Project, Other) are verdigris-100 / 300 / 500, the set the dataviz validator
// passes on the dark chart surface (ink-800): every tone at least 3:1 there, worst adjacent ΔE 14.5 under colour-vision deficiency and 18.0 in normal
// vision. The share printed inside a block sits on a surface tag, because the middle step (500) holds 4.5:1 with neither white nor ink.
import { contrastRatio, tokens } from "@techaust/ui";
import { describe, expect, it } from "vitest";
import chartCss from "./chart.css?raw";

const palette = tokens.palette as Record<string, string>;

/** The declarations of the first rule whose selector is exactly `selector`, inside `css`. */
function ruleOf(css: string, selector: string): string {
  const at = css.indexOf(`${selector} {`);
  if (at === -1) throw new Error(`no rule for ${selector}`);
  return css.slice(at, css.indexOf("}", at));
}

/** `--chart-k1..3` as palette keys, from one rule body. */
function kindTones(body: string): string[] {
  return [1, 2, 3].map((n) => {
    const m = body.match(new RegExp(`--chart-k${n}: var\\(--color-([a-z0-9-]+)\\);`));
    if (!m?.[1]) throw new Error(`--chart-k${n} missing`);
    return m[1];
  });
}

describe("chart tones: kinds of work in dark (W-2)", () => {
  const osDark = osDarkRoot(chartCss);
  const inAppDark = ruleOf(chartCss, ':root[data-theme="dark"]');

  it("uses verdigris-100, 300 and 500 under the OS's dark and the in-app dark theme alike", () => {
    expect(kindTones(osDark)).toEqual(["verdigris-100", "verdigris-300", "verdigris-500"]);
    expect(kindTones(inAppDark)).toEqual(["verdigris-100", "verdigris-300", "verdigris-500"]);
  });

  it("keeps every dark kind tone at least 3:1 on the dark chart surface (ink-800)", () => {
    const surface = palette["ink-800"] as string;
    for (const key of kindTones(inAppDark)) {
      expect(contrastRatio(palette[key] as string, surface), key).toBeGreaterThanOrEqual(3);
    }
  });

  it("prints a block's share on a surface tag in the text colour, never on the tone", () => {
    const share = ruleOf(chartCss, ".chart-seg__share");
    expect(share).toContain("background-color: var(--color-surface);");
    expect(share).toContain("color: var(--color-text);");
    expect(chartCss).not.toMatch(/\.chart-tone--k\d \.chart-seg__share/);
  });
});

/** The first `:root:not([data-theme="light"])` rule inside the OS-dark media block, up to its closing brace. */
function osDarkRoot(source: string): string {
  const media = source.indexOf("@media (prefers-color-scheme: dark)");
  const at = media === -1 ? -1 : source.indexOf(':root:not([data-theme="light"]) {', media);
  if (at === -1) throw new Error("no OS-dark block");
  return source.slice(at, source.indexOf("}", at));
}
