// Code stream Q3 and the main session's P2 [ADM-PAY-08]: every SQL list of a refund's open statuses is core's OPEN_REFUND_STATUSES. The admin's own queries
// build theirs from it; packages/db (fenced here) still writes its lists out, so this test pins them, and the built SQL, to core.
import { OPEN_REFUND_STATUSES } from "@techaust/core/refunds";
import { describe, expect, it } from "vitest";
import dbRefunds from "../../../packages/db/src/refunds.ts?raw";
import refundParts from "../src/routes/payments/refund-parts.tsx?raw";
import refundEvents from "./gateway/refund-events.ts?raw";
import refunds from "./refunds.ts?raw";

const OPEN = `(${OPEN_REFUND_STATUSES.map((s) => `'${s}'`).join(", ")})`;

describe("one list of a refund's open statuses", () => {
  it("is requested and processing", () => {
    expect(OPEN).toBe("('requested', 'processing')");
  });

  it("packages/db's written-out lists are core's", () => {
    const lists = [...dbRefunds.matchAll(/status IN (\([^)]*\))/g)].map((m) => m[1]);
    expect(lists.length).toBeGreaterThan(0);
    for (const l of lists) expect(l).toBe(OPEN);
    expect(dbRefunds).toContain(`"${OPEN}"`); // the claim's `from` list
  });

  it("the admin's queries build theirs from core, none written out", () => {
    for (const [name, src] of [
      ["gateway/refund-events.ts", refundEvents],
      ["refunds.ts", refunds],
    ] as const) {
      expect(src, name).toContain("OPEN_REFUND_STATUSES.map((s) =>");
      expect(src, name).not.toContain("('requested', 'processing')");
    }
  });

  // Review 1 R10: the two status checks in code (the refund route's wait and the SPA's open-refund actions) read core's list too
  it("the code's open checks are core's list, none written out", () => {
    for (const [name, src] of [
      ["refunds.ts", refunds],
      ["src/routes/payments/refund-parts.tsx", refundParts],
    ] as const) {
      expect(src, name).toContain("(OPEN_REFUND_STATUSES as readonly string[]).includes(");
      expect(src, name).not.toMatch(/===\s*"requested"\s*\|\|[^\n]*===\s*"processing"/);
      expect(src, name).not.toMatch(/===\s*"processing"\s*\|\|[^\n]*===\s*"requested"/);
    }
  });
});
