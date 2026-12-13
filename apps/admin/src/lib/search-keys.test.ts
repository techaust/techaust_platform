// admin-10 C2 and C11 [ADM-G-05; WCAG 2.1.4, 4.1.3]: the search opens with Ctrl+K (Cmd+K on a Mac), never a bare "/", and every search message goes through
// the one status line, with a server's refusal told apart from the connection (07-ZW S1, S3).
import { describe, expect, it } from "vitest";
import searchSource from "../components/shell/global-search.tsx?raw";
import {
  isMacPlatform,
  isSearchShortcut,
  SEARCH_OFFLINE,
  SEARCH_REFUSED,
  searchHint,
  searchKeyLabel,
  searchStatusLine,
} from "./search-keys.ts";

const key = (
  k: string,
  o: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }> = {},
) => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...o,
});

describe("C2: Ctrl+K, Cmd+K on a Mac", () => {
  it("knows a Mac from the client hints, the platform or the user agent", () => {
    expect(isMacPlatform({ userAgentData: { platform: "macOS" } })).toBe(true);
    expect(isMacPlatform({ platform: "MacIntel" })).toBe(true);
    expect(isMacPlatform({ userAgent: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)" })).toBe(true);
    expect(isMacPlatform({ userAgentData: { platform: "Windows" }, platform: "MacIntel" })).toBe(false);
    expect(isMacPlatform({ platform: "Win32" })).toBe(false);
  });

  it("only the modifier and K open it; a bare slash or K never does", () => {
    expect(isSearchShortcut(key("k", { ctrlKey: true }), false)).toBe(true);
    expect(isSearchShortcut(key("K", { ctrlKey: true }), false)).toBe(true);
    expect(isSearchShortcut(key("k", { metaKey: true }), true)).toBe(true);
    expect(isSearchShortcut(key("k", { metaKey: true }), false)).toBe(false);
    expect(isSearchShortcut(key("k", { ctrlKey: true }), true)).toBe(false);
    expect(isSearchShortcut(key("k", { ctrlKey: true, shiftKey: true }), false)).toBe(false);
    expect(isSearchShortcut(key("k", { ctrlKey: true, altKey: true }), false)).toBe(false);
    expect(isSearchShortcut(key("/"), false)).toBe(false);
    expect(isSearchShortcut(key("k"), false)).toBe(false);
  });

  it("07-ZW S1's words and key, by platform; the search uses them and no longer listens for '/'", () => {
    expect(searchHint(false)).toBe(
      "Type at least 2 characters. Press Ctrl+K to come back here from anywhere.",
    );
    expect(searchHint(true)).toBe("Type at least 2 characters. Press Cmd+K to come back here from anywhere.");
    expect(searchKeyLabel(false)).toBe("Ctrl K");
    expect(searchKeyLabel(true)).toBe("Cmd K");
    expect(searchSource).toContain("if (!isSearchShortcut(e, MAC)) return;");
    expect(searchSource).not.toContain('e.key !== "/"');
    expect(searchSource).not.toMatch(/Press slash/);
  });
});

describe("C11: every search message through the one status line; a refusal isn't the connection", () => {
  const base = { open: true, term: "ac", pending: false, failure: null, count: null };
  it("searching, nothing found, the failure and the count", () => {
    expect(searchStatusLine({ ...base, pending: true })).toBe("Searching…");
    expect(searchStatusLine({ ...base, count: 0 })).toBe("Nothing matches “ac”.");
    expect(searchStatusLine({ ...base, count: 1 })).toBe("1 result");
    expect(searchStatusLine({ ...base, count: 4 })).toBe("4 results");
    expect(searchStatusLine({ ...base, failure: SEARCH_REFUSED })).toBe(SEARCH_REFUSED);
    expect(searchStatusLine({ ...base, open: false, count: 4 })).toBe("");
    expect(searchStatusLine({ ...base, term: "a", count: 4 })).toBe("");
  });

  it("07-ZW S3 for a server's refusal, the connection line for a network failure", () => {
    expect(SEARCH_REFUSED).toBe("Search isn't working just now. Try again in a moment.");
    expect(SEARCH_OFFLINE).toBe("Search didn't work just now. Check your connection and type again.");
    expect(searchSource).toContain(
      'e instanceof RequestError && e.code !== "network" ? SEARCH_REFUSED : SEARCH_OFFLINE',
    );
    expect(searchSource).toContain(
      "searchStatusLine({ open, term, pending, failure, count: current ? count : null })",
    );
  });
});
