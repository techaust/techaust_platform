// P-C1, P-C17: only the newest read's answer counts; ending the screen makes every read stale.
import { describe, expect, it } from "vitest";
import { requestSeq } from "./request-seq.ts";

describe("requestSeq", () => {
  it("a newer read makes an older one stale, whatever order they answer in", () => {
    const s = requestSeq();
    const first = s.next();
    const second = s.next();
    expect(s.isCurrent(first)).toBe(false);
    expect(s.isCurrent(second)).toBe(true);
  });
  it("ending the screen makes the newest read stale too", () => {
    const s = requestSeq();
    const n = s.next();
    s.end();
    expect(s.isCurrent(n)).toBe(false);
  });
});
