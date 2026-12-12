// code-10 finding 7 [ADM-PAY-08, L8]: the SQL status lists that mean "an open refund" in `src/refunds.ts` and the schema's partial indexes are written
// as literals (a D1 statement can't bind a list); this test holds every one of them to core's `OPEN_REFUND_STATUSES`, so a new open status can't be added to
// one side only.
import { OPEN_REFUND_STATUSES } from "@techaust/core/refunds";
import { describe, expect, it } from "vitest";

const sources = import.meta.glob(["../src/refunds.ts", "../src/schema/payments.ts"], {
  query: "?raw",
  import: "default",
  eager: true,
});
const source = (name: string): string => {
  const text = sources[name];
  if (text === undefined) throw new Error(`missing source ${name}`);
  return text;
};

/** Every parenthesised list of quoted words, e.g. `('requested', 'processing')`, as its words. */
const quotedLists = (text: string): string[][] =>
  [...text.matchAll(/\(\s*'[a-z_]+'(?:\s*,\s*'[a-z_]+')*\s*\)/g)].map((m) =>
    [...m[0].matchAll(/'([a-z_]+)'/g)].map((w) => w[1] as string),
  );

const OPEN = [...OPEN_REFUND_STATUSES];
const isOpenList = (words: readonly string[]) => words.includes("processing");

describe("open refund status lists [ADM-PAY-08, code-10 finding 7]", () => {
  it("every list in src/refunds.ts that names 'processing' is OPEN_REFUND_STATUSES", () => {
    const lists = quotedLists(source("../src/refunds.ts")).filter(isOpenList);
    // The insert's one-open-refund guard, the move to a settled status, the attempt and answered stamps, and the idle sweep.
    expect(lists.length).toBeGreaterThanOrEqual(5);
    for (const words of lists) expect(words).toEqual(OPEN);
  });

  it("the only other list naming 'requested' is the move to processing (it starts from requested alone)", () => {
    const others = quotedLists(source("../src/refunds.ts")).filter(
      (w) => w.includes("requested") && !isOpenList(w),
    );
    expect(others).toEqual([["requested"]]);
  });

  it("the schema's partial indexes over open refunds use the same list", () => {
    const lists = quotedLists(source("../src/schema/payments.ts")).filter(isOpenList);
    expect(lists.length).toBe(2);
    for (const words of lists) expect(words).toEqual(OPEN);
  });
});
