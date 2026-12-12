// Stage 2, item 13 (portal-10): the wording logic. P-C4 a /me the server answered isn't "unreachable"; P-C10 a malformed escape is no pay return; P-V7
// (07-ZX X12) the signed-out PayPal return's lines; P-C9 one problem text for every screen.
import { describe, expect, it } from "vitest";
import { RequestError } from "./api.ts";
import {
  PAYPAL_EXPIRED_ENDING,
  PAYPAL_UNAVAILABLE_ENDING,
  swapEnding,
  wordsOf,
} from "./components/pay/pay-status.tsx";
import { PAY_ZN } from "./copy-zn.ts";
import { ZX_COPY } from "./copy-zx.ts";
import { capturePayReturn, takePayReturn } from "./lib/pay.ts";
import { meStateOf } from "./session.tsx";

describe("meStateOf (P-C4)", () => {
  it("401 is signed out; no answer is unreachable; any answer the server gave is kept as the error", () => {
    expect(meStateOf(new RequestError(401, "unauthenticated", "x"))).toBeNull();
    expect(meStateOf(new RequestError(0, "network", "network"))).toBe("unreachable");
    expect(meStateOf(new TypeError("Failed to fetch"))).toBe("unreachable");
    const server = new RequestError(500, "internal", "Something went wrong", "rid-1");
    expect(meStateOf(server)).toEqual({ failed: server });
    const limited = new RequestError(429, "rate_limited", "x", null, 30);
    expect(meStateOf(limited)).toEqual({ failed: limited });
  });
});

describe("capturePayReturn with a malformed escape (P-C10)", () => {
  it("doesn't throw, and the page is no pay return", () => {
    const g = globalThis as { history?: unknown };
    const had = g.history;
    const replaced: string[] = [];
    g.history = { state: null, replaceState: (_s: unknown, _t: string, u: string) => replaced.push(u) };
    try {
      expect(() =>
        capturePayReturn({ pathname: "/invoices/%E0", search: "?pay=return", hash: "" }),
      ).not.toThrow();
      expect(takePayReturn("%E0")).toBeNull();
      expect(takePayReturn("�")).toBeNull();
      // the query still leaves the address bar
      expect(replaced).toEqual(["/invoices/%E0"]);
    } finally {
      g.history = had;
    }
  });
});

describe("the signed-out PayPal return's lines (P-V7, 07-ZX X12)", () => {
  it("the endings swapped are 07-ZN's own last sentences", () => {
    expect(PAY_ZN.expired.endsWith(PAYPAL_EXPIRED_ENDING)).toBe(true);
    expect(PAY_ZN.unavailable.endsWith(PAYPAL_UNAVAILABLE_ENDING)).toBe(true);
  });
  it("signed out: X12's sentence in place of the action the page lacks; signed in: 07-ZN as it is", () => {
    expect(wordsOf({ phase: "expired" }, "paypal", true).body).toBe(
      `This PayPal payment has expired. Nothing was charged. ${ZX_COPY.payReturn.paypalStartAgain}`,
    );
    expect(wordsOf({ phase: "unavailable" }, "paypal", true).body).toBe(
      `PayPal isn't available right now. ${ZX_COPY.payReturn.paypalOtherWay}`,
    );
    expect(wordsOf({ phase: "expired" }, "paypal").body).toBe(PAY_ZN.expired);
    expect(wordsOf({ phase: "unavailable" }, "paypal").body).toBe(PAY_ZN.unavailable);
  });
  it("a line without the ending is left as it is", () => {
    expect(swapEnding("Other words.", PAYPAL_EXPIRED_ENDING, "X")).toBe("Other words.");
  });
});

describe("one problem text (P-C9)", () => {
  const files = import.meta.glob(["./**/*.tsx", "./**/*.ts", "!./**/*.test.ts", "!./preview/**"], {
    query: "?raw",
    import: "default",
    eager: true,
  }) as Record<string, string>;
  it("no screen keeps its own copy: plainProblem is gone and problemText lives only in lib/problem.ts", () => {
    for (const [name, text] of Object.entries(files)) {
      expect(text, name).not.toContain("plainProblem");
      if (name !== "./lib/problem.ts") expect(text, name).not.toMatch(/(const|function) problemText\b/);
    }
  });
});

describe("one paging hook and one More (P-C3, P-C21)", () => {
  const files = import.meta.glob(
    [
      "./routes/invoices.tsx",
      "./routes/portal.tsx",
      "./screens/m71/receipts.tsx",
      "./screens/m71/projects.tsx",
    ],
    { query: "?raw", import: "default", eager: true },
  ) as Record<string, string>;
  it("Invoices, Proposals, Receipts and Projects read through usePaged and show a failed later page under Show more", () => {
    for (const [name, text] of Object.entries(files)) {
      expect(text, name).toContain("usePaged<");
      expect(text, name).toMatch(
        /<More next=\{\w+\.next\} busy=\{\w+\.busy\} problem=\{\w+\.moreProblem\} onMore=\{\w+\.more\} \/>/,
      );
      expect(text, name).not.toMatch(/function usePaged|function More\(/);
    }
  });
});
