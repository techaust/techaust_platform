// 07-ZX X20: the ended-link lines keep their words; only the address opens the mail app [POR-06].
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { INV } from "../copy-invoices.ts";
import { ZX_COPY } from "../copy-zx.ts";
import { WithMailLink } from "./ui.tsx";

const html = (text: string) => renderToStaticMarkup(createElement(WithMailLink, { text }));
/** The markup's text: every tag taken out in one linear pass (portal-10 CodeQL: no tag can be left half-removed; an unclosed one ends the text), then the apostrophe read. */
const words = (markup: string) => {
  let out = "";
  let at = 0;
  while (at < markup.length) {
    const lt = markup.indexOf("<", at);
    if (lt === -1) {
      out += markup.slice(at);
      break;
    }
    out += markup.slice(at, lt);
    const gt = markup.indexOf(">", lt + 1);
    if (gt === -1) break;
    at = gt + 1;
  }
  return out.replaceAll("&#x27;", "'");
};

describe("WithMailLink [07-ZX X20]", () => {
  for (const line of [INV.linkEnded, ZX_COPY.linkEndedBody, ZX_COPY.offerLinkEndedBody]) {
    it(`links the address, the sentence's full stop outside it: ${line.slice(0, 40)}…`, () => {
      const m = html(line);
      expect(m).toContain('<a href="mailto:contact@techaust.com">contact@techaust.com</a>.');
      expect(words(m)).toBe(line);
    });
  }
  it("a line without an address stays plain text", () => {
    expect(html("No address here.")).toBe("No address here.");
  });
});
