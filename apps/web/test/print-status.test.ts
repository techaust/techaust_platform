// The print layer (src/styles/global.css, audit W-01) maps the status colours to their LIGHT values whatever the theme
// (site-10 review finding 4): paper is white, and the dark theme's pale values fade on it. The print block names the
// palette colour tokens.json gives each status colour's light theme, so a palette change can't leave it behind.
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
      expect(light).toMatch(/^[a-z]+-\d{3}$/); // a palette name, never a raw hex
      expect(value).toBe(`var(--color-${light})`);
    });
  }
});
