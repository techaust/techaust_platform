// portal-10 CodeQL and final-sweep-10 S-L4 (jobs leads.ts:85, staff-alerts.ts:158 and the other base URLs of jobs): a base URL's trailing slashes are dropped by an index walk, not `/\/+$/`,
// which backtracks on a long run of slashes followed by anything else.
import { describe, expect, it } from "vitest";
import { withoutTrailingSlashes } from "../src/url.ts";

describe("withoutTrailingSlashes [portal-10 CodeQL]", () => {
  it("100 KB of '/' (followed by a letter, alone, after a host) in under 50 ms", () => {
    // workerd may hold its clock still while code runs without I/O; the test's own timeout bounds the walk as well (the old regex took seconds here)
    for (const input of [
      `${"/".repeat(100_000)}x`,
      "/".repeat(100_000),
      `https://admin.example${"/".repeat(100_000)}`,
    ]) {
      const t0 = performance.now();
      withoutTrailingSlashes(input);
      expect(performance.now() - t0).toBeLessThan(50);
    }
    expect(withoutTrailingSlashes(`https://admin.example${"/".repeat(100_000)}`)).toBe(
      "https://admin.example",
    );
  }, 2_000);

  it("reads as `/\\/+$/` did on ordinary base URLs", () => {
    for (const s of [
      "",
      "/",
      "https://admin.example",
      "https://admin.example/",
      "https://admin.example//",
      "http://localhost:5173/",
      "https://portal.example/a/",
      "https://x.example/a//b",
    ])
      expect(withoutTrailingSlashes(s), s).toBe(s.replace(/\/+$/, ""));
  });
});
