// admin-10 b4 [NFR-3]: the invoice, note, payment and dashboard screens load lib/doc-shared.ts, never lib/documents.ts (the proposal editor's state and
// rules). The names moved are re-exported unchanged; the client build may leave documents.ts out where only re-exported names are taken from it (one
// importer, lib/invoice-send.ts, can't be changed here), which is safe only while documents.ts has no side effects.
import { describe, expect, it } from "vitest";
import viteConfig from "../../vite.config.ts?raw";
import invoiceScreen from "../routes/invoices/invoice.tsx?raw";
import invoiceParts from "../routes/invoices/parts.tsx?raw";
import invoiceRead from "../routes/invoices/read.tsx?raw";
import ledgerPanel from "../routes/payments/panel.tsx?raw";
import * as shared from "./doc-shared.ts";
import docShared from "./doc-shared.ts?raw";
import * as documents from "./documents.ts";
import documentsSource from "./documents.ts?raw";
import invoicesLib from "./invoices.ts?raw";
import notesLib from "./notes.ts?raw";
import paymentsLib from "./payments.ts?raw";

/** doc-shared's own helpers that lib/documents.ts uses but never offered to screens. */
const NOT_REEXPORTED = new Set(["errorFor", "nul", "NOTHING_TO_FILL"]);

describe("lib/documents.ts split", () => {
  it("every moved name is re-exported by lib/documents.ts as the same value", () => {
    const names = Object.keys(shared).filter((k) => !NOT_REEXPORTED.has(k));
    expect(names.length).toBeGreaterThanOrEqual(30);
    for (const k of names)
      expect((documents as Record<string, unknown>)[k], k).toBe((shared as Record<string, unknown>)[k]);
  });

  it("one line for 'Catalogue has no text': the fill route's refusal and the gap copy", () => {
    expect(documents.DOC_ERRORS.nothing_to_fill).toBe(shared.NOTHING_TO_FILL);
    expect(documents.GAP_COPY.nothingToFill).toBe(shared.NOTHING_TO_FILL);
    expect(shared.NOTHING_TO_FILL).toBe("Catalogue has no text for this section yet.");
  });

  it("the invoice and payment screens' modules import doc-shared, never documents.ts or the proposal screens' parts", () => {
    for (const [name, src] of [
      ["lib/invoices.ts", invoicesLib],
      ["lib/notes.ts", notesLib],
      ["lib/payments.ts", paymentsLib],
      ["routes/invoices/invoice.tsx", invoiceScreen],
      ["routes/invoices/read.tsx", invoiceRead],
      ["routes/invoices/parts.tsx", invoiceParts],
      ["routes/payments/panel.tsx", ledgerPanel],
    ] as const) {
      expect(src, name).not.toMatch(/from "(\.\.\/)*(lib\/)?documents\.ts"|from "\.\/documents\.ts"/);
      expect(src, name).not.toMatch(/"\.\.\/documents\/parts\.tsx"/);
    }
    expect(docShared).not.toMatch(/from "\.\/documents\.ts"/);
  });

  it("the client build treats documents.ts as free of side effects, and it is: declarations only, pure top-level calls marked", () => {
    expect(viteConfig).toMatch(/SIDE_EFFECT_FREE = \[\/\\\/src\\\/lib\\\/documents\\\.ts\$\/\]/);
    expect(viteConfig).toMatch(
      /if \(name === "client"\)\s*return \{ build: \{ rolldownOptions: \{ treeshake: \{ moduleSideEffects: noSideEffects \} \} \} \};/,
    );
    // every line at the left margin opens a declaration, an import or export, a comment, or closes one
    const stray = documentsSource
      .split("\n")
      .filter((l) => /^\S/.test(l))
      .filter((l) => !/^(import|export|const|function|type|\/\/|\/\*|\*|\}|\)|\]|`)/.test(l));
    expect(stray).toEqual([]);
    // a top-level call is marked pure (the copy gate's `X(...)`); nothing else runs at load
    for (const l of documentsSource
      .split("\n")
      .filter((x) => /^( {2}[a-zA-Z_]+: |export const [A-Z_]+ = )X\(/.test(x)))
      throw new Error(`unmarked top-level call: ${l}`);
    expect(documentsSource).not.toMatch(/^let /m);
  });
});
