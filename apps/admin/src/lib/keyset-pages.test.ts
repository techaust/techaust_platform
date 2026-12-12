// M6–M7 audit AU32 (early check H1) [ADM-PAY-08, ADM-PAY-10]: a bounded keyset page can be empty and still name a next page. The reader reads on by itself
// (at most 20 pages, the "Checking older payments" line on), keeps the server's `next`, and the empty state shows only when no next page is left; both screens
// (Payments › Credit at period end, Reconciliation) use it. Pages are made up.
import { describe, expect, it, vi } from "vitest";
import creditHeldSource from "../routes/payments/credit-held-tab.tsx?raw";
import reconciliationSource from "../routes/reconciliation.tsx?raw";
import {
  answerGuard,
  CHECKING_OLDER_LINE,
  EMPTY_PAGE_LIMIT,
  keysetFootLine,
  MORE_START,
  type MoreState,
  mergeRows,
  moreCursor,
  morePager,
  NO_MORE_FOUND_LINE,
  readPastEmptyPages,
  showsEmpty,
  stalledAt,
} from "./keyset-pages.ts";

type Page = { items: string[]; next: string | null; period?: string };
/** A server whose pages are `pages` in order, each naming the next by its index. */
const server = (pages: string[][], extra: Partial<Page> = {}) => {
  const seen: (string | undefined)[] = [];
  const load = vi.fn(async (cursor?: string): Promise<Page> => {
    seen.push(cursor);
    const i = cursor === undefined ? 0 : Number(cursor);
    return { items: pages[i] ?? [], next: i + 1 < pages.length ? String(i + 1) : null, ...extra };
  });
  return { load, seen };
};

describe("AU32: reading past empty pages", () => {
  it("an empty first page with a next: reads on to the first page with rows, the line asked for each extra read", async () => {
    const s = server([[], [], ["a", "b"], ["c"]], { period: "2026-10" });
    const onEmpty = vi.fn();
    const r = await readPastEmptyPages(s.load, undefined, { onEmpty });
    expect(r).toEqual({ items: ["a", "b"], next: "3", period: "2026-10" });
    expect(s.seen).toEqual([undefined, "1", "2"]);
    expect(onEmpty).toHaveBeenCalledTimes(2);
  });

  it("empty pages to the end: the last one, next null (the empty state's turn)", async () => {
    const s = server([[], [], []]);
    const r = await readPastEmptyPages(s.load);
    expect(r).toEqual({ items: [], next: null });
    expect(showsEmpty(r.items.length, r.next)).toBe(true);
  });

  it("at most 20 pages in a row; the cursor after them is kept, so the list is not called empty and 'Show more' carries on", async () => {
    const s = server(Array.from({ length: 30 }, (_, i) => (i === 25 ? ["late"] : [])));
    const r = await readPastEmptyPages(s.load);
    expect(s.load).toHaveBeenCalledTimes(EMPTY_PAGE_LIMIT);
    expect(r).toEqual({ items: [], next: String(EMPTY_PAGE_LIMIT) });
    expect(showsEmpty(r.items.length, r.next)).toBe(false);
    const more = await readPastEmptyPages(s.load, r.next ?? undefined);
    expect(more).toEqual({ items: ["late"], next: "26" });
  });

  it("a page with rows is never read past; a page with rows and next null is the end", async () => {
    const s = server([["a"], ["b"]]);
    expect(await readPastEmptyPages(s.load)).toEqual({ items: ["a"], next: "1" });
    expect(s.load).toHaveBeenCalledTimes(1);
    expect(showsEmpty(0, "1")).toBe(false);
    expect(showsEmpty(1, null)).toBe(false);
    expect(showsEmpty(0, null)).toBe(true);
    expect(showsEmpty(0, undefined)).toBe(true);
  });

  it("a failed read throws as the loader did (the screen's own failed state)", async () => {
    const load = vi.fn(async (c?: string): Promise<Page> => {
      if (c === "1") throw new Error("offline");
      return { items: [], next: "1" };
    });
    await expect(readPastEmptyPages(load)).rejects.toThrow("offline");
  });

  it("the line is the lead's", () => {
    expect(CHECKING_OLDER_LINE).toBe("Checking older payments…");
  });

  it("AU50: after 20 empty pages with pages left, the foot says so (the lead's line); never at the end or after rows", async () => {
    expect(NO_MORE_FOUND_LINE).toBe(
      "No more payments found in these pages. Show more to keep looking further back.",
    );
    const s = server(Array.from({ length: 30 }, (_, i) => (i === 25 ? ["late"] : [])));
    const r = await readPastEmptyPages(s.load);
    expect(stalledAt(r)).toBe(true);
    expect(keysetFootLine(false, stalledAt(r))).toBe(NO_MORE_FOUND_LINE);
    // while reading on, the checking line wins
    expect(keysetFootLine(true, true)).toBe(CHECKING_OLDER_LINE);
    // "Show more" finds the late row: no line
    const more = await readPastEmptyPages(s.load, r.next ?? undefined);
    expect(stalledAt(more)).toBe(false);
    expect(keysetFootLine(false, stalledAt(more))).toBe("");
    // the end (next null) is the empty state's turn, never this line
    expect(stalledAt({ items: [], next: null })).toBe(false);
    expect(stalledAt(undefined)).toBe(false);
  });
});

describe("AU32: both screens read past empty pages and keep the server's next", () => {
  for (const [name, src] of [
    ["credit-held-tab.tsx", creditHeldSource],
    ["reconciliation.tsx", reconciliationSource],
  ] as const)
    it(name, () => {
      expect(src).toContain("readPastEmptyPages(");
      expect(src).toContain("showsEmpty(");
      // AU50: the foot's one live line (checking, or nothing found in the pages read) through the shared foot
      expect(src).toContain("keysetFootLine(");
      expect(src).toContain("stalledAt(");
      expect(src).toContain("<KeysetFoot");
      // the old stop: an empty page ended the list
      expect(src).not.toMatch(/items\.length > 0 \? r\.next : null/);
      expect(src).toMatch(/setNext\(r\.next\)/);
    });
});

describe('admin-10 C6: a "Show more" answer from before a reset is dropped [ADM-PAY-08, ADM-PAY-10]', () => {
  it("a ticket taken before a reset is stale; one taken after it is fresh; asking twice without a reset keeps both fresh", () => {
    const g = answerGuard();
    const before = g.ask();
    expect(g.fresh(before)).toBe(true);
    g.reset();
    expect(g.fresh(before)).toBe(false);
    const after = g.ask();
    expect(g.fresh(after)).toBe(true);
    expect(g.fresh(g.ask())).toBe(true);
    g.reset();
    g.reset();
    expect(g.fresh(after)).toBe(false);
  });

  it("a page asked for period A, answered after the switch to period B, never joins B's list", async () => {
    const g = answerGuard();
    let list: string[] = ["B-1"];
    let release: (rows: string[]) => void = () => undefined;
    const pending = new Promise<string[]>((r) => {
      release = r;
    });
    const showMore = async () => {
      const ticket = g.ask();
      const rows = await pending;
      if (g.fresh(ticket)) list = [...list, ...rows];
    };
    const running = showMore(); // asked while A was on screen
    g.reset(); // the person picks B: the list starts again
    list = ["B-1"];
    release(["A-2", "A-3"]);
    await running;
    expect(list).toEqual(["B-1"]);
  });

  it("both screens take a ticket, drop a stale answer, and reset the guard with the list", () => {
    for (const [name, src] of [
      ["credit held", creditHeldSource],
      ["reconciliation", reconciliationSource],
    ] as const) {
      expect(src, name).toContain("const [guard] = useState(answerGuard);");
      expect(src, name).toContain("const ticket = guard.ask();");
      expect(src, name).toContain("if (!guard.fresh(ticket)) return;");
      expect(src, name).toMatch(/setSeen\([a-z]+\);\n\s+guard\.reset\(\);/);
    }
  });
});

describe("admin-10 C16–C18: the one Show more pager [ADM-G-03]", () => {
  type Row = { id: string };
  const rows = (...ids: string[]) => ids.map((id) => ({ id }));
  const harness = (load: (c: string) => Promise<{ items: Row[]; next: string | null }>, readOn = false) => {
    let s: MoreState<Row> = MORE_START;
    const sets: MoreState<Row>[] = [];
    const p = morePager<Row>({
      get: () => s,
      set: (n) => {
        s = n;
        sets.push(n);
      },
      load,
      readOn,
    });
    return { p, state: () => s, sets };
  };

  it("appends a page, keeps the server's next, and is busy while it reads", async () => {
    const h = harness(async () => ({ items: rows("b", "c"), next: "n2" }));
    const done = h.p.more("n1");
    expect(h.state().loading).toBe(true);
    await done;
    expect(h.state()).toMatchObject({ more: rows("b", "c"), next: "n2", loading: false, error: null });
  });

  it("C16: a second press while one runs is ignored (no page twice)", async () => {
    const asked: string[] = [];
    let release: () => void = () => undefined;
    const h = harness(
      (c) =>
        new Promise((r) => {
          asked.push(c);
          release = () => r({ items: rows("b"), next: null });
        }),
    );
    const one = h.p.more("n1");
    await h.p.more("n1");
    release();
    await one;
    expect(asked).toEqual(["n1"]);
    expect(h.state().more).toEqual(rows("b"));
  });

  it("C17: a failure is kept for the inline line, the cursor stays, and the next press tries again", async () => {
    let fail = true;
    const h = harness(async () => {
      if (fail) throw new Error("offline");
      return { items: rows("b"), next: null };
    });
    await h.p.more("n1");
    expect(h.state()).toMatchObject({ loading: false, next: undefined });
    expect((h.state().error as Error).message).toBe("offline");
    fail = false;
    await h.p.more("n1");
    expect(h.state()).toMatchObject({ more: rows("b"), next: null, error: null });
  });

  it("C6: an answer for a list that started again is dropped", async () => {
    let release: () => void = () => undefined;
    const h = harness(
      () =>
        new Promise((r) => {
          release = () => r({ items: rows("old"), next: "x" });
        }),
    );
    const running = h.p.more("n1");
    h.p.reset();
    release();
    await running;
    expect(h.state()).toEqual(MORE_START);
  });

  it("a bounded list reads on past empty pages", async () => {
    const pages: Record<string, { items: Row[]; next: string | null }> = {
      n1: { items: [], next: "n2" },
      n2: { items: rows("z"), next: null },
    };
    const h = harness(async (c) => pages[c] as { items: Row[]; next: string | null }, true);
    await h.p.more("n1");
    expect(h.sets.some((s) => s.checking)).toBe(true);
    expect(h.state()).toMatchObject({ more: rows("z"), next: null, checking: false, stalled: false });
  });

  it("rows are each shown once, and the cursor is the last page's, else the first page's", () => {
    expect(mergeRows(rows("a", "b"), rows("b", "c"), (x) => x.id)).toEqual(rows("a", "b", "c"));
    expect(moreCursor({ next: undefined }, "f1")).toBe("f1");
    expect(moreCursor({ next: null }, "f1")).toBeNull();
    expect(moreCursor({ next: "m2" }, "f1")).toBe("m2");
  });
});
