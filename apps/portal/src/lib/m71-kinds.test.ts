// P-C21: the request kinds and the details rule are core's own lists; every kind core knows has a label on the screen (never its code).
import { NEW_KIND_LABELS } from "@techaust/core/copy-zr";
import { REQUEST_KINDS } from "@techaust/core/dsr";
import { DETAILS_REQUIRED_KINDS } from "@techaust/core/portal";
import { describe, expect, it } from "vitest";
import { ZP } from "../copy-zp.ts";
import { DETAILS_REQUIRED } from "./m71.ts";

describe("request kinds [POR-11]", () => {
  it("every core kind has a label (07-ZP, or 07-ZR C5 and C6)", () => {
    for (const k of REQUEST_KINDS) {
      const label = ZP.kinds[k] ?? (NEW_KIND_LABELS as Record<string, string>)[k];
      expect(label, k).toBeTruthy();
      expect(label, k).not.toBe(k);
    }
  });
  it("the details rule is core's list exactly", () => {
    expect([...DETAILS_REQUIRED].sort()).toEqual([...DETAILS_REQUIRED_KINDS].sort());
  });
});
