// The maintainability gates of NFR-10, held as configuration: TypeScript strict in every package, and core's coverage gate (≥ 90 % everywhere, 100 % for the
// tax and GST engines) run by the package's own `test` script, so `pnpm test` and CI can never skip it (code-10 finding 16).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../vitest.config.ts";

const ROOT = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

describe("maintainability gates [NFR-10]", () => {
  it("the shared TypeScript base is strict, with the stricter index and optional checks", () => {
    const base = JSON.parse(read("../config/tsconfig.base.json")) as {
      compilerOptions: Record<string, unknown>;
    };
    expect(base.compilerOptions).toMatchObject({
      strict: true,
      noUncheckedIndexedAccess: true,
      exactOptionalPropertyTypes: true,
    });
  });

  it("core's test script runs coverage, with every threshold at 90 % or more and the tax and GST engines at 100 %", () => {
    const pkg = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
    expect(pkg.scripts.test).toBe("vitest run --coverage");
    const thresholds = (config as { test?: { coverage?: { thresholds?: Record<string, unknown> } } }).test
      ?.coverage?.thresholds;
    expect(thresholds).toBeDefined();
    for (const key of ["lines", "functions", "branches", "statements"] as const)
      expect(thresholds?.[key], key).toBeGreaterThanOrEqual(90);
    expect(thresholds?.["src/tax/**"]).toEqual({ 100: true });
    expect(thresholds?.["src/gst/**"]).toEqual({ 100: true });
  });
});
