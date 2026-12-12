// The print layer (src/styles/global.css, audit W-01) maps the status colours to their LIGHT values whatever the theme
// (site-10 review finding 4): paper is white, and the dark theme's pale values fade on it. Until the status colours have
// palette names in the tokens (TODO(pc-10-core)), the print block carries their light hex values; this pins them to
// tokens.json so a palette change can't leave the print layer behind.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// tokens.json isn't a package export: read the source by path, as the other repo-file tests do.
const tokens = JSON.parse(
  readFileSync(new URL("../../../packages/ui/tokens/tokens.json", import.meta.url), "utf8"),
) as {
  semantic: Record<string, { light: string; dark: string }>;
};
const css = readFileSync(new URL("../src/styles/global.css", import.meta.url), "utf8");
const print = css.slice(css.indexOf("@media print {"));

describe("the print layer's status colours", () => {
  for (const name of ["success", "warning", "danger", "info"]) {
    it(`--color-${name} prints in its light value`, () => {
      const light = tokens.semantic[name]?.light ?? "";
      const value = new RegExp(`--color-${name}:\\s*([^;]+);`).exec(print)?.[1]?.trim();
      // a palette name (var(--color-…)) once pc-10-core lands, else the light hex itself
      if (value?.startsWith("var(")) expect(value).toMatch(/^var\(--color-[a-z0-9-]+\)$/);
      else expect(value?.toLowerCase()).toBe(light.toLowerCase());
    });
  }
});
