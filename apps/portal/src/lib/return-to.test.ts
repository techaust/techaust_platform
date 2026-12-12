// P-V17 / P-C20 (ADM-PROP-07): the remembered return path is a same-origin section path only, read once, for 30 minutes.
import { describe, expect, it } from "vitest";
import {
  forgetReturn,
  RETURN_KEY,
  RETURN_TTL_MS,
  rememberReturn,
  returnPathOf,
  takeReturn,
} from "./return-to.ts";

const memory = () => {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
};
const throwing = {
  getItem: () => {
    throw new Error("denied");
  },
  setItem: () => {
    throw new Error("denied");
  },
  removeItem: () => {
    throw new Error("denied");
  },
};
const NOW = 1_800_000_000_000;

describe("returnPathOf [ADM-PROP-07]", () => {
  it("accepts every section and one item of proposals, invoices and projects", () => {
    for (const p of [
      "/proposals",
      "/invoices",
      "/projects",
      "/receipts",
      "/profile",
      "/proposals/0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
      "/invoices/abc-123",
      "/projects/X",
      `/invoices/${"a".repeat(64)}`,
    ])
      expect(returnPathOf(p), p).toBe(p);
  });

  it("refuses anything else: other origins, queries, fragments, encodings, the link and callback pages, Home", () => {
    for (const p of [
      "/",
      "",
      "//evil.example",
      "/\\evil.example",
      "https://x",
      "/invoices/x?c=1",
      `/invoices/x#t=${"a".repeat(43)}`,
      "/auth/callback",
      "/o",
      "/i",
      "/pay/return",
      "/preview/x",
      "/invoices/%2e%2e",
      "/invoices/..",
      "/invoices/a.b",
      `/invoices/${"a".repeat(65)}`,
      "/receipts/r1",
      "/profile/x",
      "/invoices/",
      "/Invoices",
      " /invoices",
      "/invoices\n",
    ])
      expect(returnPathOf(p), JSON.stringify(p)).toBeNull();
    for (const v of [42, null, undefined, {}, ["/invoices"]]) expect(returnPathOf(v)).toBeNull();
  });
});

describe("remember, take, forget [ADM-PROP-07]", () => {
  it("keeps a valid path with its time, read once", () => {
    const s = memory();
    rememberReturn(s, "/proposals/p1", NOW);
    expect(JSON.parse(s.m.get(RETURN_KEY) as string)).toEqual({ p: "/proposals/p1", at: NOW });
    expect(takeReturn(s, NOW + 1000)).toBe("/proposals/p1");
    expect(s.m.has(RETURN_KEY)).toBe(false);
    expect(takeReturn(s, NOW + 2000)).toBeNull();
  });

  it("writes nothing for a path the callback may not go to", () => {
    const s = memory();
    for (const p of ["/", "/i", "//evil.example", "/invoices/x?c=1"]) rememberReturn(s, p, NOW);
    expect(s.m.size).toBe(0);
  });

  it("forgets an earlier deep link when a later link is asked for from a page it may not go to (R-P2)", () => {
    const s = memory();
    rememberReturn(s, "/invoices/x1", NOW);
    rememberReturn(s, "/", NOW + 1000);
    expect(s.m.has(RETURN_KEY)).toBe(false);
    expect(takeReturn(s, NOW + 2000)).toBeNull();
  });

  it("refuses and removes an entry that is expired, dated ahead, malformed or holds a bad path", () => {
    const cases: [string, number][] = [
      [JSON.stringify({ p: "/invoices", at: NOW - RETURN_TTL_MS - 1 }), NOW],
      [JSON.stringify({ p: "/invoices", at: NOW + 60_001 }), NOW],
      ["{not json", NOW],
      ["null", NOW],
      [JSON.stringify({ p: "/invoices" }), NOW],
      [JSON.stringify({ p: "/invoices", at: "1" }), NOW],
      [JSON.stringify({ p: "//evil.example", at: NOW }), NOW],
      [JSON.stringify({ p: "/o", at: NOW }), NOW],
    ];
    for (const [raw, now] of cases) {
      const s = memory();
      s.m.set(RETURN_KEY, raw);
      expect(takeReturn(s, now), raw).toBeNull();
      expect(s.m.has(RETURN_KEY), raw).toBe(false);
    }
    // the edges: exactly 30 minutes old and a minute ahead are still fine
    const s = memory();
    s.m.set(RETURN_KEY, JSON.stringify({ p: "/invoices", at: NOW - RETURN_TTL_MS }));
    expect(takeReturn(s, NOW)).toBe("/invoices");
    s.m.set(RETURN_KEY, JSON.stringify({ p: "/invoices", at: NOW + 60_000 }));
    expect(takeReturn(s, NOW)).toBe("/invoices");
  });

  it("a storage that throws, or none, gives null and never throws", () => {
    expect(takeReturn(throwing, NOW)).toBeNull();
    expect(takeReturn(null, NOW)).toBeNull();
    expect(() => rememberReturn(throwing, "/invoices", NOW)).not.toThrow();
    expect(() => forgetReturn(throwing)).not.toThrow();
  });

  it("forget removes it", () => {
    const s = memory();
    rememberReturn(s, "/invoices", NOW);
    forgetReturn(s);
    expect(takeReturn(s, NOW)).toBeNull();
  });
});

describe("P-V17 wiring [ADM-PROP-07]", () => {
  const sources = import.meta.glob(
    ["../routes/sign-in.tsx", "../routes/callback.tsx", "../routes/portal.tsx"],
    {
      query: "?raw",
      import: "default",
      eager: true,
    },
  ) as Record<string, string>;
  const src = (name: string) => Object.entries(sources).find(([k]) => k.endsWith(name))?.[1] ?? "";

  it("sign-in remembers the page only after the link was requested; the callback goes there or Home; sign-out forgets it", () => {
    const signIn = src("sign-in.tsx");
    expect(signIn.indexOf("rememberReturn(localStore(), window.location.pathname")).toBeGreaterThan(
      signIn.indexOf("await api.requestLink("),
    );
    expect(src("callback.tsx")).toContain(
      'navigate(takeReturn(localStore(), Date.now()) ?? "/", { replace: true })',
    );
    expect(src("portal.tsx").match(/forgetReturn\(localStore\(\)\)/g)).toHaveLength(2);
  });
});
