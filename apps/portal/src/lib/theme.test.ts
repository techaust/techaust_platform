// Q2 A (owner 2026-12-12): the portal's theme. "System" removes the attribute; light and dark set it; a storage that throws still applies the choice; the
// boot script and theme.ts read the same key.
import { afterEach, describe, expect, it } from "vitest";
import bootScript from "../../public/theme-boot.js?raw";
import { applyStoredTheme, setTheme, THEME_LABELS, THEME_PREFS } from "./theme.ts";
import themeSource from "./theme.ts?raw";

/** A stand-in <html> and storage (the pool has neither). */
function withDom(store: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null) {
  const attrs = new Map<string, string>();
  const g = globalThis as { document?: unknown; localStorage?: unknown };
  const had = [g.document, g.localStorage] as const;
  g.document = {
    documentElement: {
      setAttribute: (k: string, v: string) => void attrs.set(k, v),
      removeAttribute: (k: string) => void attrs.delete(k),
    },
  };
  if (store) g.localStorage = store;
  else
    Object.defineProperty(g, "localStorage", {
      configurable: true,
      get() {
        throw new Error("denied");
      },
    });
  return {
    attrs,
    restore: () => {
      Object.defineProperty(g, "localStorage", { configurable: true, writable: true, value: had[1] });
      g.document = had[0];
    },
  };
}
const memory = () => {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
};

let restore: (() => void) | null = null;
afterEach(() => {
  if (!restore) return;
  // the module keeps the page's choice: back to "system" while the stand-in document is still there
  setTheme("system");
  restore();
  restore = null;
});

describe("the portal theme [Q2 A]", () => {
  it("offers admin's three choices and words", () => {
    expect(THEME_PREFS).toEqual(["system", "light", "dark"]);
    expect(THEME_LABELS).toEqual({ system: "System", light: "Light", dark: "Dark" });
  });

  it("light and dark set data-theme and are kept; system removes it and forgets", () => {
    const s = memory();
    const dom = withDom(s);
    restore = dom.restore;
    setTheme("dark");
    expect(dom.attrs.get("data-theme")).toBe("dark");
    expect(s.m.get("ta-portal-theme")).toBe("dark");
    setTheme("light");
    expect(dom.attrs.get("data-theme")).toBe("light");
    setTheme("system");
    expect(dom.attrs.has("data-theme")).toBe(false);
    expect(s.m.has("ta-portal-theme")).toBe(false);
  });

  it("a storage that throws still applies the choice for this page", () => {
    const dom = withDom(null);
    restore = dom.restore;
    expect(() => setTheme("dark")).not.toThrow();
    expect(dom.attrs.get("data-theme")).toBe("dark");
    expect(() => applyStoredTheme()).not.toThrow();
    expect(dom.attrs.get("data-theme")).toBe("dark");
  });

  it("the boot script and theme.ts use the same key, the portal's own", () => {
    expect(bootScript).toContain('localStorage.getItem("ta-portal-theme")');
    expect(themeSource).toContain('const KEY = "ta-portal-theme";');
    expect(bootScript).not.toContain("ta-admin-theme");
  });
});
