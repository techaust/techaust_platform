// portal-10 CodeQL (format.ts:37): the trailing zeros of a quantity's or a rate's fraction are dropped by an index walk, not `/0+$/`, which backtracks on a long run of zeros.
import { describe, expect, it } from "vitest";
import { formatMicros, formatQty, withoutTrailingZeros } from "../src/format.ts";

describe("withoutTrailingZeros [portal-10 CodeQL]", () => {
  it("100 KB of '0' (with and without a digit after the run) in under 50 ms", () => {
    for (const input of [`${"0".repeat(100_000)}1`, "0".repeat(100_000), `1${"0".repeat(100_000)}`]) {
      const t0 = performance.now();
      withoutTrailingZeros(input);
      expect(performance.now() - t0).toBeLessThan(50);
    }
    expect(withoutTrailingZeros(`1${"0".repeat(100_000)}`)).toBe("1");
  });

  it("reads as `/0+$/` did on ordinary digit strings", () => {
    for (const s of ["", "0", "000", "100", "250", "500000", "123456", "102030", "007", "1000001"])
      expect(withoutTrailingZeros(s), s).toBe(s.replace(/0+$/, ""));
  });

  it("formatQty and formatMicros write what they wrote before", () => {
    expect([1000, 1500, 250, 1, 10, 100, 0, -1500, 1234567].map(formatQty)).toEqual([
      "1",
      "1.5",
      "0.25",
      "0.001",
      "0.01",
      "0.1",
      "0",
      "-1.5",
      "1234.567",
    ]);
    expect([83500000, 83000000, 83123456, 1, 0, 100000].map(formatMicros)).toEqual([
      "83.50",
      "83.00",
      "83.123456",
      "0.000001",
      "0.00",
      "0.10",
    ]);
  });
});
