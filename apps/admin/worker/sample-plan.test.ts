// The pure parts of `pnpm sample:data` (docs/runs/p0c-sample-data.md §1 and §6), so a mistake shows here and not only in a run: the clock mapping, and the
// rules the made-up identities follow (the repository is public).
import { env } from "cloudflare:workers";
import { validateGstin } from "@techaust/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dbNow, endOf, goTo, monthsBefore, newClock, simulated } from "../sample/clock.ts";
import * as plan from "../sample/plan.ts";

describe("the clock mapping", () => {
  const moves = [
    { real: 1_000, delta: -900 },
    { real: 2_000, delta: -1_500 },
    { real: 3_000, delta: -1_000 },
  ];
  it.each([
    ["before the run", 999, 999],
    ["the first move itself", 1_000, 100],
    ["inside the first step", 1_999, 1_099],
    ["exactly on a boundary", 2_000, 500],
    ["inside the second step", 2_500, 1_000],
    ["after the last move", 3_456, 2_456],
  ])("%s", (_what, stored, expected) => {
    expect(simulated(stored, moves)).toBe(expected);
  });
});

describe("the simulated clock", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("moves the Worker's clock only, journals both clocks, and never goes back", async () => {
    const clock = newClock();
    const before = await dbNow(env.DB);
    const first = Date.parse("2026-02-10T11:00:00+05:30");
    await goTo(clock, first);
    expect(Date.now() - first).toBeLessThan(5_000);
    const stored = await dbNow(env.DB);
    expect(stored).toBeGreaterThanOrEqual(before);
    expect(simulated(stored, clock.moves) - first).toBeLessThan(5_000);
    await expect(goTo(clock, first - 1)).rejects.toThrow(/only moves forward/);
    await goTo(clock, first + 86_400_000);
    expect(clock.moves).toHaveLength(2);
  });

  it("counts months back from the run day across a year, in IST, and ends the evening before", () => {
    const at = monthsBefore("2027-01-01");
    expect(new Date(at(0, 1, "10:00")).toISOString()).toBe("2027-01-01T04:30:00.000Z");
    expect(new Date(at(12, 5, "11:00")).toISOString()).toBe("2026-01-05T05:30:00.000Z");
    expect(new Date(at(13, 1, "00:00")).toISOString()).toBe("2025-11-30T18:30:00.000Z");
    expect(new Date(endOf("2027-01-01")).toISOString()).toBe("2026-12-31T12:30:00.000Z");
  });
});

describe("the made-up identities", () => {
  const texts: string[] = [];
  const walk = (v: unknown): void => {
    if (typeof v === "string") texts.push(v);
    else if (v && typeof v === "object") for (const x of Object.values(v)) walk(x);
  };
  walk({ ...plan });

  it("every GSTIN passes our validator and holds a PAN that is never issued", () => {
    const gstins = texts.filter((t) => /^\d{2}[A-Z]{5}\d{4}/.test(t));
    expect(gstins.length).toBeGreaterThan(0);
    for (const g of gstins) {
      expect(validateGstin(g).ok, g).toBe(true);
      expect(g.slice(2, 12)).toMatch(/^TESX[A-Z]0000[A-Z]$/);
    }
  });

  it("every address, phone and bank detail is one that can't be real, and no text has an ampersand", () => {
    for (const t of texts) {
      if (t.includes("@")) expect(t).toMatch(/^[a-z.]+@example\.test$/);
      if (t.startsWith("+91")) expect(t).toMatch(/^\+91 00000 000\d\d$/);
      expect(t).not.toContain("&");
    }
    expect(plan.BANK_INR.accountNo).toMatch(/^SAMPLE\d+$/);
    expect([plan.BANK_INR.ifsc, plan.BANK_INR.bankName]).toEqual(["SAMP0000001", "SAMPLE BANK"]);
  });
});
