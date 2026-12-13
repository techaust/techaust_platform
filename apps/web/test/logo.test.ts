// The website inlines the primary lockup (src/components/Logo.astro) and recolours its two fills with tokens, so one SVG
// serves light, dark and print (audit W-10). That is only faithful while the brand files' colours ARE those tokens: the
// light file's ink and accent must be ink-900 and verdigris-700, and the dark file's must be mist and verdigris-300.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const read = (spec: string) => readFileSync(require.resolve(spec), "utf8");
const tokens = read("@techaust/ui/tokens.css");
const token = (name: string) =>
  new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, "i").exec(tokens)?.[1]?.toLowerCase();
const fills = (svg: string) =>
  [...new Set([...svg.matchAll(/fill="(#[0-9a-f]{6})"/gi)].map((m) => m[1].toLowerCase()))].sort();
const logo = readFileSync(new URL("../src/components/Logo.astro", import.meta.url), "utf8");

describe("the inline logo's colours (Logo.astro)", () => {
  it("the light lockup is drawn in exactly ink-900 and verdigris-700", () => {
    expect(fills(read("@techaust/ui/brand/logo-primary-color.svg"))).toEqual(
      [token("ink-900"), token("verdigris-700")].sort(),
    );
  });

  it("the dark lockup is drawn in exactly mist and verdigris-300, the colours the dark theme maps to", () => {
    expect(fills(read("@techaust/ui/brand/logo-primary-dark.svg"))).toEqual(
      [token("mist"), token("verdigris-300")].sort(),
    );
  });

  it("the two files colour the same shapes, position by position: ink-900 is mist and verdigris-700 is verdigris-300", () => {
    // In document order, so a swapped shape (the crossbar drawn ink in one file) fails even though each file's SET of
    // colours is right.
    const sequence = (svg: string) =>
      [...svg.matchAll(/fill="(#[0-9a-f]{6})"/gi)].map((m) => m[1].toLowerCase());
    const light = sequence(read("@techaust/ui/brand/logo-primary-color.svg"));
    const dark = sequence(read("@techaust/ui/brand/logo-primary-dark.svg"));
    const toDark = new Map([
      [token("ink-900"), token("mist")],
      [token("verdigris-700"), token("verdigris-300")],
    ]);
    expect(light).toContain("#14231f");
    expect(light).toContain("#1e6b5c");
    expect(dark).toHaveLength(light.length);
    expect(light.map((f) => toDark.get(f))).toEqual(dark);
  });

  it("maps those fills to the same tokens: the T and the shared stem ink, the crossbar and right stem verdigris", () => {
    expect(logo).toContain('{ "#14231F": "logo__ink", "#1E6B5C": "logo__accent" }');
    expect(logo).toContain("--logo-ink: var(--color-ink-900)");
    expect(logo).toContain("--logo-accent: var(--color-verdigris-700)");
    expect(logo).toContain("--logo-ink: var(--color-mist)");
    expect(logo).toContain("--logo-accent: var(--color-verdigris-300)");
  });
});
