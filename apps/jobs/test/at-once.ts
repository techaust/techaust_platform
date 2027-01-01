// Redesign P0-A: the PDF queue runs 3 messages at once. These fakes make two messages for one document really overlap: no render answers before both have
// asked, and each answer has other bytes (same length, so the PDF structure holds), so a test can tell which one was stored.
import { expect } from "vitest";
import { STUB_TEXT, stubPdf } from "../src/browser.ts";

const bytesOf = (n: number) =>
  Uint8Array.from(
    new TextDecoder("latin1").decode(stubPdf()).replace(STUB_TEXT, STUB_TEXT.replace("Local", `Copy${n}`)),
    (c) => c.charCodeAt(0),
  );
const sha = async (b: Uint8Array<ArrayBuffer>) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");

/** A Browser Run fake that holds every answer until `n` renders are waiting. */
export function browserAtOnce(n = 2) {
  const pages: string[] = [];
  let open: () => void = () => undefined;
  const all = new Promise<void>((resolve) => {
    open = resolve;
  });
  return {
    pages,
    binding: {
      quickAction: async (_a: "pdf", options: Record<string, unknown>) => {
        const mine = pages.push(String(options.html));
        if (mine === n) open();
        await all;
        return new Response(bytesOf(mine), {
          status: 200,
          headers: { "content-type": "application/pdf", "x-browser-ms-used": "1000" },
        });
      },
    },
  };
}

/** One of the two renders is stored at `key`, whole; returns its SHA-256 (the row must name exactly it). */
export async function storedOnce(docs: R2Bucket, key: string): Promise<string> {
  const object = await docs.get(key);
  expect(object, key).not.toBeNull();
  const stored = await sha(new Uint8Array(await (object as R2ObjectBody).arrayBuffer()));
  expect([await sha(bytesOf(1)), await sha(bytesOf(2))]).toContain(stored);
  return stored;
}
