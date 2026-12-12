// admin-10 L3, L11, C25, D11: the focus rescue's decision (components/focus-rescue.ts).
import { describe, expect, it } from "vitest";
import { lossKind, nearestLiving } from "./focus-rescue.ts";

const node = (
  o: Partial<{ isConnected: boolean; disabled: boolean; hidden: boolean; tagName: string }> = {},
) => ({
  isConnected: true,
  ...o,
});

describe("lossKind", () => {
  it("does nothing while the focus is somewhere", () => {
    expect(lossKind({ onBody: false, last: node({ isConnected: false }), waiting: false })).toBe("none");
  });
  it("does nothing when nothing was focused", () => {
    expect(lossKind({ onBody: true, last: null, waiting: true })).toBe("none");
  });
  it("waits while the control is busy (disabled or hidden)", () => {
    expect(lossKind({ onBody: true, last: node({ disabled: true }), waiting: false })).toBe("wait");
    expect(lossKind({ onBody: true, last: node({ hidden: true }), waiting: true })).toBe("wait");
  });
  it("gives the focus back once a busy control is usable again", () => {
    expect(lossKind({ onBody: true, last: node(), waiting: true })).toBe("restore");
  });
  it("never brings the focus back to a control the person left themselves", () => {
    expect(lossKind({ onBody: true, last: node(), waiting: false })).toBe("none");
  });
  it("falls back to a heading once the control is gone", () => {
    expect(lossKind({ onBody: true, last: node({ isConnected: false }), waiting: false })).toBe("fallback");
    expect(lossKind({ onBody: true, last: node({ isConnected: false }), waiting: true })).toBe("fallback");
  });
});

describe("nearestLiving", () => {
  it("takes the nearest ancestor still on the page", () => {
    const row = node({ isConnected: false, tagName: "LI" });
    const list = node({ tagName: "UL" });
    const section = node({ tagName: "SECTION" });
    expect(nearestLiving([row, list, section])).toBe(list);
  });
  it("never goes up to the body or the root", () => {
    expect(
      nearestLiving([node({ isConnected: false, tagName: "DIV" }), node({ tagName: "BODY" })]),
    ).toBeNull();
    expect(nearestLiving([node({ tagName: "html" })])).toBeNull();
    expect(nearestLiving([])).toBeNull();
  });
});
