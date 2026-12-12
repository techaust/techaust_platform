// 07-ZX X20: the ended-link lines keep their words; only the address opens the mail app [POR-06].
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { INV } from "../copy-invoices.ts";
import { ZX_COPY } from "../copy-zx.ts";
import { WithMailLink } from "./ui.tsx";

const html = (text: string) => renderToStaticMarkup(createElement(WithMailLink, { text }));
const words = (markup: string) => markup.replace(/<[^>]+>/g, "").replaceAll("&#x27;", "'");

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
