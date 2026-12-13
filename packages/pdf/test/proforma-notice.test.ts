// core-10 (R-D6, 07-ZX X31; Researched 2026-10-28, s.31 CGST Act, Rules 46 and 47 (08-C RA-28)): the proforma's notice has two sealed versions. Version 1
// (no marker) is every proforma issued before core-10 and keeps its sealed words; version 2 carries `noticeV: 2`. The check before rendering (LD33) accepts
// exactly the words the sealed marker allows and nothing else, and the marker is part of the seal. The words are held here as LITERALS (fixtures).
import {
  PROFORMA_NOTICE,
  PROFORMA_NOTICE_V1,
  PROFORMA_NOTICE_V2,
  PROFORMA_NOTICE_VERSION,
  proformaSealBlock,
  sealedProformaNotice,
} from "@techaust/core/invoices";
import { describe, expect, it } from "vitest";
import { invoiceEnvelopeOfBundle } from "../src/invoice-bundle.ts";
import {
  parseInvoiceEnvelope,
  serializeInvoiceEnvelope,
  verifyInvoiceEnvelope,
} from "../src/invoice-envelope.ts";
import { missingStatutoryLine } from "../src/invoice-integrity.ts";
import type { InvoiceEnvelope } from "../src/invoice-types.ts";
import { toInvoiceView } from "../src/invoice-view.ts";
import { renderDocumentHtml } from "../src/render.ts";
import { DEFAULT_VIEW_CONFIG } from "../src/view.ts";
import {
  buildInvoiceFixture,
  invoiceBundleOf,
  LITERAL_PROFORMA_NOTICE,
  LITERAL_PROFORMA_NOTICE_V2,
} from "./fixtures/invoice.ts";

const clone = (e: InvoiceEnvelope): InvoiceEnvelope => JSON.parse(JSON.stringify(e)) as InvoiceEnvelope;
const html = (e: InvoiceEnvelope) => renderDocumentHtml(toInvoiceView(e, DEFAULT_VIEW_CONFIG));
const page = (inner: string) => `<html><body><main>${inner}</main></body></html>`;
const v2 = async () =>
  (await buildInvoiceFixture("proforma", { gstEstimate: true, noticeV2: true })).envelope;
const v1 = async () => (await buildInvoiceFixture("proforma", { gstEstimate: true })).envelope;
const setBlock = (e: InvoiceEnvelope, block: Record<string, unknown>): InvoiceEnvelope => {
  const c = clone(e);
  (c.snapshot.header as { proforma: unknown }).proforma = block;
  return c;
};

describe("the proforma notice versions [R-D6, X31; 08-C RA-28]", () => {
  it("the words and the marker are the approved literals; the seal block is version 2's", () => {
    expect(PROFORMA_NOTICE_V1).toBe(LITERAL_PROFORMA_NOTICE);
    expect(PROFORMA_NOTICE_V2).toBe(LITERAL_PROFORMA_NOTICE_V2);
    expect(PROFORMA_NOTICE_VERSION).toBe(2);
    expect(proformaSealBlock()).toEqual({
      notice: LITERAL_PROFORMA_NOTICE_V2,
      gstEstimate: true,
      noticeV: 2,
    });
    // what the issue path seals today (until it adopts `proformaSealBlock`, the lead's call): version 1, with no marker
    expect(PROFORMA_NOTICE).toBe(LITERAL_PROFORMA_NOTICE);
  });

  it("sealedProformaNotice: version 1's words without a marker, version 2's with `noticeV: 2`; anything else is null", () => {
    expect(sealedProformaNotice({ notice: LITERAL_PROFORMA_NOTICE })).toBe(LITERAL_PROFORMA_NOTICE);
    expect(sealedProformaNotice({ notice: LITERAL_PROFORMA_NOTICE, gstEstimate: true } as never)).toBe(
      LITERAL_PROFORMA_NOTICE,
    );
    expect(sealedProformaNotice(proformaSealBlock())).toBe(LITERAL_PROFORMA_NOTICE_V2);
    expect(sealedProformaNotice({ notice: LITERAL_PROFORMA_NOTICE_V2 })).toBeNull();
    expect(sealedProformaNotice({ notice: LITERAL_PROFORMA_NOTICE, noticeV: 2 })).toBeNull();
    expect(sealedProformaNotice({ notice: "This is not a tax invoice." })).toBeNull();
    expect(sealedProformaNotice({ notice: LITERAL_PROFORMA_NOTICE_V2, noticeV: 3 })).toBeNull();
    expect(sealedProformaNotice({ notice: LITERAL_PROFORMA_NOTICE_V2, noticeV: "2" })).toBeNull();
    expect(sealedProformaNotice({ notice: LITERAL_PROFORMA_NOTICE, noticeV: null })).toBeNull();
    expect(sealedProformaNotice(null)).toBeNull();
    expect(sealedProformaNotice(undefined)).toBeNull();
  });

  it("a version 2 proforma verifies, survives the D1 round trip, prints its words as one text node and passes LD33", async () => {
    const e = await v2();
    expect(e.snapshot.header.proforma).toEqual({
      notice: LITERAL_PROFORMA_NOTICE_V2,
      gstEstimate: true,
      noticeV: 2,
    });
    expect(await verifyInvoiceEnvelope(e)).toEqual({ ok: true });
    expect(parseInvoiceEnvelope(serializeInvoiceEnvelope(e))).not.toBeNull();
    const made = await invoiceEnvelopeOfBundle(invoiceBundleOf(e));
    expect(made.ok && made.envelope.snapshotSha256).toBe(e.snapshotSha256);
    const h = html(e);
    expect(h).toContain(LITERAL_PROFORMA_NOTICE_V2);
    expect(h).not.toContain(LITERAL_PROFORMA_NOTICE);
    expect(missingStatutoryLine(e, h)).toBeNull();
  });

  it("a proforma sealed before core-10 (version 1, no marker) keeps its words, its seal and its page", async () => {
    const e = await v1();
    expect(e.snapshot.header.proforma).toEqual({ notice: LITERAL_PROFORMA_NOTICE, gstEstimate: true });
    expect(await verifyInvoiceEnvelope(e)).toEqual({ ok: true });
    const h = html(e);
    expect(h).toContain(LITERAL_PROFORMA_NOTICE);
    expect(h).not.toContain(LITERAL_PROFORMA_NOTICE_V2);
    expect(missingStatutoryLine(e, h)).toBeNull();
    const older = (await buildInvoiceFixture("proforma")).envelope;
    expect(missingStatutoryLine(older, html(older))).toBeNull();
  });

  it("LD33 refuses a sealed notice its marker does not allow, even when the page prints it as one text node", async () => {
    const base = await v2();
    const cases: [string, Record<string, unknown>][] = [
      ["version 2's words, no marker", { notice: LITERAL_PROFORMA_NOTICE_V2, gstEstimate: true }],
      ["version 1's words, marker 2", { notice: LITERAL_PROFORMA_NOTICE, gstEstimate: true, noticeV: 2 }],
      ["a third text, no marker", { notice: "This is not a tax invoice.", gstEstimate: true }],
      ["a third text, marker 2", { notice: "This is not a tax invoice.", gstEstimate: true, noticeV: 2 }],
    ];
    for (const [label, block] of cases) {
      const e = setBlock(base, block);
      expect(missingStatutoryLine(e, page(`<p>${String(block.notice)}</p>`)), label).toBe("notice");
    }
    // the right words for the marker, but not on the page: refused as before
    expect(missingStatutoryLine(base, page(`<p>${LITERAL_PROFORMA_NOTICE}</p>`))).toBe("notice");
    expect(missingStatutoryLine(base, page(`<p>${LITERAL_PROFORMA_NOTICE_V2}!</p>`))).toBe("notice");
  });

  it("the marker is sealed: removing or adding it fails verification; any value but the literal 2 is not an envelope", async () => {
    const e = await v2();
    const stripped = setBlock(e, { notice: LITERAL_PROFORMA_NOTICE_V2, gstEstimate: true });
    expect(await verifyInvoiceEnvelope(stripped)).toEqual({ ok: false, code: "snapshot_hash" });
    const added = setBlock(await v1(), { notice: LITERAL_PROFORMA_NOTICE, gstEstimate: true, noticeV: 2 });
    expect(await verifyInvoiceEnvelope(added)).toEqual({ ok: false, code: "snapshot_hash" });
    for (const bad of [3, "2", null, true, 2.5]) {
      const text = serializeInvoiceEnvelope(
        setBlock(e, { notice: LITERAL_PROFORMA_NOTICE_V2, gstEstimate: true, noticeV: bad }),
      );
      expect(parseInvoiceEnvelope(text), String(bad)).toBeNull();
    }
  });
});
